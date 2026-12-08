<!-- nav-haut -->
<div class="nav-md">

| [Accueil](../../README.md) | [Sommaire](../README.md) | [Présentation](../presentation.md) | **Installation** | [Architecture](../architecture/README.md) | [Données](../donnees/README.md) | [API](../api.md) | [Démonstration](../demonstration.md) | [Tests](../tests-et-ci.md) | [Contribuer](../contribuer.md) |
|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|

[CampusConnect](../../README.md) › [Documentation](../README.md) › [Installation](README.md) › Choisir

<sub>INSTALLATION</sub> &nbsp; **Choisir** · [Docker Compose](docker-compose.md) · [Développement local](developpement-local.md) · [Un seul service](un-seul-service.md) · [Mobile](application-mobile.md) · [Supervision](supervision.md) · [Dépannage](depannage.md)

</div>
<!-- /nav-haut -->

# Installation

## Choisir son mode

| Mode | Pour quoi | Il faut | Mémoire |
|---|---|---|---|
| [Docker Compose](docker-compose.md) | utiliser ou démontrer l'application | Docker | ~4 Go |
| [Développement local](developpement-local.md) | modifier du code avec redémarrage rapide | Docker, JDK 17+, Python 3.12+, Node 22+ | ~3 Go |
| [Un seul service](un-seul-service.md) | travailler sur un service ou lancer ses tests | selon le service | faible |
| [Application mobile](application-mobile.md) | tester sur téléphone | Node 22+, Expo Go | |

## Dans tous les cas

```bash
git clone git@github.com:brandonkamga237/campusconnect.git
cd campusconnect
git config core.hooksPath .githooks   # refuse les "Co-authored-by" dans les commits
```

## Configuration

Le projet démarre sans réglage. Pour changer un port ou un secret, copier [`.env.example`](../../.env.example) vers `.env` (non versionné).

| Variable | Défaut | Rôle |
|---|---|---|
| `AUTH_DB_PORT`, `STUDENT_DB_PORT`, `CAMPUS_DB_PORT` | 5432, 5433, 5434 | ports des bases sur votre machine |
| `MAILPIT_SMTP_PORT` | 1026 | SMTP de développement |
| `BUILD_NETWORK` | `default` | mettre `host` si la construction ne résout pas les noms |
| `JWT_SECRET` | valeur de développement | clé de signature des jetons (32 octets minimum) |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | `admin@campusconnect.dev`, `Admin123!` | premier administrateur |
| `RABBITMQ_USER`, `RABBITMQ_PASSWORD` | `campus`, `campus` | courtier |

> Les valeurs par défaut sont publiques : à changer avant toute mise en ligne.

<!-- nav-bas -->
<div class="nav-md">

---

[← Présentation](../presentation.md) &nbsp;·&nbsp; [↑ Haut de page](#) &nbsp;·&nbsp; [Sommaire](../README.md) &nbsp;·&nbsp; [Docker Compose →](docker-compose.md)

</div>
<!-- /nav-bas -->
