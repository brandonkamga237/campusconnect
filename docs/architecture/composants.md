<!-- nav-haut -->
<div class="nav-md">

| [Accueil](../../README.md) | [Sommaire](../README.md) | [Présentation](../presentation.md) | [Installation](../installation/README.md) | **Architecture** | [Données](../donnees/README.md) | [API](../api.md) | [Démonstration](../demonstration.md) | [Tests](../tests-et-ci.md) | [Contribuer](../contribuer.md) |
|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|

[CampusConnect](../../README.md) › [Documentation](../README.md) › [Architecture](README.md) › Composants

<sub>ARCHITECTURE</sub> &nbsp; [Vue d’ensemble](README.md) · **Composants** · [Événements](evenements.md) · [Sécurité](securite.md) · [Choix et limites](decisions-et-limites.md)

</div>
<!-- /nav-haut -->

# Vue composants

## Services Express et FastAPI

Les huit services légers ont la même forme : un **kit commun** pour la plomberie, et un **fichier métier** par service.

![Anatomie d'un service](../images/composants.png)

| Kit | Emplacement | Utilisé par |
|---|---|---|
| `campus-kit` (Node) | [`shared/node/index.js`](../../shared/node/index.js) | course, enrollment, payment, notification |
| `campus_kit` (Python) | [`shared/python/campus_kit/`](../../shared/python/campus_kit/) | grade, attendance, timetable, reporting |

Métier : `<service>/src/service.js` pour Express, `<service>/<nom>.py` pour FastAPI. Le module `roster.py` (qui suit quel cours) est partagé par les notes, les présences et l'emploi du temps.

## Traitement d'un événement

![Traitement d'un événement](../images/traitement.png)

## auth-service

![Composants d'auth-service](../images/composants-auth.png)

## student-service

![Composants de student-service](../images/composants-student.png)

Paquets : `academic` (référentiel), `account` (étudiants et RabbitMQ), `common`, `config`.

## Interface web

| Dossier | Contenu |
|---|---|
| `frontend/src/api` | appels HTTP, session, traduction des erreurs |
| `frontend/src/auth` | utilisateur courant, pages protégées |
| `frontend/src/pages` | `auth/`, `academic/`, `campus/` |
| `frontend/src/ui` | composants réutilisables |

nginx sert l'interface et relaie `/api` vers la gateway : même origine, donc aucun CORS à configurer.

<!-- nav-bas -->
<div class="nav-md">

---

[← Vue d’ensemble](README.md) &nbsp;·&nbsp; [↑ Haut de page](#) &nbsp;·&nbsp; [Sommaire](../README.md) &nbsp;·&nbsp; [Événements →](evenements.md)

</div>
<!-- /nav-bas -->
