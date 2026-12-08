# Supervision

```bash
docker compose --profile monitoring up -d
```

| Outil | Adresse | Identifiants |
|---|---|---|
| Prometheus | http://localhost:9090 | |
| Grafana | http://localhost:3001 | `admin` / `admin` |
| RabbitMQ | http://localhost:15672 | `campus` / `campus` |

Le tableau de bord CampusConnect est chargé automatiquement dans Grafana : requêtes par seconde, erreurs 5xx, latence p50 et p95, codes HTTP, connexions, mémoire JVM, services joignables, événements publiés et consommés, messages en attente.

## Ce qui est mesuré

| Métrique | Source |
|---|---|
| `http_server_requests_seconds` | tous les services métier |
| `campus_events_total{direction,type,outcome}` | services Express et FastAPI |
| `auth_login_attempts_total`, `auth_events_published_total` | auth-service |
| `rabbitmq_queue_messages_ready` | RabbitMQ |

config-server, discovery-server et api-gateway ne sont pas interrogés par Prometheus.

## Alertes ([`monitoring/alerts.yml`](../../monitoring/alerts.yml))

| Alerte | Déclenchement |
|---|---|
| `ServiceDown` | un service ne répond plus depuis 1 minute |
| `HighErrorRate` | plus de 5 % d'erreurs 5xx |
| `SlowRequests` | latence p95 supérieure à 1 s |
| `LoginFailuresSpike` | plus d'une connexion refusée par seconde |
| `EventsInDeadLetter` | des événements n'ont pas pu être traités |

Les alertes sont visibles dans Prometheus ; aucun envoi (email, messagerie) n'est configuré.
