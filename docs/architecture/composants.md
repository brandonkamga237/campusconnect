# Vue composants

## Services Express et FastAPI

Les huit services légers ont la même forme : un **kit commun** pour la plomberie, et un **fichier métier** par service.

```mermaid
flowchart TB
  subgraph service["Un service"]
    metier["Métier<br/>schéma · routes · gestionnaires d'événements"]
    subgraph kit["Kit commun"]
      http["HTTP<br/>erreurs problem+json"]
      jwt["Contrôle JWT et rôles"]
      bus["RabbitMQ<br/>boîte d'envoi · idempotence · dead-letter"]
      obs["Santé et métriques"]
      reg["Eureka et config-server"]
    end
    metier --> http & jwt & bus
  end
  http --> gw["Gateway"]
  bus <--> mq["RabbitMQ"]
  metier --> db[("Sa base")]
```

| Kit | Emplacement | Utilisé par |
|---|---|---|
| `campus-kit` (Node) | [`shared/node/index.js`](../../shared/node/index.js) | course, enrollment, payment, notification |
| `campus_kit` (Python) | [`shared/python/campus_kit/`](../../shared/python/campus_kit/) | grade, attendance, timetable, reporting |

Métier : `<service>/src/service.js` pour Express, `<service>/<nom>.py` pour FastAPI. Le module `roster.py` (qui suit quel cours) est partagé par les notes, les présences et l'emploi du temps.

## Traitement d'un événement

```mermaid
sequenceDiagram
  participant MQ as RabbitMQ
  participant K as Kit
  participant H as Gestionnaire métier
  participant DB as Base
  MQ->>K: message
  K->>DB: début de transaction
  K->>DB: événement déjà traité ?
  alt nouveau
    K->>H: données
    H->>DB: mise à jour
    H->>DB: nouvel événement dans la boîte d'envoi
    K->>DB: validation
  else doublon
    K->>DB: rien
  end
  K->>MQ: accusé de réception
```

## auth-service

```mermaid
flowchart LR
  routers["routers/<br/>auth · me · users"] --> services["services/<br/>auth · users · faces"]
  services --> models["models.py"] --> db[("auth_db")]
  services --> security["security.py<br/>Argon2 · JWT"]
  services --> face["face.py<br/>OpenCV"]
  routers --> mailer["mailer.py"]
  routers --> events["events.py<br/>publication"]
```

## student-service

```mermaid
flowchart LR
  ctrl["Contrôleurs REST"] --> svc["Services métier"] --> repo["Repositories JPA"] --> db[("student_db")]
  sec["SecurityConfig<br/>JWT et rôles"] --> ctrl
  listener["UserEventListener"] --> proj["StudentProjection"] --> repo
```

Paquets : `academic` (référentiel), `account` (étudiants et RabbitMQ), `common`, `config`.

## Interface web

| Dossier | Contenu |
|---|---|
| `frontend/src/api` | appels HTTP, session, traduction des erreurs |
| `frontend/src/auth` | utilisateur courant, pages protégées |
| `frontend/src/pages` | `auth/`, `academic/`, `campus/` |
| `frontend/src/ui` | composants réutilisables |

nginx sert l'interface et relaie `/api` vers la gateway : même origine, donc aucun CORS à configurer.
