<!-- nav-haut -->
<div class="nav-md">

| [Accueil](../../README.md) | [Sommaire](../README.md) | [Présentation](../presentation.md) | **Installation** | [Architecture](../architecture/README.md) | [Données](../donnees/README.md) | [API](../api.md) | [Démonstration](../demonstration.md) | [Tests](../tests-et-ci.md) | [Contribuer](../contribuer.md) |
|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|

[CampusConnect](../../README.md) › [Documentation](../README.md) › [Installation](README.md) › Un seul service

<sub>INSTALLATION</sub> &nbsp; [Choisir](README.md) · [Docker Compose](docker-compose.md) · [Développement local](developpement-local.md) · **Un seul service** · [Mobile](application-mobile.md) · [Supervision](supervision.md) · [Dépannage](depannage.md)

</div>
<!-- /nav-haut -->

# Travailler sur un seul service

## Lancer ses tests (le plus rapide)

| Service | Commande (depuis la racine) | Docker |
|---|---|---|
| course, enrollment, payment, notification | `npm ci` puis `npm test --workspace course-service` | non |
| grade, attendance, timetable, reporting | voir ci-dessous | non |
| auth | `cd authservice && .venv/bin/pytest -q` | seulement avec `AUTH_TEST_POSTGRES=1` |
| student | `cd student-service && ./mvnw test` (unitaires), `./mvnw verify` (+ intégration) | pour `verify` |

Services FastAPI :

```bash
python3 -m venv .venv && .venv/bin/pip install -r shared/python/requirements-dev.txt
cd grade-service && ../.venv/bin/pytest -q
```

## Le faire tourner avec son infrastructure

```bash
docker compose up -d --build grade-service    # démarre aussi config, Eureka, base et RabbitMQ
```

Pour passer par la gateway, ajouter `api-gateway auth-service`.

Guides propres à chaque service : le `README.md` de son dossier.

<!-- nav-bas -->
<div class="nav-md">

---

[← Développement local](developpement-local.md) &nbsp;·&nbsp; [↑ Haut de page](#) &nbsp;·&nbsp; [Sommaire](../README.md) &nbsp;·&nbsp; [Mobile →](application-mobile.md)

</div>
<!-- /nav-bas -->
