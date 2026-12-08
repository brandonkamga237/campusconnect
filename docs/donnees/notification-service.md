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

Les messages destinés à chaque utilisateur : l'étudiant (dossier, paiements, notes, absences, séances annulées de sa classe), l'enseignant (matières confiées, étudiants qui rejoignent ou quittent ses classes, séances annulées) et l'administration (dossiers à étudier, nouveaux inscrits, tranches en retard).

## Règles

- Une notification va à une personne (`user_id`) ou à **tous les comptes d'un rôle** (`role`, ici `ADMIN`). Pour ces dernières, la lecture et l'effacement sont propres à chaque personne (`notification_states`).
- Chaque notification a une **catégorie** (`kind` : `enrollment`, `payment`, `grade`, `attendance`, `timetable`, `class`, `account`) et un **lien** vers la page à ouvrir.
- On peut marquer une notification lue, tout marquer lu, en effacer une, vider les lues ou tout vider.
- Copies locales : `teachings` (qui enseigne quelle matière, depuis `course.*`) et `members` (qui est dans quelle classe, depuis `enrollment.confirmed` / `.cancelled`).

![Modèle de données](../images/donnees-notification.png)

## Tables techniques

| Table | Colonnes | Rôle |
|---|---|---|
| `outbox` | `seq`, `event_id`, `type`, `body`, `sent_at` | événements à publier |
| `processed_events` | `event_id` | événements déjà traités |

## Événements

Écoute `user.registered`, `enrollment.*`, `payment.succeeded`, `payment.overdue`, `grade.published`, `attendance.absence-recorded`, `course.created`, `course.updated`, `timetable.session-cancelled`. Ne publie rien (sa boîte d'envoi reste vide). L'email part après l'enregistrement : une panne SMTP ne rejoue pas l'événement.

<!-- nav-bas -->
<div class="nav-md">

---

[← payment](payment-service.md) &nbsp;·&nbsp; [↑ Haut de page](#) &nbsp;·&nbsp; [Sommaire](../README.md) &nbsp;·&nbsp; [grade →](grade-service.md)

</div>
<!-- /nav-bas -->
