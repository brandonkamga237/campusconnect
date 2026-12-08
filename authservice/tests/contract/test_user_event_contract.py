"""Côté producteur : les événements que auth-service publie respectent contracts/user-event.contract.json.
student-service rejoue les mêmes exemples (UserEventContractTest) : le contrat est vérifié des deux côtés."""
import json
from pathlib import Path

import pytest
from jsonschema import Draft202012Validator, FormatChecker

from app import events
from app.models import Role
from tests.conftest import PASSWORD, auth_header, make_user, token_from

CONTRACTS = Path(__file__).resolve().parents[3] / "contracts"
EVENT = json.loads((CONTRACTS / "user-event.contract.json").read_text())


def check(instance: dict) -> None:
    validator = Draft202012Validator(EVENT["eventSchema"], format_checker=FormatChecker())
    errors = sorted(validator.iter_errors(instance), key=str)
    assert not errors, "\n".join(f"{'/'.join(map(str, e.path))}: {e.message}" for e in errors)


@pytest.mark.parametrize("name", EVENT["examples"])
def test_the_contract_examples_are_valid(name):
    check(EVENT["examples"][name])


def test_the_contract_and_the_service_agree_on_the_routing_keys():
    assert EVENT["transport"]["exchange"] == events.EXCHANGE
    assert EVENT["transport"]["routingKeys"] == [events.USER_REGISTERED, events.USER_EMAIL_VERIFIED, events.USER_UPDATED]


def test_the_contract_rejects_an_event_that_breaks_it():
    broken = {**EVENT["examples"]["registered"], "data": {"userId": "nope", "email": "x@y.z", "roles": ["ROOT"]}}

    with pytest.raises(AssertionError):
        check(broken)


def test_every_event_the_service_emits_matches_the_contract(client, outbox, published):
    admin = make_user("admin@example.com", roles=(Role.ADMIN,))
    headers = auth_header(client, "admin@example.com")

    client.post("/api/auth/register", json={"email": "alice@example.com", "password": PASSWORD})
    client.post("/api/auth/verify-email", json={"token": token_from(outbox[0][2])})
    client.post("/api/auth/users", headers=headers,
                json={"email": "prof@example.com", "password": "Lectur3r-pass", "roles": ["LECTURER"]})
    client.patch(f"/api/auth/users/{admin.id}", headers=headers, json={"roles": ["ADMIN", "LECTURER"]})

    assert [e["type"] for e in published] == [
        events.USER_REGISTERED, events.USER_EMAIL_VERIFIED, events.USER_REGISTERED, events.USER_UPDATED,
    ]
    for event in published:
        check(event)
