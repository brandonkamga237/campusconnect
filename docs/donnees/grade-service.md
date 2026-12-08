# grade-service : modèle de données

FastAPI · base `grade_db`

Les notes, et la liste des inscrits par cours.

```mermaid
erDiagram
  roster ||--o| grades : "peut recevoir"
  roster {
    string student_id PK
    string course_id PK
    string student_email
    string course_title
    string teacher_id
  }
  grades {
    string student_id PK
    string course_id PK
    string course_title
    float score "0 à 20"
  }
```

## Règles

- `roster` est une copie construite à partir des événements ; seuls les inscrits confirmés y figurent.
- Une nouvelle saisie remplace la note précédente.

## Tables techniques

| Table | Colonnes | Rôle |
|---|---|---|
| `outbox` | `seq`, `type`, `body`, `sent_at` | événements à publier |
| `processed_events` | `event_id` | événements déjà traités |

## Événements

Publie `grade.published`. Écoute `enrollment.confirmed`, `enrollment.cancelled`, `course.updated`.

[← Toutes les bases](README.md)
