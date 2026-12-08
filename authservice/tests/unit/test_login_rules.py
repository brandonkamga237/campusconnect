"""app.services.auth : les règles de connexion testées une par une, avec une session factice (pas de base)."""
import uuid
from dataclasses import replace
from datetime import timedelta
from unittest.mock import MagicMock

import pytest

from app import face as face_mod
from app.config import settings
from app.db import utcnow
from app.deps import ClientInfo
from app.errors import ApiError
from app.models import LoginEvent, LoginMethod, Role, User, UserStatus
from app.services import auth

CLIENT = ClientInfo(ip="10.0.0.1", user_agent="pytest")


def make_user(**overrides) -> User:
    user = User(
        id=uuid.uuid4(),
        email="alice@example.com",
        password_hash=auth.hash_password("Sup3r-secret!"),
        status=UserStatus.ACTIVE,
        email_verified=True,
        failed_attempts=0,
        locked_until=None,
    )
    user.set_roles({Role.STUDENT})
    for key, value in overrides.items():
        setattr(user, key, value)
    return user


@pytest.fixture
def db():
    return MagicMock(name="session")


def events(db) -> list[LoginEvent]:
    return [c.args[0] for c in db.add.call_args_list if isinstance(c.args[0], LoginEvent)]


def test_a_failure_increments_the_counter_without_locking_before_the_limit(db):
    user = make_user(failed_attempts=0)

    auth._register_failure(db, user, user.email, LoginMethod.PASSWORD, "BAD_CREDENTIALS", CLIENT)

    assert user.failed_attempts == 1
    assert user.locked_until is None
    db.commit.assert_called_once()


def test_the_account_locks_when_the_limit_is_reached_and_the_counter_resets(db):
    user = make_user(failed_attempts=settings.max_failed_attempts - 1)

    auth._register_failure(db, user, user.email, LoginMethod.PASSWORD, "BAD_CREDENTIALS", CLIENT)

    assert user.failed_attempts == 0
    assert user.locked_until > utcnow() + timedelta(minutes=settings.lock_minutes - 1)


def test_a_failure_on_an_unknown_email_is_recorded_without_a_user(db):
    auth._register_failure(db, None, "ghost@example.com", LoginMethod.PASSWORD, "UNKNOWN_EMAIL", CLIENT)

    [event] = events(db)
    assert event.user_id is None and event.email == "ghost@example.com"
    assert event.success is False and event.reason == "UNKNOWN_EMAIL"


def test_a_locked_account_is_refused_with_423_and_a_retry_after(db):
    user = make_user(locked_until=utcnow() + timedelta(minutes=10))

    with pytest.raises(ApiError) as caught:
        auth._check_not_locked(db, user, LoginMethod.PASSWORD, CLIENT)

    assert caught.value.status == 423 and caught.value.code == "ACCOUNT_LOCKED"
    assert 590 <= int(caught.value.headers["Retry-After"]) <= 600
    assert events(db)[0].reason == "LOCKED"


def test_an_expired_lock_lets_the_login_through(db):
    user = make_user(locked_until=utcnow() - timedelta(seconds=1))

    auth._check_not_locked(db, user, LoginMethod.PASSWORD, CLIENT)

    db.add.assert_not_called()


def test_a_disabled_account_cannot_log_in(db):
    user = make_user(status=UserStatus.DISABLED)

    with pytest.raises(ApiError) as caught:
        auth._complete_login(db, user, LoginMethod.PASSWORD, CLIENT)

    assert caught.value.status == 403 and caught.value.code == "ACCOUNT_DISABLED"


def test_an_unverified_email_cannot_log_in_when_verification_is_required(db, monkeypatch):
    monkeypatch.setattr(auth, "settings", replace(settings, require_verified_email=True))
    user = make_user(email_verified=False)

    with pytest.raises(ApiError) as caught:
        auth._complete_login(db, user, LoginMethod.PASSWORD, CLIENT)

    assert caught.value.code == "EMAIL_NOT_VERIFIED"


def test_an_unverified_email_can_log_in_when_verification_is_off(db, monkeypatch):
    monkeypatch.setattr(auth, "settings", replace(settings, require_verified_email=False))
    user = make_user(email_verified=False)

    tokens = auth._complete_login(db, user, LoginMethod.PASSWORD, CLIENT)

    assert tokens.access_token


def test_a_successful_login_resets_the_counters_and_issues_both_tokens(db):
    user = make_user(failed_attempts=3, locked_until=utcnow() - timedelta(minutes=1))

    tokens = auth._complete_login(db, user, LoginMethod.PASSWORD, CLIENT)

    assert user.failed_attempts == 0 and user.locked_until is None and user.last_login_at is not None
    assert tokens.access_token and tokens.refresh_token and tokens.expires_in > 0
    assert tokens.user.email == "alice@example.com" and tokens.user.roles == ["STUDENT"]
    assert events(db)[-1].success is True


def test_only_the_hash_of_the_refresh_token_is_stored(db):
    user = make_user()

    tokens = auth._complete_login(db, user, LoginMethod.PASSWORD, CLIENT)

    stored = [c.args[0] for c in db.add.call_args_list if type(c.args[0]).__name__ == "RefreshToken"]
    assert len(stored) == 1
    assert stored[0].token_hash == auth.hash_token(tokens.refresh_token)
    assert stored[0].token_hash != tokens.refresh_token


def test_wrong_password_gives_the_same_error_as_an_unknown_email(db, monkeypatch):
    monkeypatch.setattr(auth, "find_user", lambda _db, _email: make_user())
    with pytest.raises(ApiError) as wrong_password:
        auth.login_with_password(db, "alice@example.com", "wrong", CLIENT)

    monkeypatch.setattr(auth, "find_user", lambda _db, _email: None)
    with pytest.raises(ApiError) as unknown:
        auth.login_with_password(db, "ghost@example.com", "whatever", CLIENT)

    assert (wrong_password.value.status, wrong_password.value.code, wrong_password.value.detail) == (
        unknown.value.status, unknown.value.code, unknown.value.detail)
    assert wrong_password.value.code == "BAD_CREDENTIALS"


def test_face_login_without_enrolled_face_is_refused_without_locking(db, monkeypatch):
    user = make_user()
    monkeypatch.setattr(auth, "find_user", lambda _db, _email: user)
    engine = MagicMock()
    engine.embed.return_value = face_mod.np.ones(128, dtype=face_mod.np.float32)

    with pytest.raises(ApiError) as caught:
        auth.login_with_face(db, user.email, b"image", CLIENT, engine)

    assert caught.value.status == 401 and caught.value.code == "FACE_AUTH_FAILED"
    assert user.failed_attempts == 0
    assert events(db)[0].reason == "FACE_NOT_ENROLLED"


def test_create_user_lowercases_the_email_and_rejects_a_duplicate(db, monkeypatch):
    monkeypatch.setattr(auth, "find_user", lambda _db, _email: None)
    user = auth.create_user(db, "Alice@Example.COM", "Sup3r-secret!", {Role.STUDENT}, verified=False)
    assert user.email == "alice@example.com" and user.email_verified is False

    monkeypatch.setattr(auth, "find_user", lambda _db, _email: user)
    with pytest.raises(ApiError) as caught:
        auth.create_user(db, "alice@example.com", "Sup3r-secret!", {Role.STUDENT}, verified=False)
    assert caught.value.status == 409 and caught.value.code == "EMAIL_TAKEN"
