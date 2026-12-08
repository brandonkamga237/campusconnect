# notification-service : modèle de données

Express · base `notification_db`

Les messages destinés à chaque utilisateur.

```mermaid
erDiagram
  notifications {
    uuid id PK
    uuid user_id
    text title
    text message
    boolean read
    timestamptz created_at
  }
```

## Tables techniques

| Table | Colonnes | Rôle |
|---|---|---|
| `outbox` | `seq`, `event_id`, `type`, `body`, `sent_at` | événements à publier |
| `processed_events` | `event_id` | événements déjà traités |

## Événements

Écoute `user.registered`, `enrollment.*`, `payment.succeeded`, `grade.published`, `attendance.absence-recorded`. Ne publie rien (sa boîte d'envoi reste vide). L'email part après l'enregistrement : une panne SMTP ne rejoue pas l'événement.

[← Toutes les bases](README.md)
