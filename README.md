# CampusConnect

Application de gestion de campus en **microservices** : comptes, référentiel académique, cours, inscriptions, paiements, notes, présences, emploi du temps, notifications et rapports. Les services métier communiquent par **événements RabbitMQ**.

| | |
|---|---|
| 10 services métier | FastAPI (5), Express (4), Spring Boot (1) |
| 3 services d'infrastructure | config-server, discovery-server (Eureka), api-gateway |
| Interfaces | web (React), mobile (Expo, comptes et référentiel seulement) |
| Données | PostgreSQL, une base par service |
| Supervision | Prometheus et Grafana |

## Démarrage rapide

Prérequis : Docker avec Docker Compose, environ 4 Go de mémoire libre.

```bash
git clone git@github.com:brandonkamga237/campusconnect.git
cd campusconnect
docker compose up -d --build
```

Application : http://localhost:3000 · compte `admin@campusconnect.dev` / `Admin123!`

Un problème au démarrage ? Voir le [dépannage](docs/installation/depannage.md).

## Documentation

Tout est dans [`docs/`](docs/README.md) :

| Je veux… | Page |
|---|---|
| comprendre le projet | [Présentation](docs/presentation.md) |
| l'installer | [Les différentes façons](docs/installation/README.md) |
| voir l'architecture | [Vue d'ensemble](docs/architecture/README.md) · [composants](docs/architecture/composants.md) · [événements](docs/architecture/evenements.md) |
| voir les données | [Modèles de données](docs/donnees/README.md) |
| appeler les API | [API](docs/api.md) |
| faire une démonstration | [Scénario guidé](docs/demonstration.md) |
| contribuer | [Branches et commits](docs/contribuer.md) · [tests et CI](docs/tests-et-ci.md) |
