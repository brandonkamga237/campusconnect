"""Métriques Prometheus. Les noms de requêtes HTTP suivent Micrometer (http_server_requests_seconds,
labels method/uri/status) pour que les tableaux de bord Grafana lisent auth-service et student-service pareil."""
import time

from fastapi import FastAPI, Request, Response
from prometheus_client import CONTENT_TYPE_LATEST, Counter, Histogram, generate_latest

HTTP = Histogram(
    "http_server_requests_seconds",
    "Durée des requêtes HTTP",
    ["method", "uri", "status"],
    buckets=(0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10),
)
LOGINS = Counter(
    "auth_login_attempts_total",
    "Tentatives de connexion, par méthode et résultat (success ou motif du refus)",
    ["method", "outcome"],
)

EVENTS = Counter(
    "auth_events_published_total",
    "Événements publiés sur RabbitMQ, par type et résultat (published ou failed)",
    ["event", "outcome"],
)

_SKIPPED = {"/metrics", "/actuator/health"}


def install(app: FastAPI) -> None:
    @app.middleware("http")
    async def _measure(request: Request, call_next):
        started = time.perf_counter()
        status = 500
        try:
            response = await call_next(request)
            status = response.status_code
            return response
        finally:
            route = request.scope.get("route")
            # Le modèle de route (/api/users/{user_id}), pas l'URL réelle : sinon une série par identifiant.
            uri = route.path if route else "UNKNOWN"
            if uri not in _SKIPPED:
                HTTP.labels(request.method, uri, str(status)).observe(time.perf_counter() - started)

    @app.get("/metrics", include_in_schema=False)
    def metrics():
        return Response(generate_latest(), media_type=CONTENT_TYPE_LATEST)


def login_attempt(method: str, success: bool, reason: str | None) -> None:
    LOGINS.labels(method, "success" if success else (reason or "failure")).inc()


def event_published(event: str, ok: bool) -> None:
    EVENTS.labels(event, "published" if ok else "failed").inc()
