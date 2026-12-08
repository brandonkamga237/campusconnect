"""Tests : SQLite par défaut (rapide, sans infrastructure) ou PostgreSQL réel avec AUTH_TEST_POSTGRES=1
(Testcontainers, migrations Alembic appliquées). Pas de config-server/Eureka, moteur de visage factice,
emails capturés."""
import atexit
import hashlib
import os
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
USE_POSTGRES = os.environ.get("AUTH_TEST_POSTGRES") == "1"

os.environ.update(AUTH_SKIP_CONFIG_SERVER="1", AUTH_REQUIRE_VERIFIED_EMAIL="true", RABBITMQ_ENABLED="false")

if USE_POSTGRES:
    from testcontainers.community.postgres import PostgresContainer

    _postgres = PostgresContainer("postgres:17-alpine", driver="psycopg")
    _postgres.start()
    atexit.register(_postgres.stop)
    os.environ["AUTH_DB_URL"] = _postgres.get_connection_url()
else:
    os.environ["AUTH_DB_URL"] = f"sqlite:///{tempfile.mkdtemp()}/test.db"

import numpy as np  # noqa: E402
import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app import events, face, mailer  # noqa: E402
from app.db import Base, SessionLocal, engine  # noqa: E402
from app.errors import ApiError  # noqa: E402
from app.main import create_app  # noqa: E402
from app.models import Role  # noqa: E402
from app.services.auth import create_user  # noqa: E402

PASSWORD = "Sup3r-secret!"


class FakeFaceEngine:
    """Une « image » est un texte : b"face:alice" donne toujours le même vecteur pour alice,
    deux personnes différentes donnent des vecteurs quasi orthogonaux, b"noface" n'a pas de visage."""

    model_name = "fake-128"

    def embed(self, image: bytes) -> np.ndarray:
        if image == b"noface":
            raise ApiError(422, "NO_FACE_DETECTED", "No face was detected in the image")
        seed = int.from_bytes(hashlib.sha256(image).digest()[:8], "big")
        v = np.random.default_rng(seed).standard_normal(128).astype(np.float32)
        return v / np.linalg.norm(v)


def pytest_collection_modifyitems(items):
    """Le dossier d'un test donne son marqueur : tests/unit -> unit, tests/api -> api, etc."""
    for item in items:
        folder = Path(item.fspath).parent.name
        if folder in {"unit", "api", "integration", "contract"}:
            item.add_marker(getattr(pytest.mark, folder))
        if folder == "integration" and not USE_POSTGRES:
            item.add_marker(pytest.mark.skip(reason="AUTH_TEST_POSTGRES=1 requis (Docker)"))


@pytest.fixture(scope="session", autouse=True)
def _fast_password_hashing():
    """Argon2 aux paramètres de production coûte ~100 ms par hash : inutile pour les tests de logique.
    Le test de sécurité dédié vérifie le vrai hasher."""
    from argon2 import PasswordHasher

    from app import security

    real = security._hasher
    security._hasher = PasswordHasher(time_cost=1, memory_cost=8, parallelism=1)
    security._DUMMY_HASH = security._hasher.hash("timing-equaliser")
    yield
    security._hasher = real


@pytest.fixture(scope="session")
def real_hasher():
    from argon2 import PasswordHasher

    return PasswordHasher()


def _migrate_to_head():
    from alembic import command
    from alembic.config import Config

    cfg = Config(str(ROOT / "alembic.ini"))
    cfg.set_main_option("script_location", str(ROOT / "migrations"))
    command.upgrade(cfg, "head")


_schema_ready = False

if not USE_POSTGRES:
    from sqlalchemy import event

    @event.listens_for(engine, "connect")
    def _no_fsync(dbapi_connection, _record):
        # Base jetable : aucune raison d'attendre le disque à chaque commit.
        dbapi_connection.execute("PRAGMA synchronous=OFF")
        dbapi_connection.execute("PRAGMA journal_mode=MEMORY")


@pytest.fixture(autouse=True)
def _db(request):
    """Schéma créé une fois par session, tables vidées avant chaque test. Les tests unitaires n'y touchent pas."""
    global _schema_ready
    if request.node.get_closest_marker("unit"):
        yield
        return
    if not _schema_ready:
        if USE_POSTGRES:
            _migrate_to_head()
        else:
            Base.metadata.create_all(engine)
        _schema_ready = True
    with engine.begin() as conn:
        if USE_POSTGRES:
            names = ", ".join(f'"{t.name}"' for t in Base.metadata.sorted_tables)
            conn.exec_driver_sql(f"TRUNCATE {names} RESTART IDENTITY CASCADE")
        else:
            for table in reversed(Base.metadata.sorted_tables):
                conn.execute(table.delete())
    yield


@pytest.fixture(autouse=True)
def fake_face(monkeypatch):
    monkeypatch.setattr(face, "_engine", FakeFaceEngine())


@pytest.fixture
def published(monkeypatch):
    """Les événements que le service publierait sur RabbitMQ (aucun courtier en test)."""
    sent = []
    monkeypatch.setattr(events, "publish", sent.append)
    return sent


@pytest.fixture
def outbox(monkeypatch):
    sent = []
    monkeypatch.setattr(mailer, "send_mail", lambda to, subject, body: sent.append((to, subject, body)))
    return sent


@pytest.fixture
def client(outbox):
    with TestClient(create_app(use_lifespan=False)) as c:
        yield c


def token_from(mail_body: str) -> str:
    """Le jeton est sur la ligne qui suit « Ou utilisez ce code »."""
    lines = mail_body.splitlines()
    return lines[lines.index(next(line for line in lines if line.startswith("Ou utilisez ce code"))) + 1].strip()


def make_user(email: str, roles=(Role.STUDENT,), verified=True, password=PASSWORD):
    with SessionLocal() as db:
        user = create_user(db, email, password, set(roles), verified=verified)
        db.commit()
        return user


def login(client, email, password=PASSWORD):
    return client.post("/api/auth/login", json={"email": email, "password": password})


def auth_header(client, email, password=PASSWORD) -> dict:
    r = login(client, email, password)
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['accessToken']}"}
