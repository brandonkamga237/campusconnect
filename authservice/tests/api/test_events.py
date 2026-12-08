"""Les changements de compte déclenchent un événement ; une panne de RabbitMQ ne casse jamais la requête."""
from dataclasses import replace

from app import events
from app.config import settings
from app.models import Role
from tests.conftest import PASSWORD, auth_header, make_user, token_from


def test_registration_publishes_the_complete_state_of_the_account(client, outbox, published):
    r = client.post("/api/auth/register", json={"email": "Alice@Example.com", "password": PASSWORD})

    assert r.status_code == 201
    [event] = published
    assert event["type"] == events.USER_REGISTERED
    assert event["data"] == {"userId": r.json()["id"], "email": "alice@example.com", "roles": ["STUDENT"],
                             "status": "ACTIVE", "emailVerified": False}


def test_email_verification_publishes_the_verified_state(client, outbox, published):
    client.post("/api/auth/register", json={"email": "alice@example.com", "password": PASSWORD})

    client.post("/api/auth/verify-email", json={"token": token_from(outbox[0][2])})

    assert [e["type"] for e in published] == [events.USER_REGISTERED, events.USER_EMAIL_VERIFIED]
    assert published[-1]["data"]["emailVerified"] is True


def test_a_failed_registration_publishes_nothing(client, published):
    make_user("alice@example.com")

    r = client.post("/api/auth/register", json={"email": "alice@example.com", "password": PASSWORD})

    assert r.status_code == 409 and published == []


def test_admin_changes_publish_one_update_with_the_new_state(client, published):
    make_user("admin@example.com", roles=(Role.ADMIN,))
    student = make_user("s1@example.com")
    headers = auth_header(client, "admin@example.com")

    client.patch(f"/api/auth/users/{student.id}", headers=headers, json={"status": "DISABLED"})

    [event] = published
    assert event["type"] == events.USER_UPDATED
    assert event["data"]["userId"] == str(student.id) and event["data"]["status"] == "DISABLED"


def test_a_rejected_admin_change_publishes_nothing(client, published):
    admin = make_user("admin@example.com", roles=(Role.ADMIN,))
    headers = auth_header(client, "admin@example.com")

    r = client.patch(f"/api/auth/users/{admin.id}", headers=headers, json={"status": "DISABLED"})

    assert r.status_code == 409 and published == []


def test_publishing_never_raises_when_the_broker_is_down(monkeypatch, caplog):
    # Rien n'écoute sur le port 1 : connexion refusée, journalisée et comptée, sans exception.
    down = replace(settings, rabbitmq_enabled=True, rabbitmq_host="127.0.0.1", rabbitmq_port=1)
    monkeypatch.setattr(events, "settings", down)

    events.publish({"eventId": "e1", "type": events.USER_REGISTERED})

    assert "non publié" in caplog.text


def test_publishing_is_a_no_op_when_events_are_disabled():
    assert settings.rabbitmq_enabled is False
    events.publish({"eventId": "e1", "type": events.USER_REGISTERED})
