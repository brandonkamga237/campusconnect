# Communication par événements

## Le principe

Un service annonce ce qui s'est passé. Il ne sait pas qui écoute.

- Courtier : RabbitMQ, exchange **topic** durable `campusconnect.events`.
- Une file durable par consommateur : `<service>.events` (student-service : `student-service.user-events`).
- La clé de routage est le type d'événement.

```mermaid
flowchart LR
  P["Producteur"] -->|"enrollment.created"| X{{"campusconnect.events"}}
  X --> Q1["payment-service.events"] --> C1["payment"]
  X --> Q2["notification-service.events"] --> C2["notification"]
  X --> Q3["reporting-service.events"] --> C3["reporting"]
```

## Format d'un message

```json
{
  "eventId": "uuid unique",
  "type": "payment.succeeded",
  "version": 1,
  "occurredAt": "2026-12-08T10:00:00Z",
  "data": { }
}
```

Le contenu de `data` est fixé par les contrats : [`events.contract.json`](../../contracts/events.contract.json) et [`user-event.contract.json`](../../contracts/user-event.contract.json).

## Catalogue

| Événement | Publié par | Écouté par |
|---|---|---|
| `user.registered` | auth | student, notification, reporting |
| `user.email-verified`, `user.updated` | auth | student, reporting |
| `course.created` | course | enrollment, timetable, reporting |
| `course.updated` | course | enrollment, grade, attendance, timetable, reporting |
| `enrollment.created` | enrollment | payment, notification, reporting |
| `enrollment.confirmed` | enrollment | grade, attendance, timetable, notification, reporting |
| `enrollment.cancelled` | enrollment | payment, grade, attendance, timetable, notification, reporting |
| `payment.succeeded` | payment | enrollment, notification, reporting |
| `grade.published` | grade | course, notification, reporting |
| `attendance.absence-recorded` | attendance | notification, reporting |
| `timetable.session-scheduled` | timetable | reporting |

## La saga d'inscription

Une transaction répartie sans chef d'orchestre : chaque service réagit à l'étape précédente.

```mermaid
sequenceDiagram
  actor E as Étudiant
  participant EN as enrollment
  participant MQ as RabbitMQ
  participant PA as payment
  participant NO as notification
  E->>EN: s'inscrire
  EN->>EN: vérifie la capacité
  EN-->>E: PENDING_PAYMENT
  EN->>MQ: enrollment.created
  MQ->>PA: crée la facture
  E->>PA: payer
  PA->>MQ: payment.succeeded
  MQ->>EN: passe à CONFIRMED
  EN->>MQ: enrollment.confirmed
  MQ->>NO: prévient l'étudiant
```

**Compensation** : si l'inscription est annulée, la facture passe à `CANCELLED`, ou `REFUND_DUE` si elle était payée. Un paiement qui arrive après une annulation ne réactive pas l'inscription.

## Fiabilité

| Risque | Réponse |
|---|---|
| Le service plante entre la base et la publication | **boîte d'envoi** : l'événement est écrit dans la même transaction, puis publié (Express et FastAPI) |
| RabbitMQ est arrêté | les événements restent dans la boîte d'envoi |
| Le consommateur est arrêté | le message attend dans sa file durable |
| Le message est livré deux fois | table `processed_events` ; student-service compare la date de l'événement |
| Le traitement échoue | plusieurs essais, puis file `.dlq` |
| La connexion tombe | reconnexion automatique |

Cohérence **à terme** : après une action, les autres services se mettent à jour en général en moins de quelques secondes, pas instantanément.
