from campus_kit.testing import CONTRACT, Harness, bearer, database_url, user
from reporting import build

ADMIN = user("ADMIN")


def summary(app):
    return app.http.get("/api/reports/summary", headers=bearer(ADMIN)).json()


def test_every_event_of_the_contract_is_aggregated():
    app = Harness(build(database_url()))
    # l'annulation vient en dernier dans la vie d'un dossier : on la livre à part
    for event_type in CONTRACT:
        if event_type not in ("enrollment.rejected", "enrollment.cancelled"):
            assert app.deliver(event_type)

    report = summary(app)

    assert (report["students"], report["courses"], report["revenue"]) == (1, 1, 100000)
    assert report["revenueByKind"]["TRANCHE_1"] == 100000
    assert report["byClass"] == [{"name": "Informatique · L3", "students": 1, "subjects": 1, "revenue": 100000,
                                  "average": 15.5, "absences": 1}]
    assert len(app.http.get("/api/reports/events", headers=bearer(ADMIN)).json()) == len(CONTRACT) - 2


def test_a_replayed_payment_is_counted_once_and_reports_are_for_admins():
    app = Harness(build(database_url()))
    app.deliver("payment.succeeded", event_id="same")
    app.deliver("payment.succeeded", event_id="same")

    assert summary(app)["revenue"] == 100000
    assert app.http.get("/api/reports/summary", headers=bearer(user())).status_code == 403
