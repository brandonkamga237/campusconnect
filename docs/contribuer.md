# Contribuer

## Branches

```mermaid
gitGraph
  commit id: "livraison"
  branch develop
  branch feature/ma-fonction
  commit id: "feat"
  commit id: "test"
  checkout develop
  merge feature/ma-fonction
  checkout main
  merge develop
```

| Branche | Contenu |
|---|---|
| `main` | versions stables |
| `develop` | intégration |
| `feature/<sujet>` | une évolution, créée depuis `develop` |

```bash
git switch develop && git switch -c feature/mon-sujet
# ... commits ...
git switch develop && git merge --no-ff feature/mon-sujet
```

Depuis un fork : pousser la branche sur votre fork, puis ouvrir une pull request vers `develop`.

## Commits

Petits, en français, au format `type(portée): résumé` (`feat`, `fix`, `test`, `docs`, `build`, `ci`, `chore`). Pas de ligne `Co-authored-by` (refusée par le hook).

## Ajouter un événement

1. Le décrire dans [`contracts/events.contract.json`](../contracts/events.contract.json).
2. Le publier dans la transaction métier (`emit`).
3. Ajouter un gestionnaire chez chaque consommateur.
4. Tester : le producteur avec `assertContract`, le consommateur avec `deliver`.

## Ajouter un service

Dossier du service, base dans `infra/postgres/init.sql`, entrée dans `docker-compose.yml`, port dans `config-server/.../configurations/`, route dans `api-gateway.yml`, cible dans `monitoring/prometheus.yml`.
