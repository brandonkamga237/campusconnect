"""Socle commun des services FastAPI : base, événements RabbitMQ, JWT, erreurs, santé, métriques, Eureka.
Chaque service ne garde que son métier : des modèles, des routes et des gestionnaires d'événements."""
import json
import logging
import os
import socket
import threading
import time
import urllib.request
import uuid
from datetime import UTC, datetime
from typing import Annotated

import jwt
import pika
from fastapi import Depends, FastAPI, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from prometheus_client import CONTENT_TYPE_LATEST, CollectorRegistry, Counter, Histogram, generate_latest
from sqlalchemy import BigInteger, DateTime, Integer, String, Text, create_engine, select, text
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column, sessionmaker
from starlette.exceptions import HTTPException

EXCHANGE = "campusconnect.events"
DLX = "campusconnect.events.dlx"
logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s [%(name)s] %(message)s")
logging.getLogger("pika").setLevel(logging.WARNING)


class Base(DeclarativeBase):
    pass


class Outbox(Base):
    """Boîte d'envoi : l'événement est écrit dans la même transaction que le changement métier, puis publié.
    Une panne de RabbitMQ retarde les événements sans jamais les perdre."""

    __tablename__ = "outbox"
    seq: Mapped[int] = mapped_column(BigInteger().with_variant(Integer, "sqlite"), primary_key=True)
    type: Mapped[str] = mapped_column(String(80))
    body: Mapped[str] = mapped_column(Text)
    sent_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class Processed(Base):
    """Événements déjà traités : RabbitMQ livre « au moins une fois », un doublon est ignoré."""

    __tablename__ = "processed_events"
    event_id: Mapped[str] = mapped_column(String(36), primary_key=True)


def new_id() -> str:
    return str(uuid.uuid4())


def emit(db: Session, event_type: str, data: dict) -> None:
    """À appeler avant le commit de la transaction métier."""
    event = {"eventId": new_id(), "type": event_type, "version": 1,
             "occurredAt": datetime.now(UTC).isoformat().replace("+00:00", "Z"), "data": data}
    db.add(Outbox(type=event_type, body=json.dumps(event)))


class ApiError(Exception):
    def __init__(self, status: int, code: str, detail: str):
        super().__init__(detail)
        self.status, self.code, self.detail = status, code, detail


# --- authentification --------------------------------------------------------------------------

class User:
    def __init__(self, claims: dict):
        self.id, self.email, self.roles = claims["sub"], claims["email"], claims.get("roles", [])

    @property
    def is_admin(self) -> bool:
        return "ADMIN" in self.roles


def current_user(request: Request) -> User:
    header = request.headers.get("authorization", "")
    if not header.startswith("Bearer "):
        raise ApiError(401, "TOKEN_MISSING", "A Bearer access token is required")
    try:
        claims = jwt.decode(header[7:], os.getenv("JWT_SECRET", "dev-secret-change-me-at-least-32-bytes!!"),
                            algorithms=["HS256"], issuer="campusconnect-auth")
    except jwt.PyJWTError:
        raise ApiError(401, "TOKEN_INVALID", "A valid Bearer access token is required") from None
    return User(claims)


def require(*roles: str):
    def check(user: Annotated[User, Depends(current_user)]) -> User:
        if not set(roles) & set(user.roles):
            raise ApiError(403, "FORBIDDEN", "You do not have the required role")
        return user

    return check


def get_db(request: Request):
    with request.app.state.service.session() as db:
        yield db


CurrentUser = Annotated[User, Depends(current_user)]
Db = Annotated[Session, Depends(get_db)]


# --- service -----------------------------------------------------------------------------------

