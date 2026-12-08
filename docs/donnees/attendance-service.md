<!-- nav-haut -->
<div class="nav-md">

| [Accueil](../../README.md) | [Sommaire](../README.md) | [Présentation](../presentation.md) | [Installation](../installation/README.md) | [Architecture](../architecture/README.md) | **Données** | [API](../api.md) | [Démonstration](../demonstration.md) | [Tests](../tests-et-ci.md) | [Contribuer](../contribuer.md) |
|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|

[CampusConnect](../../README.md) › [Documentation](../README.md) › [Données](README.md) › attendance

<sub>DONNÉES</sub> &nbsp; [Vue d’ensemble](README.md) · [auth](auth-service.md) · [student](student-service.md) · [course](course-service.md) · [enrollment](enrollment-service.md) · [payment](payment-service.md) · [notification](notification-service.md) · [grade](grade-service.md) · **attendance** · [timetable](timetable-service.md) · [reporting](reporting-service.md)

</div>
<!-- /nav-haut -->

# attendance-service : modèle de données

FastAPI · base `attendance_db`

L'appel, fait sur les séances prévues au calendrier.

![Modèle de données](../images/donnees-attendance.png)

## Règles

- Pas d'appel sans séance prévue ni sur une séance annulée.
- **L'appel suit le calendrier** : il s'ouvre 15 minutes avant le début de la séance et se ferme à la fin de sa journée, à l'heure du campus (`CAMPUS_TZ`, `Africa/Douala` par défaut). Après, seul l'administrateur peut corriger.
- Une ligne par étudiant et par séance : refaire l'appel la met à jour.
- L'absence n'est annoncée qu'au passage à « absent ».

## Tables techniques

| Table | Colonnes | Rôle |
|---|---|---|
| `outbox` | `seq`, `type`, `body`, `sent_at` | événements à publier |
| `processed_events` | `event_id` | événements déjà traités |

## Événements

Publie `attendance.absence-recorded`. Écoute `timetable.session-scheduled`, `timetable.session-cancelled`, `enrollment.confirmed`, `enrollment.cancelled`, `course.*`.

<!-- nav-bas -->
<div class="nav-md">

---

[← grade](grade-service.md) &nbsp;·&nbsp; [↑ Haut de page](#) &nbsp;·&nbsp; [Sommaire](../README.md) &nbsp;·&nbsp; [timetable →](timetable-service.md)

</div>
<!-- /nav-bas -->
