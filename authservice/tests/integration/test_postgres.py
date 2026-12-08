"""auth-service avec une vraie base PostgreSQL (Testcontainers) : migrations, contraintes et persistance.

Lancer : AUTH_TEST_POSTGRES=1 pytest -m integration   (Docker requis ; sans cette variable, ces tests sont ignorés)."""
import pytest
from sqlalchemy import func, inspect, select, text
from sqlalchemy.exc import IntegrityError

from app.db import SessionLocal, engine
from app.errors import ApiError
from app.models import LoginEvent, RefreshToken, Role, User, UserRole
from app.services import auth
from tests.conftest import PASSWORD, login, make_user

EXPECTED_TABLES = {
    "users", "user_roles", "refresh_tokens", "face_templates",
    "email_verification_tokens", "password_reset_tokens", "login_events", "alembic_version",
}


def test_migrations_create_the_whole_schema():
    assert EXPECTED_TABLES <= set(inspect(engine).get_table_names())
    with engine.connect() as conn:
        assert conn.scalar(text("SELECT count(*) FROM alembic_version")) == 1


def test_the_database_itself_refuses_a_duplicate_email(monkeypatch):
    make_user("alice@example.com")
    # Deux inscriptions simultanées passent toutes les deux la vérification applicative :
    # c'est la contrainte unique de PostgreSQL qui tranche, et le service la traduit en 409.
    monkeypatch.setattr(auth, "find_user", lambda _db, _email: None)

    with SessionLocal() as db, pytest.raises(ApiError) as caught:
        auth.create_user(db, "alice@example.com", PASSWORD, {Role.STUDENT}, verified=False)

    assert caught.value.status == 409 and caught.value.code == "EMAIL_TAKEN"


def test_the_database_refuses_an_unknown_status():
    user = make_user("alice@example.com")

    with SessionLocal() as db:
        db.get(User, user.id).status = "BANNED"
        with pytest.raises(IntegrityError):
            db.commit()


def test_the_database_refuses_an_unknown_role():
    user = make_user("alice@example.com")

    with SessionLocal() as db:
        db.add(UserRole(user_id=user.id, role="SUPERUSER"))
        with pytest.raises(IntegrityError):
            db.commit()


def test_deleting_a_user_cascades_to_roles_and_sessions(client):
    user = make_user("alice@example.com", roles=(Role.STUDENT, Role.LECTURER))
    assert login(client, "alice@example.com").status_code == 200

    with SessionLocal() as db:
        db.delete(db.get(User, user.id))
        db.commit()

        assert db.scalar(select(func.count()).select_from(UserRole)) == 0
        assert db.scalar(select(func.count()).select_from(RefreshToken)) == 0


def test_a_reused_refresh_token_revokes_every_session_in_the_database(client):
    user = make_user("alice@example.com")
    first = login(client, "alice@example.com").json()["refreshToken"]
    second = client.post("/api/auth/refresh", json={"refreshToken": first}).json()["refreshToken"]

    reuse = client.post("/api/auth/refresh", json={"refreshToken": first})

    assert reuse.status_code == 401 and reuse.json()["code"] == "TOKEN_REUSED"
    with SessionLocal() as db:
        rows = db.scalars(select(RefreshToken).where(RefreshToken.user_id == user.id)).all()
        assert len(rows) == 2 and all(r.revoked_at is not None for r in rows)
    assert client.post("/api/auth/refresh", json={"refreshToken": second}).status_code == 401


def test_every_login_attempt_is_audited(client):
    make_user("alice@example.com")

    login(client, "alice@example.com", "wrong-password")
    login(client, "ghost@example.com", "whatever")
    login(client, "alice@example.com")

    with SessionLocal() as db:
        events = db.scalars(select(LoginEvent).order_by(LoginEvent.created_at)).all()
    assert [(e.email, e.success, e.reason) for e in events] == [
        ("alice@example.com", False, "BAD_CREDENTIALS"),
        ("ghost@example.com", False, "UNKNOWN_EMAIL"),
        ("alice@example.com", True, None),
    ]


def test_the_lock_survives_in_the_database_after_too_many_failures(client):
    user = make_user("alice@example.com")

    for _ in range(5):
        login(client, "alice@example.com", "wrong-password")
    locked = login(client, "alice@example.com")

    assert locked.status_code == 423 and locked.json()["code"] == "ACCOUNT_LOCKED"
    with SessionLocal() as db:
        assert db.get(User, user.id).locked_until is not None
