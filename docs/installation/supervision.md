<!-- nav-haut -->
<div class="nav-md">

| [Accueil](../../README.md) | [Sommaire](../README.md) | [Présentation](../presentation.md) | **Installation** | [Architecture](../architecture/README.md) | [Données](../donnees/README.md) | [API](../api.md) | [Démonstration](../demonstration.md) | [Tests](../tests-et-ci.md) | [Contribuer](../contribuer.md) |
|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|

[CampusConnect](../../README.md) › [Documentation](../README.md) › [Installation](README.md) › Supervision

<sub>INSTALLATION</sub> &nbsp; [Choisir](README.md) · [Docker Compose](docker-compose.md) · [Développement local](developpement-local.md) · [Un seul service](un-seul-service.md) · [Mobile](application-mobile.md) · **Supervision** · [Dépannage](depannage.md)

</div>
<!-- /nav-haut -->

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

<!-- nav-bas -->
<div class="nav-md">

---

[← Mobile](application-mobile.md) &nbsp;·&nbsp; [↑ Haut de page](#) &nbsp;·&nbsp; [Sommaire](../README.md) &nbsp;·&nbsp; [Dépannage →](depannage.md)

</div>
<!-- /nav-bas -->
