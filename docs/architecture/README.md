# Vue d'ensemble

## Contexte

```mermaid
flowchart LR
  E["Étudiant"] --> CC
  L["Enseignant"] --> CC
  A["Administrateur"] --> CC
  CC["CampusConnect"] --> M["Serveur email<br/>(Mailpit en développement)"]
```

## Conteneurs

```mermaid
flowchart TB
  web["Interface web<br/>React + nginx :3000"] --> gw
  mobile["Application mobile<br/>Expo"] --> gw
  gw["api-gateway :8080<br/>vérifie le JWT"]

  subgraph metier["Services métier"]
    auth["auth :8081<br/>FastAPI"]
    student["student :8083<br/>Spring Boot"]
    node["course · enrollment · payment · notification<br/>Express :8082, 8084-8086"]
    py["grade · attendance · timetable · reporting<br/>FastAPI :8087-8090"]
  end

  gw --> auth & student & node & py
  auth & student & node & py <-. "événements" .-> mq["RabbitMQ"]
  auth --> adb[("auth_db")]
  student --> sdb[("student_db")]
  node & py --> cdb[("PostgreSQL campus-db<br/>8 bases")]

  subgraph infra["Infrastructure"]
    cfg["config-server :8888"]
    eureka["discovery-server :8761"]
  end
  gw -. "où est le service ?" .-> eureka
```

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
