<!-- nav-haut -->
<div class="nav-md">

| [Accueil](../../README.md) | [Sommaire](../README.md) | [Présentation](../presentation.md) | **Installation** | [Architecture](../architecture/README.md) | [Données](../donnees/README.md) | [API](../api.md) | [Démonstration](../demonstration.md) | [Tests](../tests-et-ci.md) | [Contribuer](../contribuer.md) |
|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|

[CampusConnect](../../README.md) › [Documentation](../README.md) › [Installation](README.md) › Développement local

<sub>INSTALLATION</sub> &nbsp; [Choisir](README.md) · [Docker Compose](docker-compose.md) · **Développement local** · [Un seul service](un-seul-service.md) · [Mobile](application-mobile.md) · [Supervision](supervision.md) · [Dépannage](depannage.md)

</div>
<!-- /nav-haut -->

# Développement local

Seules l'infrastructure (bases, RabbitMQ, Mailpit) tourne dans Docker. Les services s'exécutent sur la machine, ce qui évite de reconstruire une image à chaque modification.

## Prérequis

Docker, JDK 17 ou plus, Python 3.12 ou plus, Node 22 ou plus.

## Démarrer

```bash
./scripts/start-local.sh          # Ctrl+C arrête tout
```

Le script démarre les services dans l'ordre et attend chacun avant le suivant. Les journaux sont dans `.logs/<service>.log`.

Dans un second terminal, pour l'interface :

```bash
cd frontend && npm install && npm run dev      # http://localhost:3000
```

## Modes à ne pas mélanger

Le script et `docker compose up` utilisent les mêmes ports. Arrêter l'un avant de lancer l'autre (`docker compose down`).

<!-- nav-bas -->
<div class="nav-md">

---

[← Docker Compose](docker-compose.md) &nbsp;·&nbsp; [↑ Haut de page](#) &nbsp;·&nbsp; [Sommaire](../README.md) &nbsp;·&nbsp; [Un seul service →](un-seul-service.md)

</div>
<!-- /nav-bas -->
