# payment-service : modèle de données

Express · base `payment_db`

Une facture par inscription payante.

```mermaid
erDiagram
  invoices {
    uuid id PK
    uuid enrollment_id UK
    uuid student_id
    text student_email
    uuid course_id
    text course_title
    int amount "FCFA"
    text status "PENDING, PAID, CANCELLED, REFUND_DUE"
    text method "MOBILE_MONEY, CARD"
    text reference
    timestamptz paid_at
    timestamptz created_at
  }
```

## États

```mermaid
stateDiagram-v2
  [*] --> PENDING : enrollment.created
  PENDING --> PAID : paiement
  PENDING --> CANCELLED : inscription annulée
  PAID --> REFUND_DUE : inscription annulée
```

## Tables techniques

| Table | Colonnes | Rôle |
|---|---|---|
| `outbox` | `seq`, `event_id`, `type`, `body`, `sent_at` | événements à publier |
| `processed_events` | `event_id` | événements déjà traités |

## Événements

Publie `payment.succeeded`. Écoute `enrollment.created`, `enrollment.cancelled`.

[← Toutes les bases](README.md)
