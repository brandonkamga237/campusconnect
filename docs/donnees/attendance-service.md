# attendance-service : modèle de données

FastAPI · base `attendance_db`

Les appels, et la liste des inscrits par cours.

```mermaid
erDiagram
  roster ||--o{ attendance : "a"
  roster {
    string student_id PK
    string course_id PK
    string student_email
    string course_title
    string teacher_id
  }
  attendance {
    string student_id PK
    string course_id PK
    date day PK
    boolean present
    string course_title
  }
```

## Règles

- Une ligne par étudiant, cours et jour : refaire l'appel la met à jour.
- L'absence n'est annoncée qu'au passage à « absent ».

## Tables techniques

| Table | Colonnes | Rôle |
|---|---|---|
| `outbox` | `seq`, `type`, `body`, `sent_at` | événements à publier |
| `processed_events` | `event_id` | événements déjà traités |

## Événements

Publie `attendance.absence-recorded`. Écoute `enrollment.confirmed`, `enrollment.cancelled`, `course.updated`.

[← Toutes les bases](README.md)
