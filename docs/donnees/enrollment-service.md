<!-- nav-haut -->
<div class="nav-md">

| [Accueil](../../README.md) | [Sommaire](../README.md) | [Présentation](../presentation.md) | [Installation](../installation/README.md) | [Architecture](../architecture/README.md) | **Données** | [API](../api.md) | [Démonstration](../demonstration.md) | [Tests](../tests-et-ci.md) | [Contribuer](../contribuer.md) |
|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|

[CampusConnect](../../README.md) › [Documentation](../README.md) › [Données](README.md) › enrollment

<sub>DONNÉES</sub> &nbsp; [Vue d’ensemble](README.md) · [auth](auth-service.md) · [student](student-service.md) · [course](course-service.md) · **enrollment** · [payment](payment-service.md) · [notification](notification-service.md) · [grade](grade-service.md) · [attendance](attendance-service.md) · [timetable](timetable-service.md) · [reporting](reporting-service.md)

</div>
<!-- /nav-haut -->

# enrollment-service : modèle de données

Express · base `enrollment_db`

Les inscriptions et une copie des cours.

![Modèle de données](../images/donnees-enrollment.png)

## Règles

- Une seule inscription active par étudiant et par cours (index unique partiel).
- La ligne du cours est verrouillée pendant l'inscription : deux étudiants ne prennent pas la dernière place.

![Cycle de vie d'une inscription](../images/cycle-inscription.png)

## Tables techniques

| Table | Colonnes | Rôle |
|---|---|---|
| `outbox` | `seq`, `event_id`, `type`, `body`, `sent_at` | événements à publier |
| `processed_events` | `event_id` | événements déjà traités |

## Événements

Publie `enrollment.created`, `enrollment.confirmed`, `enrollment.cancelled`. Écoute `course.*`, `payment.succeeded`.

<!-- nav-bas -->
<div class="nav-md">

---

[← course](course-service.md) &nbsp;·&nbsp; [↑ Haut de page](#) &nbsp;·&nbsp; [Sommaire](../README.md) &nbsp;·&nbsp; [payment →](payment-service.md)

</div>
<!-- /nav-bas -->
