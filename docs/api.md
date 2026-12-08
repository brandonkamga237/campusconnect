<!-- nav-haut -->
<div class="nav-md">

| [Accueil](../README.md) | [Sommaire](README.md) | [Présentation](presentation.md) | [Installation](installation/README.md) | [Architecture](architecture/README.md) | [Données](donnees/README.md) | **API** | [Démonstration](demonstration.md) | [Tests](tests-et-ci.md) | [Contribuer](contribuer.md) |
|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|

[CampusConnect](../README.md) › [Documentation](README.md) › API

</div>
<!-- /nav-haut -->

# API

Tout passe par la gateway : `http://localhost:8080` (ou `http://localhost:3000/api/…` via l'interface). Sauf mention « public », envoyer `Authorization: Bearer <accessToken>`.

Erreurs au format `application/problem+json` ; le champ **`code`** est stable.

```bash
TOKEN=$(curl -s localhost:8080/api/auth/login -H 'Content-Type: application/json' \
  -d '{"email":"admin@campusconnect.dev","password":"Admin123!"}' | python3 -c 'import json,sys;print(json.load(sys.stdin)["accessToken"])')
curl -s localhost:8080/api/courses -H "Authorization: Bearer $TOKEN"
```

## Comptes (`/api/auth`)

| Méthode et chemin | Accès |
|---|---|
| `POST /register`, `/login`, `/login/face`, `/refresh`, `/logout` | public |
| `POST /verify-email`, `/verify-email/resend`, `/password/forgot`, `/password/reset` | public |
| `GET /ping` | public |
| `GET /me`, `PUT /me/password`, `GET · POST · DELETE /me/face` | connecté |
| `GET · POST /users`, `GET · PATCH /users/{id}` | ADMIN |

Détail des corps : [README d'auth-service](../authservice/README.md).

## Référentiel et étudiants

`/api/faculties`, `/api/departments`, `/api/fields`, `/api/academic-cycles`, `/api/study-levels` : lecture pour tout utilisateur connecté, écriture (`POST`, `PUT`, `PATCH`, `DELETE`) pour ADMIN. Filières et cycles : `/api/fields/{id}/cycles`.

| `GET /api/students?q=&status=` | ADMIN |
|---|---|

## Cours

| Méthode et chemin | Accès | Corps |
|---|---|---|
| `GET /api/courses[?mine=true]`, `GET /api/courses/{id}` | connecté | |
| `POST /api/courses`, `PUT /api/courses/{id}` | ADMIN | `code, title, capacity, fee, description?, teacherId?, teacherEmail?, status?` |
| `GET /api/courses/{id}/performance` | ADMIN, enseignant du cours | |

## Inscriptions et paiements

| Méthode et chemin | Accès | Corps |
|---|---|---|
| `POST /api/enrollments` | STUDENT | `courseId` |
| `GET /api/enrollments/mine`, `/seats` | connecté | |
| `GET /api/enrollments?courseId=` | ADMIN ; LECTURER (ses cours) | |
| `DELETE /api/enrollments/{id}` | propriétaire, ADMIN | |
| `GET /api/payments/mine` | connecté | |
| `GET /api/payments` | ADMIN | |
| `POST /api/payments/{id}/pay` | propriétaire | `method` : `MOBILE_MONEY` ou `CARD` |

## Notes et présences

| Méthode et chemin | Accès | Corps |
|---|---|---|
| `GET /api/grades/mine`, `GET /api/attendance/mine` | connecté | |
| `PUT /api/grades` | ADMIN, enseignant du cours | `courseId, studentId, score` (0 à 20) |
| `GET /api/grades/courses/{courseId}` | ADMIN, enseignant du cours | |
| `PUT /api/attendance` | ADMIN, enseignant du cours | `courseId, day, records[{studentId, present}]` |
| `GET /api/attendance/courses/{courseId}?day=` | ADMIN, enseignant du cours | |

## Emploi du temps, notifications, rapports

| Méthode et chemin | Accès | Corps |
|---|---|---|
| `GET /api/timetable`, `/api/timetable/mine` | connecté | |
| `POST /api/timetable` | ADMIN | `courseId, weekday` (0 = lundi)`, startsAt, endsAt, room` |
| `DELETE /api/timetable/{id}` | ADMIN | |
| `GET /api/notifications/mine`, `POST /api/notifications/read-all`, `POST /api/notifications/{id}/read` | connecté | |
| `GET /api/reports/summary`, `/api/reports/events` | ADMIN | |

## Documentation interactive

auth http://localhost:8081/docs · student http://localhost:8083/swagger-ui.html · FastAPI http://localhost:8087/docs (puis 8088, 8089, 8090). Les services Express n'ont pas de Swagger.

Collection Postman : [`CampusConnect.postman_collection.json`](../CampusConnect.postman_collection.json) (comptes et référentiel).

<!-- nav-bas -->
<div class="nav-md">

---

[← reporting](donnees/reporting-service.md) &nbsp;·&nbsp; [↑ Haut de page](#) &nbsp;·&nbsp; [Sommaire](README.md) &nbsp;·&nbsp; [Démonstration →](demonstration.md)

</div>
<!-- /nav-bas -->
