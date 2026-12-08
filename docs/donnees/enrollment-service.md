# enrollment-service : modèle de données

Express · base `enrollment_db`

Les inscriptions et une copie des cours.

```mermaid
erDiagram
  courses ||--o{ enrollments : "accueille"
  courses {
    uuid id PK "copie de course-service"
    text code
    text title
    int capacity
    int fee
    uuid teacher_id
    text status
  }
  enrollments {
    uuid id PK
    uuid student_id
    text student_email
    uuid course_id FK
    text status "PENDING_PAYMENT, CONFIRMED, CANCELLED"
    timestamptz created_at
  }
```

## Règles

- Une seule inscription active par étudiant et par cours (index unique partiel).
- La ligne du cours est verrouillée pendant l'inscription : deux étudiants ne prennent pas la dernière place.

```mermaid
stateDiagram-v2
  [*] --> PENDING_PAYMENT : cours payant
  [*] --> CONFIRMED : cours gratuit
  PENDING_PAYMENT --> CONFIRMED : payment.succeeded
  PENDING_PAYMENT --> CANCELLED
  CONFIRMED --> CANCELLED
```

## Tables techniques

| Table | Colonnes | Rôle |
|---|---|---|
| `outbox` | `seq`, `event_id`, `type`, `body`, `sent_at` | événements à publier |
| `processed_events` | `event_id` | événements déjà traités |

## Événements

Publie `enrollment.created`, `enrollment.confirmed`, `enrollment.cancelled`. Écoute `course.*`, `payment.succeeded`.

[← Toutes les bases](README.md)