class Service:
    """handlers : {type: fonction(db, data, event)} ; la clé "#" reçoit tous les événements."""

    def __init__(self, name: str, port: int, routers=(), handlers=None, database_url: str | None = None):
        self.name, self.default_port, self.handlers = name, port, handlers or {}
        self.log = logging.getLogger(name)
        url = database_url or os.getenv(
            "DATABASE_URL", f"postgresql+psycopg://campus:campus@localhost:5434/{name.removesuffix('-service')}_db")
        args = {"check_same_thread": False} if url.startswith("sqlite") else {}
        self.engine = create_engine(url, pool_pre_ping=True, connect_args=args)
        self.session = sessionmaker(self.engine, expire_on_commit=False)
        Base.metadata.create_all(self.engine)
        self.broker_up = False
        self.registry = CollectorRegistry()
        self.events = Counter("campus_events", "Événements publiés ou consommés",
                              ["direction", "type", "outcome"], registry=self.registry)
        self.app = self._build_app(routers)

    # événements

    def dispatch(self, event: dict) -> bool:
        """Traite un événement une seule fois, dans une transaction."""
        handler = self.handlers.get(event["type"]) or self.handlers.get("#")
        if handler is None:
            return False
        with self.session.begin() as db:
            if db.get(Processed, event["eventId"]):
                return False
            db.add(Processed(event_id=event["eventId"]))
            handler(db, event["data"], event)
        return True

    def _on_message(self, channel, method, _properties, body):
        for attempt in (1, 2, 3):
            try:
                self.dispatch(json.loads(body))
                self.events.labels("consumed", method.routing_key, "ok").inc()
                return channel.basic_ack(method.delivery_tag)
            except Exception as exc:  # noqa: BLE001 - réessai puis dead-letter
                self.log.warning("%s : essai %s/3 échoué : %s", method.routing_key, attempt, exc)
                time.sleep(0.5 * attempt)
        self.events.labels("consumed", method.routing_key, "dead-letter").inc()
        channel.basic_nack(method.delivery_tag, requeue=False)

    def _publish_outbox(self, channel) -> None:
        with self.session.begin() as db:
            pending = select(Outbox).where(Outbox.sent_at.is_(None)).order_by(Outbox.seq).limit(50)
            for row in db.scalars(pending):
                channel.basic_publish(EXCHANGE, row.type, row.body.encode(), pika.BasicProperties(
                    content_type="application/json", delivery_mode=pika.DeliveryMode.Persistent))
                row.sent_at = datetime.now(UTC)
                self.events.labels("published", row.type, "ok").inc()

    def _broker_loop(self) -> None:
        params = pika.ConnectionParameters(
            host=os.getenv("RABBITMQ_HOST", "localhost"), port=int(os.getenv("RABBITMQ_PORT", "5672")),
            credentials=pika.PlainCredentials(os.getenv("RABBITMQ_USER", "guest"),
                                              os.getenv("RABBITMQ_PASSWORD", "guest")))
        while True:
            try:
                connection = pika.BlockingConnection(params)
                channel = connection.channel()
                channel.exchange_declare(EXCHANGE, "topic", durable=True)
                channel.confirm_delivery()
                if self.handlers:
                    queue = f"{self.name}.events"
                    channel.exchange_declare(DLX, "direct", durable=True)
                    channel.queue_declare(f"{queue}.dlq", durable=True)
                    channel.queue_bind(f"{queue}.dlq", DLX, f"{queue}.dlq")
                    channel.queue_declare(queue, durable=True, arguments={
                        "x-dead-letter-exchange": DLX, "x-dead-letter-routing-key": f"{queue}.dlq"})
                    for key in self.handlers:
                        channel.queue_bind(queue, EXCHANGE, key)
                    channel.basic_qos(prefetch_count=1)
                    channel.basic_consume(queue, self._on_message)
                self.broker_up = True
                self.log.info("connecté à RabbitMQ")
                while True:  # un seul fil pour consommer et publier : pika n'est pas thread-safe
                    connection.process_data_events(time_limit=0.3)
                    self._publish_outbox(channel)
            except Exception as exc:  # noqa: BLE001 - on se reconnecte quoi qu'il arrive
                self.broker_up = False
                self.log.warning("RabbitMQ indisponible (%s), nouvel essai dans 3 s", exc)
                time.sleep(3)

    # HTTP

    def _build_app(self, routers) -> FastAPI:
        app = FastAPI(title=f"CampusConnect {self.name}", version="1.0.0")
        app.state.service = self
        http = Histogram("http_server_requests_seconds", "Durée des requêtes HTTP", ["method", "uri", "status"],
                         registry=self.registry, buckets=(0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5))

        def problem(status: int, code: str, detail: str, errors=None) -> JSONResponse:
            body = {"type": "about:blank", "status": status, "code": code, "detail": detail}
            if errors:
                body["errors"] = errors
            return JSONResponse(body, status_code=status, media_type="application/problem+json")

        @app.exception_handler(ApiError)
        def _api_error(_, exc: ApiError):
            return problem(exc.status, exc.code, exc.detail)

        @app.exception_handler(RequestValidationError)
        def _invalid(_, exc: RequestValidationError):
            errors = [{"field": str(e["loc"][-1]), "message": e["msg"]} for e in exc.errors()]
            return problem(400, "VALIDATION_ERROR", "Invalid request", errors)

        @app.exception_handler(HTTPException)
        def _http(_, exc: HTTPException):
            return problem(exc.status_code, "NOT_FOUND" if exc.status_code == 404 else "HTTP_ERROR", str(exc.detail))

        @app.middleware("http")
        async def _measure(request: Request, call_next):
            started = time.perf_counter()
            response = await call_next(request)
            route = request.scope.get("route")
            if request.url.path not in ("/metrics", "/actuator/health"):
                http.labels(request.method, route.path if route else "UNKNOWN",
                            str(response.status_code)).observe(time.perf_counter() - started)
            return response

        @app.get("/actuator/health", include_in_schema=False)
        def health():
            try:
                with self.session() as db:
                    db.execute(text("SELECT 1"))
                status = "UP"
            except Exception:  # noqa: BLE001
                status = "DOWN"
            components = {"db": status, "rabbitmq": "UP" if self.broker_up else "DOWN"}
            return JSONResponse({"status": status, "components": components}, 200 if status == "UP" else 503)

        @app.get("/metrics", include_in_schema=False)
        def metrics():
            return Response(generate_latest(self.registry), media_type=CONTENT_TYPE_LATEST)

        for router in routers:
            app.include_router(router)
        return app

    # démarrage

    def _configured_port(self) -> int:
        if os.getenv("SERVER_PORT"):
            return int(os.environ["SERVER_PORT"])
        url = f"{os.getenv('CONFIG_SERVER_URL', 'http://localhost:8888')}/{self.name}/default"
        try:
            with urllib.request.urlopen(url, timeout=3) as response:
                for source in json.load(response)["propertySources"]:
                    if "server.port" in source["source"]:
                        return int(source["source"]["server.port"])
        except Exception as exc:  # noqa: BLE001 - config-server facultatif
            self.log.warning("config-server injoignable : %s", exc)
        return self.default_port

    def run(self) -> None:
        import py_eureka_client.eureka_client as eureka
        import uvicorn

        port = self._configured_port()
        host = os.getenv("INSTANCE_HOST") or _instance_ip()
        threading.Thread(target=self._broker_loop, daemon=True).start()
        try:
            eureka.init(eureka_server=os.getenv("EUREKA_URL", "http://localhost:8761/eureka"), app_name=self.name,
                        instance_port=port, instance_host=host, instance_ip=host,
                        health_check_url=f"http://{host}:{port}/actuator/health")
        except Exception as exc:  # noqa: BLE001
            self.log.warning("Enregistrement Eureka impossible : %s", exc)
        uvicorn.run(self.app, host="0.0.0.0", port=port)
        eureka.stop()


def _instance_ip() -> str:
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
        try:
            s.connect(("8.8.8.8", 80))  # aucun paquet envoyé, sert à choisir l'interface
            return s.getsockname()[0]
        except OSError:
            return "127.0.0.1"
