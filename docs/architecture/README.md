<!-- nav-haut -->
<div class="nav-md">

| [Accueil](../../README.md) | [Sommaire](../README.md) | [Présentation](../presentation.md) | [Installation](../installation/README.md) | **Architecture** | [Données](../donnees/README.md) | [API](../api.md) | [Démonstration](../demonstration.md) | [Tests](../tests-et-ci.md) | [Contribuer](../contribuer.md) |
|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|

[CampusConnect](../../README.md) › [Documentation](../README.md) › [Architecture](README.md) › Vue d’ensemble

<sub>ARCHITECTURE</sub> &nbsp; **Vue d’ensemble** · [Composants](composants.md) · [Événements](evenements.md) · [Sécurité](securite.md) · [Choix et limites](decisions-et-limites.md)

</div>
<!-- /nav-haut -->

# Vue d'ensemble

## Contexte

![Qui utilise CampusConnect](../images/contexte.png)

## Conteneurs

![Architecture de CampusConnect](../images/architecture.png)

## Deux façons de communiquer

| | Synchrone (HTTP) | Asynchrone (événements) |
|---|---|---|
| Qui | client → gateway → service | service → service |
| Quand | l'utilisateur attend la réponse | un autre service doit être informé |
| Si le destinataire est arrêté | la requête échoue | le message attend dans sa file |

**Aucun service métier n'en appelle un autre en HTTP.**

## Les services

| Service | Technologie | Port | Responsabilité |
|---|---|---|---|
| config-server | Spring Boot | 8888 | configuration centralisée |
| discovery-server | Spring Boot (Eureka) | 8761 | annuaire |
| api-gateway | Spring Cloud Gateway | 8080 | routage et contrôle du JWT |
| [auth](../donnees/auth-service.md) | FastAPI | 8081 | comptes et connexion |
| [student](../donnees/student-service.md) | Spring Boot | 8083 | référentiel et étudiants |
| [course](../donnees/course-service.md) | Express | 8082 | cours |
| [enrollment](../donnees/enrollment-service.md) | Express | 8084 | inscriptions |
| [payment](../donnees/payment-service.md) | Express | 8085 | paiements |
| [notification](../donnees/notification-service.md) | Express | 8086 | notifications |
| [grade](../donnees/grade-service.md) | FastAPI | 8087 | notes |
| [attendance](../donnees/attendance-service.md) | FastAPI | 8088 | présences |
| [timetable](../donnees/timetable-service.md) | FastAPI | 8089 | emploi du temps |
| [reporting](../donnees/reporting-service.md) | FastAPI | 8090 | rapports |

## Enregistrement et configuration

Au démarrage, un service demande sa configuration au config-server ([`configurations/`](../../config-server/src/main/resources/configurations/)), puis s'enregistre dans Eureka. La gateway route `/api/<ressource>/**` vers `lb://<service>`.

<!-- nav-bas -->
<div class="nav-md">

---

[← Dépannage](../installation/depannage.md) &nbsp;·&nbsp; [↑ Haut de page](#) &nbsp;·&nbsp; [Sommaire](../README.md) &nbsp;·&nbsp; [Composants →](composants.md)

</div>
<!-- /nav-bas -->
