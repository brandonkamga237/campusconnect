# Tests et intégration continue

## Niveaux de tests

| Niveau | Ce qui est vérifié | Où |
|---|---|---|
| Métier et API | règles, droits, validation | chaque service |
| Contrat | un événement a bien les champs promis ; le jeton est lisible par les autres | `contracts/` |
| Intégration | vrais PostgreSQL et RabbitMQ | student-service ; auth-service (PostgreSQL) |
| Bout en bout | toute la pile, à travers les événements | `scripts/e2e.sh`, `scripts/campus-flow.py` |
| Charge | inscriptions et connexions simultanées | `scripts/load.sh` (JMeter, hey) |

Les tests des services Express et FastAPI sont volontairement légers : les règles importantes et les événements, sans Docker.

## Lancer

```bash
npm ci && npm test                                   # services Express
python3 -m venv .venv && .venv/bin/pip install -r shared/python/requirements-dev.txt
for s in grade attendance timetable reporting; do (cd $s-service && ../.venv/bin/pytest -q); done
(cd student-service && ./mvnw verify)                # Docker requis
(cd authservice && python3 -m venv .venv && .venv/bin/pip install -r requirements-dev.txt && .venv/bin/pytest -q)
(cd frontend && npm ci && npm run build)
./scripts/e2e.sh                                     # démarre la pile, joue les parcours, puis EFFACE les données
```

> `e2e.sh` termine par `docker compose down -v`. Pour garder la pile et les données : `KEEP_UP=1 ./scripts/e2e.sh`.

> Si les tests Maven échouent avec « No spring.config.import set » pendant que l'éditeur est ouvert, c'est que l'extension Java écrit dans le même dossier `target/`. Lancer les tests éditeur fermé.

## Intégration continue ([`.github/workflows/ci.yml`](../.github/workflows/ci.yml))

Déclenchée sur `main` et `develop` (push et pull requests).

```mermaid
flowchart LR
  A["Express"] & B["FastAPI"] & C["auth"] & D["Java x4"] & E["Interface web"] --> F["Parcours complet<br/>Docker Compose"]
  G["Compose et Prometheus"]
```
