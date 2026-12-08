<!-- nav-haut -->
<div class="nav-md">

| [Accueil](../../README.md) | [Sommaire](../README.md) | [Présentation](../presentation.md) | [Installation](../installation/README.md) | [Architecture](../architecture/README.md) | **Données** | [API](../api.md) | [Démonstration](../demonstration.md) | [Tests](../tests-et-ci.md) | [Contribuer](../contribuer.md) |
|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|

[CampusConnect](../../README.md) › [Documentation](../README.md) › [Données](README.md) › timetable

<sub>DONNÉES</sub> &nbsp; [Vue d’ensemble](README.md) · [auth](auth-service.md) · [student](student-service.md) · [course](course-service.md) · [enrollment](enrollment-service.md) · [payment](payment-service.md) · [notification](notification-service.md) · [grade](grade-service.md) · [attendance](attendance-service.md) · **timetable** · [reporting](reporting-service.md)

</div>
<!-- /nav-haut -->

# timetable-service : modèle de données

FastAPI · base `timetable_db`

Un créneau hebdomadaire est saisi une fois ; toutes les séances datées de la période sont créées.

![Modèle de données](../images/donnees-timetable.png)

Les liens de l'image sont logiques : la base ne déclare pas de clé étrangère.

## Règles

- Deux séances qui se chevauchent sont refusées si elles partagent la salle, la classe ou l'enseignant.
- Une séance peut être annulée seule. Retirer un créneau annule ses séances à venir et garde les passées.

## Tables techniques

| Table | Colonnes | Rôle |
|---|---|---|
| `outbox` | `seq`, `type`, `body`, `sent_at` | événements à publier |
| `processed_events` | `event_id` | événements déjà traités |

## Événements

Publie `timetable.session-scheduled`, `timetable.session-cancelled`. Écoute `course.*`, `enrollment.confirmed`, `enrollment.cancelled`.

<!-- nav-bas -->
<div class="nav-md">

---

[← attendance](attendance-service.md) &nbsp;·&nbsp; [↑ Haut de page](#) &nbsp;·&nbsp; [Sommaire](../README.md) &nbsp;·&nbsp; [reporting →](reporting-service.md)

</div>
<!-- /nav-bas -->
