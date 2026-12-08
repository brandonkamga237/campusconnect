"""Événements métier publiés sur RabbitMQ (exchange topic `campusconnect.events`).

Contrat : contracts/user-event.contract.json. La publication est volontairement « au mieux » : une panne de
RabbitMQ est journalisée et comptée (auth_events_published_total{outcome="failed"}) mais ne fait jamais échouer
une inscription ou une connexion. Elle se fait après le commit, hors de la requête (BackgroundTasks).
"""
import json
import logging
import threading
import uuid
from datetime import UTC, datetime

import pika
from pika.exceptions import AMQPError

from app import metrics
from app.config import settings

log = logging.getLogger("auth-service.events")

EXCHANGE = "campusconnect.events"
USER_REGISTERED = "user.registered"
USER_EMAIL_VERIFIED = "user.email-verified"
USER_UPDATED = "user.updated"


def user_event(event_type: str, user) -> dict:
    """L'état complet du compte à cet instant (pas un delta) : le consommateur peut rejouer ou ignorer sans risque."""
    return {
        "eventId": str(uuid.uuid4()),
        "type": event_type,
        "version": 1,
        "occurredAt": datetime.now(UTC).isoformat().replace("+00:00", "Z"),
        "data": {
            "userId": str(user.id),
            "email": user.email,
            "roles": user.roles,
            "status": str(user.status),
            "emailVerified": bool(user.email_verified),
        },
    }


class Publisher:
    """Une connexion RabbitMQ partagée, recréée à la demande. pika n'est pas thread-safe : tout passe par un verrou."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._connection: pika.BlockingConnection | None = None
        self._channel = None

    def _open(self):
        if self._connection is None or self._connection.is_closed or self._channel is None or self._channel.is_closed:
            params = pika.ConnectionParameters(
                host=settings.rabbitmq_host,
                port=settings.rabbitmq_port,
                credentials=pika.PlainCredentials(settings.rabbitmq_user, settings.rabbitmq_password),
                heartbeat=0,  # connexion inactive la plupart du temps : une coupure se détecte à l'envoi suivant
                socket_timeout=5,
                connection_attempts=1,
            )
            self._connection = pika.BlockingConnection(params)
            self._channel = self._connection.channel()
            self._channel.exchange_declare(exchange=EXCHANGE, exchange_type="topic", durable=True)
            self._channel.confirm_delivery()  # le courtier accuse réception de chaque message
        return self._channel

    def _reset(self) -> None:
        try:
            if self._connection is not None and self._connection.is_open:
                self._connection.close()
        except Exception:  # noqa: BLE001, S110 - la connexion est déjà inutilisable, on repart de zéro
            pass
        self._connection = self._channel = None

    def publish(self, event: dict) -> bool:
        body = json.dumps(event, separators=(",", ":")).encode()
        properties = pika.BasicProperties(
            content_type="application/json",
            delivery_mode=pika.DeliveryMode.Persistent,
            message_id=event["eventId"],
            type=event["type"],
        )
        with self._lock:
            for attempt in (1, 2):  # un second essai absorbe une connexion coupée depuis le dernier envoi
                try:
                    self._open().basic_publish(EXCHANGE, event["type"], body, properties)
                    return True
                except (AMQPError, OSError) as exc:
                    self._reset()
                    if attempt == 2:
                        log.error("Événement %s non publié (%s) : %s", event["type"], event["eventId"], exc)
            return False

    def close(self) -> None:
        with self._lock:
            self._reset()


_publisher = Publisher()


def publish(event: dict) -> None:
    """À appeler après le commit. Ne lève jamais."""
    if not settings.rabbitmq_enabled:
        return
    try:
        ok = _publisher.publish(event)
    except Exception:  # noqa: BLE001 - la publication ne doit jamais casser la requête qui l'a déclenchée
        log.exception("Erreur inattendue en publiant %s", event.get("type"))
        ok = False
    metrics.event_published(event["type"], ok)


def shutdown() -> None:
    _publisher.close()
