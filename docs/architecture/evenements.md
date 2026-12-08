<!-- nav-haut -->
<div class="nav-md">

| [Accueil](../../README.md) | [Sommaire](../README.md) | [Présentation](../presentation.md) | [Installation](../installation/README.md) | **Architecture** | [Données](../donnees/README.md) | [API](../api.md) | [Démonstration](../demonstration.md) | [Tests](../tests-et-ci.md) | [Contribuer](../contribuer.md) |
|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|

[CampusConnect](../../README.md) › [Documentation](../README.md) › [Architecture](README.md) › Événements

<sub>ARCHITECTURE</sub> &nbsp; [Vue d’ensemble](README.md) · [Composants](composants.md) · **Événements** · [Sécurité](securite.md) · [Choix et limites](decisions-et-limites.md)

</div>
<!-- /nav-haut -->

# Communication par événements

## Le principe

Un service annonce ce qui s'est passé. Il ne sait pas qui écoute.

- Courtier : RabbitMQ, exchange **topic** durable `campusconnect.events`.
- Une file durable par consommateur : `<service>.events` (student-service : `student-service.user-events`).
- La clé de routage est le type d'événement.

![Un événement, plusieurs réactions](../images/evenements.png)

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
| `course.created`, `course.updated` | course | grade, attendance, timetable, notification, reporting |
| `enrollment.created` | enrollment | payment, notification, reporting |
| `enrollment.submitted`, `enrollment.rejected` | enrollment | notification, reporting |
| `enrollment.approved` | enrollment | payment, notification, reporting |
| `enrollment.confirmed` | enrollment | student, payment, grade, attendance, timetable, notification, reporting |
| `enrollment.cancelled` | enrollment | student, payment, grade, attendance, timetable, notification, reporting |
| `payment.succeeded` | payment | enrollment, notification, reporting |
| `payment.overdue` | payment | notification, reporting |
| `grade.published` | grade | course, notification, reporting |
| `attendance.absence-recorded` | attendance | notification, reporting |
| `timetable.session-scheduled` | timetable | attendance, reporting |
| `timetable.session-cancelled` | timetable | attendance, notification, reporting |

## La saga d'inscription

Une transaction répartie sans chef d'orchestre : chaque service réagit à l'étape précédente.

![Du dossier à l'inscription](../images/inscription.png)

**Compensation** : si l'inscription est annulée, les versements en attente passent à `CANCELLED` et les versements payés à `REFUND_DUE`. Un paiement qui arrive après une annulation ne réactive pas l'inscription.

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

<!-- nav-bas -->
<div class="nav-md">

---

[← Composants](composants.md) &nbsp;·&nbsp; [↑ Haut de page](#) &nbsp;·&nbsp; [Sommaire](../README.md) &nbsp;·&nbsp; [Sécurité →](securite.md)

</div>
<!-- /nav-bas -->
