# course-service : modèle de données

Express · base `course_db`

Les cours et les notes reçues, pour calculer la performance.

```mermaid
erDiagram
  courses ||--o{ course_grades : "reçoit"
  courses {
    uuid id PK
    text code UK
    text title
    text description
    int capacity "supérieure à 0"
    int fee "FCFA, 0 = gratuit"
    uuid teacher_id "compte enseignant"
    text teacher_email
    text status "OPEN, CLOSED"
    timestamptz created_at
  }
  course_grades {
    uuid course_id PK
    uuid student_id PK
    real score
  }
```

## Tables techniques

| Table | Colonnes | Rôle |
|---|---|---|
| `outbox` | `seq`, `event_id`, `type`, `body`, `sent_at` | événements à publier |
| `processed_events` | `event_id` | événements déjà traités |

## Événements

Publie `course.created`, `course.updated`. Écoute `grade.published`.

[← Toutes les bases](README.md)
