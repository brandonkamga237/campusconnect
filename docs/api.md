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

| Méthode et chemin | Accès | Réponse |
|---|---|---|
| `GET /api/students?q=&status=` | ADMIN | les personnes inscrites seulement : matricule, nom, email, filière, niveau, année ; `q` cherche dans l'email, le nom et le matricule |

## Matières

| Méthode et chemin | Accès | Corps |
|---|---|---|
| `GET /api/courses[?mine=true&fieldId=&levelId=]`, `GET /api/courses/{id}` | connecté | |
| `POST /api/courses`, `PUT /api/courses/{id}` | ADMIN | `code, title, credits, semester, fieldId, fieldName, levelId, levelCode, description?, teacherId?, teacherEmail?` |
| `GET /api/courses/{id}/performance` | ADMIN, enseignant de la matière | |

## Inscriptions

| Méthode et chemin | Accès | Corps |
|---|---|---|
| `POST /api/enrollments` | STUDENT | `firstName, lastName, phone, nationalId, diploma` (`BAC`, `GCE_AL`, `BTS_HND_DUT`, `LICENCE`, `MASTER`), `diplomaSeries` (Bac seulement), `fieldId, fieldName, levelId, levelCode`, `document: {fileName, contentType, data}` (PDF, JPEG ou PNG en base64, 2 Mo au plus ; absent pour une réinscription) |
| `GET /api/enrollments/mine` | connecté | |
| `GET /api/enrollments?status=` | ADMIN | sans `status` : tous sauf les brouillons |
| `GET /api/enrollments/{id}/document` | propriétaire, ADMIN | renvoie le justificatif (fichier) |
| `POST /api/enrollments/{id}/approve` | ADMIN | `fieldName?, levelCode?`, `levelId?` (niveau accordé par équivalence, avec `levelCode`) |
| `POST /api/enrollments/{id}/reject` | ADMIN | `reason` |
| `DELETE /api/enrollments/{id}` | propriétaire avant l'inscription, ADMIN | |

## Paiements

| Méthode et chemin | Accès | Corps |
|---|---|---|
| `GET /api/payments/fees` | connecté | |
| `PUT /api/payments/fees` | ADMIN | `DOSSIER, REGISTRATION, TRANCHE_1, TRANCHE_2` (FCFA), `dueDates: {TRANCHE_1, TRANCHE_2}` (`AAAA-MM-JJ` ou `null`) |
| `GET /api/payments/mine` | connecté | |
| `GET /api/payments` | ADMIN | |
| `POST /api/payments/{id}/pay` | propriétaire, ADMIN | `method` : `MOBILE_MONEY`, `CARD` (`CASH` : ADMIN) |

## Notes

| Méthode et chemin | Accès | Corps |
|---|---|---|
| `PUT /api/grades` | ADMIN, enseignant de la matière | `courseId, studentId, ca?, exam?` (0 à 20) |
| `GET /api/grades/courses/{courseId}` | ADMIN, enseignant de la matière | |
| `GET /api/grades/mine` | connecté | |

## Calendrier et présences

| Méthode et chemin | Accès | Corps |
|---|---|---|
| `POST /api/timetable` | ADMIN | `courseId, weekday` (0 = lundi)`, startsAt, endsAt, room, startsOn, endsOn` |
| `GET /api/timetable` | ADMIN | créneaux hebdomadaires |
| `GET /api/timetable/sessions?start=&end=` | connecté (62 jours au plus) | |
| `DELETE /api/timetable/sessions/{id}`, `DELETE /api/timetable/{slotId}` | ADMIN | |
| `GET /api/attendance/sessions?start=&end=` | ADMIN, LECTURER | |
| `GET /api/attendance/sessions/{id}` | ADMIN, enseignant de la matière | |
| `PUT /api/attendance/sessions/{id}` | ADMIN, enseignant de la matière | `records[{studentId, present}]` |
| `GET /api/attendance/courses/{courseId}` | ADMIN, enseignant de la matière | |
| `GET /api/attendance/mine` | connecté | |

## Notifications et rapports

| Méthode et chemin | Accès |
|---|---|
| `GET /api/notifications/mine?unread=`, `GET /api/notifications/mine/unread` (nombre), `POST /api/notifications/read-all`, `POST /api/notifications/{id}/read`, `DELETE /api/notifications/{id}`, `DELETE /api/notifications?read=` (vider : tout, ou les lues) | connecté |
| `GET /api/reports/summary`, `/api/reports/events` | ADMIN |

## Documentation interactive

auth http://localhost:8081/docs · student http://localhost:8083/swagger-ui.html · FastAPI http://localhost:8087/docs (puis 8088, 8089, 8090). Les services Express n'ont pas de Swagger.

Collection Postman : [`CampusConnect.postman_collection.json`](../CampusConnect.postman_collection.json) (comptes et référentiel).

<!-- nav-bas -->
<div class="nav-md">

---

[← reporting](donnees/reporting-service.md) &nbsp;·&nbsp; [↑ Haut de page](#) &nbsp;·&nbsp; [Sommaire](README.md) &nbsp;·&nbsp; [Démonstration →](demonstration.md)

</div>
<!-- /nav-bas -->
