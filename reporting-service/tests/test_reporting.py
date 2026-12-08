from campus_kit.testing import CONTRACT, Harness, bearer, database_url, user
from reporting import build

ADMIN = user("ADMIN")


def test_every_event_of_the_contract_is_aggregated():
    app = Harness(build(database_url()))
    for event_type in CONTRACT:
        assert app.deliver(event_type)

    report = app.http.get("/api/reports/summary", headers=bearer(ADMIN)).json()

    assert report["students"] == 1 and report["courses"] == 1
    assert report["revenue"] == 25000 and report["averageScore"] == 15.5 and report["absences"] == 1
    assert len(app.http.get("/api/reports/events", headers=bearer(ADMIN)).json()) == len(CONTRACT)


def test_a_replayed_payment_is_counted_once_and_reports_are_for_admins():
    app = Harness(build(database_url()))
    app.deliver("payment.succeeded", event_id="same")
    app.deliver("payment.succeeded", event_id="same")

    assert app.http.get("/api/reports/summary", headers=bearer(ADMIN)).json()["revenue"] == 25000
    assert app.http.get("/api/reports/summary", headers=bearer(user())).status_code == 403
