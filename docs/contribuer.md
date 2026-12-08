<!-- nav-haut -->
<div class="nav-md">

| [Accueil](../README.md) | [Sommaire](README.md) | [Présentation](presentation.md) | [Installation](installation/README.md) | [Architecture](architecture/README.md) | [Données](donnees/README.md) | [API](api.md) | [Démonstration](demonstration.md) | [Tests](tests-et-ci.md) | **Contribuer** |
|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|

[CampusConnect](../README.md) › [Documentation](README.md) › Contribuer

</div>
<!-- /nav-haut -->

# Contribuer

## Branches

![Le flux de travail](./images/branches.png)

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

## Modifier la documentation

```bash
cd docs
npm install
npm run dev          # le site, rechargé à chaque modification
npm run build        # vérifie aussi les liens
npm run diagrammes   # redessine les images (Google Chrome requis)
npm run navigation   # met à jour les onglets après ajout d'une page
```

Les diagrammes sont décrits dans `docs/outils/` ; les PNG de `docs/images/` sont générés puis versionnés.

<!-- nav-bas -->
<div class="nav-md">

---

[← Tests et CI](tests-et-ci.md) &nbsp;·&nbsp; [↑ Haut de page](#) &nbsp;·&nbsp; [Sommaire](README.md)

</div>
<!-- /nav-bas -->
