# Données

## Une base par service

| Service | Base | Serveur (port hôte par défaut) | Schéma créé par |
|---|---|---|---|
| [auth](auth-service.md) | `auth_db` | `auth-db` (5432) | Alembic |
| [student](student-service.md) | `student_db` | `student-db` (5433) | Flyway |
| [course](course-service.md) | `course_db` | `campus-db` (5434) | au démarrage |
| [enrollment](enrollment-service.md) | `enrollment_db` | `campus-db` | au démarrage |
| [payment](payment-service.md) | `payment_db` | `campus-db` | au démarrage |
| [notification](notification-service.md) | `notification_db` | `campus-db` | au démarrage |
| [grade](grade-service.md) | `grade_db` | `campus-db` | au démarrage |
| [attendance](attendance-service.md) | `attendance_db` | `campus-db` | au démarrage |
| [timetable](timetable-service.md) | `timetable_db` | `campus-db` | au démarrage |
| [reporting](reporting-service.md) | `reporting_db` | `campus-db` | au démarrage |

« Au démarrage » : les tables manquantes sont créées, mais une colonne modifiée n'est **pas** migrée.

## Les identifiants relient les services

Aucune clé étrangère ne traverse deux bases. Un même `UUID` désigne le même objet partout.

```mermaid
flowchart LR
  U["compte<br/>(auth)"] -->|userId| S["étudiants"]
  C["cours<br/>(course)"] -->|courseId| EN["inscriptions"]
  C -->|courseId| T["emploi du temps"]
  U -->|studentId| EN
  EN -->|enrollmentId| P["factures"]
  EN -->|studentId + courseId| G["notes"]
  EN -->|studentId + courseId| A["présences"]
```

## Qui copie quoi

| Donnée d'origine | Copiée dans |
|---|---|
| comptes (auth) | student |
| cours (course) | enrollment, timetable, reporting |
| inscrits (enrollment) | grade, attendance, timetable |
| notes (grade) | course, reporting |

## Consulter une base

```bash
docker compose exec campus-db psql -U campus -d enrollment_db -c '\dt'
docker compose exec student-db psql -U student_user -d student_db
```
