# timetable-service : modèle de données

FastAPI · base `timetable_db`

Les séances hebdomadaires, avec une copie des cours et des inscrits.

```mermaid
erDiagram
  courses ||--o{ sessions : "planifie"
  courses ||--o{ roster : "est suivi"
  courses {
    string id PK "copie de course-service"
    string code
    string title
    string teacher_id
  }
  sessions {
    string id PK
    string course_id FK
    int weekday "0 = lundi"
    time starts_at
    time ends_at
    string room
  }
  roster {
    string student_id PK
    string course_id PK
    string student_email
    string course_title
    string teacher_id
  }
```

Les liens du schéma sont logiques : la base ne déclare pas de clé étrangère.

## Règles

Deux séances qui se chevauchent le même jour sont refusées si elles partagent la salle, le cours ou l'enseignant. Deux séances qui se suivent sont permises.

## Tables techniques

| Table | Colonnes | Rôle |
|---|---|---|
| `outbox` | `seq`, `type`, `body`, `sent_at` | événements à publier |
| `processed_events` | `event_id` | événements déjà traités |

## Événements

Publie `timetable.session-scheduled`. Écoute `course.*`, `enrollment.confirmed`, `enrollment.cancelled`.

[← Toutes les bases](README.md)
