"""app.metrics : ce que Prometheus lit sur /metrics."""
from tests.conftest import PASSWORD, login, make_user


def sample(client, name_and_labels: str) -> float:
    for line in client.get("/metrics").text.splitlines():
        if line.startswith(name_and_labels + " "):
            return float(line.rsplit(" ", 1)[1])
    return 0.0


def test_a_request_is_counted_under_its_route_template_not_its_url(client):
    make_user("admin@example.com")
    before = sample(client, 'http_server_requests_seconds_count{method="GET",status="404",uri="UNKNOWN"}')

    client.get("/api/does-not-exist")

    assert sample(client, 'http_server_requests_seconds_count{method="GET",status="404",uri="UNKNOWN"}') == before + 1


def test_login_outcomes_are_counted_by_method(client):
    make_user("alice@example.com")
    ok = 'auth_login_attempts_total{method="PASSWORD",outcome="success"}'
    bad = 'auth_login_attempts_total{method="PASSWORD",outcome="BAD_CREDENTIALS"}'
    ok_before, bad_before = sample(client, ok), sample(client, bad)

    login(client, "alice@example.com", PASSWORD)
    login(client, "alice@example.com", "wrong-password")

    assert sample(client, ok) == ok_before + 1
    assert sample(client, bad) == bad_before + 1


def test_health_and_metrics_do_not_measure_themselves(client):
    client.get("/actuator/health")
    client.get("/metrics")

    assert 'uri="/metrics"' not in client.get("/metrics").text
    assert 'uri="/actuator/health"' not in client.get("/metrics").text
