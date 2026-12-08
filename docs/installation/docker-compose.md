<!-- nav-haut -->
<div class="nav-md">

| [Accueil](../../README.md) | [Sommaire](../README.md) | [Présentation](../presentation.md) | **Installation** | [Architecture](../architecture/README.md) | [Données](../donnees/README.md) | [API](../api.md) | [Démonstration](../demonstration.md) | [Tests](../tests-et-ci.md) | [Contribuer](../contribuer.md) |
|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|

[CampusConnect](../../README.md) › [Documentation](../README.md) › [Installation](README.md) › Docker Compose

<sub>INSTALLATION</sub> &nbsp; [Choisir](README.md) · **Docker Compose** · [Développement local](developpement-local.md) · [Un seul service](un-seul-service.md) · [Mobile](application-mobile.md) · [Supervision](supervision.md) · [Dépannage](depannage.md)

</div>
<!-- /nav-haut -->

# Tout avec Docker Compose

## Démarrer

```bash
docker compose up -d --build
```

Le premier lancement télécharge images et dépendances : comptez plusieurs minutes. Les suivants sont rapides.

Aucun profil n'est nécessaire ; `--profile monitoring` ajoute seulement Prometheus et Grafana.

## Données de démonstration

Le service `seed` remplit le campus au premier démarrage puis s'arrête (`Exited (0)` est normal). Aux démarrages suivants, il voit que tout est là et ne change rien. Pour une base vide :

```bash
SEED_DEMO=false docker compose up -d
```

Ses comptes ont un mot de passe connu : à désactiver hors d'une démonstration.

```bash
docker compose ps                    # état ; tout doit devenir "healthy" ou "running"
./scripts/campus-flow.py             # vérifie que tous les services communiquent
```

## Adresses

| Adresse | Contenu |
|---|---|
| http://localhost:3000 | application web |
| http://localhost:8080 | gateway (API) |
| http://localhost:8761 | Eureka : services enregistrés |
| http://localhost:15672 | RabbitMQ (`campus` / `campus`) |
| http://localhost:8025 | Mailpit : emails envoyés |

Compte : `admin@campusconnect.dev` / `Admin123!`.

## Ce qui démarre

`config-server` puis `discovery-server` d'abord ; les autres attendent qu'ils soient prêts, ainsi que leur base et RabbitMQ. La gateway peut mettre environ 30 secondes de plus à découvrir un service qui vient de s'enregistrer.

## Au quotidien

```bash
docker compose logs -f enrollment-service     # suivre un service
docker compose up -d --build course-service   # reconstruire un service après modification
docker compose stop                           # arrêter en gardant les données
docker compose down                           # supprimer les conteneurs, garder les données
docker compose down -v                        # tout effacer, données comprises
```

## Démarrer seulement une partie

Compose démarre aussi les dépendances du service demandé :

```bash
docker compose up -d frontend auth-service student-service course-service
```

<!-- nav-bas -->
<div class="nav-md">

---

[← Choisir](README.md) &nbsp;·&nbsp; [↑ Haut de page](#) &nbsp;·&nbsp; [Sommaire](../README.md) &nbsp;·&nbsp; [Développement local →](developpement-local.md)

</div>
<!-- /nav-bas -->
