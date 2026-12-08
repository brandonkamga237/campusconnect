"""Outils de test : le service sur SQLite, des jetons signés et les exemples du contrat d'événements."""
import json
import tempfile
import uuid
from pathlib import Path

import jwt
from fastapi.testclient import TestClient
from sqlalchemy import event, select

from . import Outbox

CONTRACTS = Path(__file__).resolve().parents[3] / "contracts"
CONTRACT = json.loads((CONTRACTS / "events.contract.json").read_text())["events"]


def database_url() -> str:
    return f"sqlite:///{tempfile.mkdtemp()}/test.db"


def user(role: str = "STUDENT", user_id: str | None = None) -> dict:
    user_id = user_id or str(uuid.uuid4())
    return {"id": user_id, "email": f"{role.lower()}-{user_id[:4]}@campusconnect.dev", "roles": [role]}


def bearer(who: dict) -> dict:
    token = jwt.encode({"iss": "campusconnect-auth", "sub": who["id"], "email": who["email"], "roles": who["roles"]},
                       "dev-secret-change-me-at-least-32-bytes!!", algorithm="HS256")
    return {"Authorization": f"Bearer {token}"}


class Harness:
    def __init__(self, service):
        self.service = service

        @event.listens_for(service.engine, "connect")
        def _no_fsync(connection, _record):  # base jetable : inutile d'attendre le disque
            connection.execute("PRAGMA synchronous=OFF")

        service.engine.dispose()
        self.http = TestClient(service.app)

    def deliver(self, event_type: str, event_id: str | None = None, **data) -> bool:
        """Livre un événement comme le ferait RabbitMQ ; par défaut, l'exemple du contrat."""
        return self.service.dispatch({
            "eventId": event_id or str(uuid.uuid4()), "type": event_type, "version": 1,
            "occurredAt": "2026-12-08T10:00:00Z", "data": {**CONTRACT[event_type]["data"], **data},
        })

    def emitted(self) -> list[dict]:
        with self.service.session() as db:
            return [json.loads(row.body) for row in db.scalars(select(Outbox).order_by(Outbox.seq))]


def assert_contract(event: dict) -> None:
    """L'événement émis a exactement les champs promis par le contrat."""
    assert sorted(event["data"]) == sorted(CONTRACT[event["type"]]["data"]), event["type"]
