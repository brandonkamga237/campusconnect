# reporting-service : modèle de données

FastAPI · base `reporting_db`

Le dernier état connu de chaque objet, et le journal des événements reçus.

```mermaid
erDiagram
  facts {
    string kind PK "user, course, enrollment, payment, grade, absence"
    string key PK
    string course_id
    string label "rôles, titre ou statut"
    float value "montant ou note"
  }
  journal {
    int id PK
    string type
    string occurred_at
    text detail
  }
```

## Principe

Les chiffres sont calculés à partir de `facts` : un message rejoué ne compte pas deux fois.

## Tables techniques

| Table | Colonnes | Rôle |
|---|---|---|
| `outbox` | `seq`, `type`, `body`, `sent_at` | événements à publier |
| `processed_events` | `event_id` | événements déjà traités |

## Événements

Écoute **tous** les événements (`#`). Ne publie rien.

[← Toutes les bases](README.md)
