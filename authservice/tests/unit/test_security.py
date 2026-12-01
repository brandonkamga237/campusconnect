"""app.security : hash de mot de passe, jetons opaques et JWT d'accès, chaque fonction seule."""
import uuid
from dataclasses import replace
from datetime import timedelta

import jwt
import pytest

from app import security
from app.config import settings

USER_ID = uuid.uuid4()


def test_password_hash_uses_argon2id_with_a_random_salt(real_hasher, monkeypatch):
    monkeypatch.setattr(security, "_hasher", real_hasher)
    first = security.hash_password("Sup3r-secret!")
    second = security.hash_password("Sup3r-secret!")

    assert first.startswith("$argon2id$")
    assert first != second


def test_verify_password_accepts_only_the_right_password():
    stored = security.hash_password("Sup3r-secret!")

    assert security.verify_password("Sup3r-secret!", stored) is True
    assert security.verify_password("wrong", stored) is False


@pytest.mark.parametrize("stored", [None, "", "not-a-hash"])
def test_verify_password_never_validates_a_missing_or_corrupt_hash(stored):
    # Même quand le compte n'existe pas (hash None), la réponse est un simple refus.
    assert security.verify_password("anything", stored) is False


def test_opaque_tokens_are_unique_and_long_enough():
    tokens = {security.new_opaque_token() for _ in range(50)}

    assert len(tokens) == 50
    assert all(len(t) >= 43 for t in tokens)  # 256 bits en base64 url-safe


def test_token_hash_is_deterministic_and_not_the_token():
    assert security.hash_token("abc") == security.hash_token("abc")
    assert security.hash_token("abc") != security.hash_token("abd")
    assert security.hash_token("abc") != "abc"
    assert len(security.hash_token("abc")) == 64


def test_access_token_carries_the_claims_other_services_rely_on():
    token, expires_in = security.create_access_token(USER_ID, "alice@example.com", ["ADMIN", "STUDENT"])

    claims = security.decode_access_token(token)
    assert claims["sub"] == str(USER_ID)
    assert claims["email"] == "alice@example.com"
    assert claims["roles"] == ["ADMIN", "STUDENT"]
    assert claims["iss"] == settings.jwt_issuer
    assert claims["exp"] - claims["iat"] == expires_in == settings.access_token_minutes * 60
    assert claims["jti"]


def test_each_access_token_has_its_own_jti():
    a, _ = security.create_access_token(USER_ID, "a@example.com", ["STUDENT"])
    b, _ = security.create_access_token(USER_ID, "a@example.com", ["STUDENT"])

    assert security.decode_access_token(a)["jti"] != security.decode_access_token(b)["jti"]


def test_decode_rejects_a_token_signed_with_another_secret():
    forged = jwt.encode({"sub": "x", "iss": settings.jwt_issuer, "exp": 9999999999}, "another-secret-of-32-bytes-or-more!!", "HS256")

    with pytest.raises(jwt.InvalidTokenError):
        security.decode_access_token(forged)


def test_decode_rejects_another_issuer():
    forged = jwt.encode({"sub": "x", "iss": "someone-else", "exp": 9999999999}, settings.jwt_secret, "HS256")

    with pytest.raises(jwt.InvalidIssuerError):
        security.decode_access_token(forged)


def test_decode_rejects_an_expired_token(monkeypatch):
    monkeypatch.setattr(security, "settings", replace(settings, access_token_minutes=-1))
    token, _ = security.create_access_token(USER_ID, "a@example.com", ["STUDENT"])

    with pytest.raises(jwt.ExpiredSignatureError):
        security.decode_access_token(token)


def test_decode_rejects_the_none_algorithm():
    unsigned = jwt.encode({"sub": "x", "iss": settings.jwt_issuer, "exp": 9999999999}, None, algorithm="none")

    with pytest.raises(jwt.InvalidTokenError):
        security.decode_access_token(unsigned)


@pytest.mark.parametrize("missing", ["sub", "exp", "iss"])
def test_decode_requires_sub_exp_and_iss(missing):
    claims = {"sub": "x", "iss": settings.jwt_issuer, "exp": 9999999999}
    del claims[missing]
    token = jwt.encode(claims, settings.jwt_secret, "HS256")

    with pytest.raises(jwt.InvalidTokenError):
        security.decode_access_token(token)


def test_expiry_adds_the_given_delta():
    before = security.utcnow()
    after = security.expiry(hours=2)

    assert timedelta(hours=1, minutes=59) < after - before < timedelta(hours=2, minutes=1)
