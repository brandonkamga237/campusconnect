"""Côté producteur : ce que auth-service émet respecte les contrats partagés (dossier contracts/ à la racine).

Avec CONTRACT_EXPORT_DIR=<dossier>, le test écrit aussi un vrai jeton par rôle ; student-service les relit
(AuthServiceTokenContractTest) : c'est la vérification croisée Python -> Java."""
import json
import os
import uuid
from dataclasses import replace
from pathlib import Path

import jwt
import pytest
from jsonschema import Draft202012Validator, FormatChecker

from app import security
from app.config import settings
from app.models import Role
from tests.conftest import PASSWORD, make_user

CONTRACTS = Path(__file__).resolve().parents[3] / "contracts"
TOKEN = json.loads((CONTRACTS / "access-token.contract.json").read_text())
LOGIN = json.loads((CONTRACTS / "login-response.contract.json").read_text())


def check(schema: dict, instance: dict) -> None:
    errors = sorted(Draft202012Validator(schema, format_checker=FormatChecker()).iter_errors(instance), key=str)
    assert not errors, "\n".join(f"{'/'.join(map(str, e.path))}: {e.message}" for e in errors)


@pytest.mark.parametrize("name", TOKEN["examples"])
def test_the_access_token_matches_the_contract(name):
    example = TOKEN["examples"][name]
    token, _ = security.create_access_token(uuid.UUID(example["sub"]), example["email"], example["roles"])

    assert jwt.get_unverified_header(token)["alg"] == TOKEN["transport"]["algorithm"]
    check(TOKEN["claimsSchema"], jwt.decode(token, settings.jwt_secret, algorithms=["HS256"], issuer=TOKEN["issuer"]))


def test_the_contract_and_the_service_agree_on_the_issuer_and_the_roles():
    assert settings.jwt_issuer == TOKEN["issuer"]
    assert [r.value for r in Role] == TOKEN["roles"]


def test_the_contract_rejects_a_token_that_breaks_it():
    broken = {"iss": "campusconnect-auth", "sub": "not-a-uuid", "email": "x@y.z", "roles": ["ROOT"],
              "iat": 1, "exp": 2, "jti": "nope"}

    with pytest.raises(AssertionError) as caught:
        check(TOKEN["claimsSchema"], broken)

    assert "roles" in str(caught.value)


def test_login_response_matches_the_contract(client):
    make_user("alice@example.com")

    response = client.post("/api/auth/login", json={"email": "alice@example.com", "password": PASSWORD})

    assert response.status_code == 200
    check(LOGIN["schema"], response.json())


def test_refresh_response_matches_the_contract(client):
    make_user("alice@example.com")
    first = client.post("/api/auth/login", json={"email": "alice@example.com", "password": PASSWORD}).json()

    response = client.post("/api/auth/refresh", json={"refreshToken": first["refreshToken"]})

    assert response.status_code == 200
    check(LOGIN["schema"], response.json())


def test_export_real_tokens_for_the_consumers(monkeypatch):
    target = os.environ.get("CONTRACT_EXPORT_DIR")
    if not target:
        pytest.skip("CONTRACT_EXPORT_DIR non défini : pas d'export pour student-service")
    out = Path(target)
    out.mkdir(parents=True, exist_ok=True)
    # Valables 24 h pour que l'étape suivante du pipeline ait le temps de les relire.
    monkeypatch.setattr(security, "settings", replace(settings, access_token_minutes=24 * 60))
    for name, example in TOKEN["examples"].items():
        token, _ = security.create_access_token(uuid.UUID(example["sub"]), example["email"], example["roles"])
        (out / f"{name}.jwt").write_text(token)
