<!-- nav-haut -->
<div class="nav-md">

| [Accueil](../../README.md) | [Sommaire](../README.md) | [Présentation](../presentation.md) | [Installation](../installation/README.md) | [Architecture](../architecture/README.md) | **Données** | [API](../api.md) | [Démonstration](../demonstration.md) | [Tests](../tests-et-ci.md) | [Contribuer](../contribuer.md) |
|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|

[CampusConnect](../../README.md) › [Documentation](../README.md) › [Données](README.md) › notification

<sub>DONNÉES</sub> &nbsp; [Vue d’ensemble](README.md) · [auth](auth-service.md) · [student](student-service.md) · [course](course-service.md) · [enrollment](enrollment-service.md) · [payment](payment-service.md) · **notification** · [grade](grade-service.md) · [attendance](attendance-service.md) · [timetable](timetable-service.md) · [reporting](reporting-service.md)

</div>
<!-- /nav-haut -->

# notification-service : modèle de données

Express · base `notification_db`

Les messages destinés à chaque utilisateur.

![Modèle de données](../images/donnees-notification.png)

## Tables techniques

| Table | Colonnes | Rôle |
|---|---|---|
| `outbox` | `seq`, `event_id`, `type`, `body`, `sent_at` | événements à publier |
| `processed_events` | `event_id` | événements déjà traités |

## Événements

Écoute `user.registered`, `enrollment.*` (dossier reçu, validé, refusé, inscription confirmée ou annulée), `payment.succeeded`, `grade.published`, `attendance.absence-recorded`. Ne publie rien (sa boîte d'envoi reste vide). L'email part après l'enregistrement : une panne SMTP ne rejoue pas l'événement.

<!-- nav-bas -->
<div class="nav-md">

---

[← payment](payment-service.md) &nbsp;·&nbsp; [↑ Haut de page](#) &nbsp;·&nbsp; [Sommaire](../README.md) &nbsp;·&nbsp; [grade →](grade-service.md)

</div>
<!-- /nav-bas -->
