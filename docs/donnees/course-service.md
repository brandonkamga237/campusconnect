<!-- nav-haut -->
<div class="nav-md">

| [Accueil](../../README.md) | [Sommaire](../README.md) | [Présentation](../presentation.md) | [Installation](../installation/README.md) | [Architecture](../architecture/README.md) | **Données** | [API](../api.md) | [Démonstration](../demonstration.md) | [Tests](../tests-et-ci.md) | [Contribuer](../contribuer.md) |
|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|

[CampusConnect](../../README.md) › [Documentation](../README.md) › [Données](README.md) › course

<sub>DONNÉES</sub> &nbsp; [Vue d’ensemble](README.md) · [auth](auth-service.md) · [student](student-service.md) · **course** · [enrollment](enrollment-service.md) · [payment](payment-service.md) · [notification](notification-service.md) · [grade](grade-service.md) · [attendance](attendance-service.md) · [timetable](timetable-service.md) · [reporting](reporting-service.md)

</div>
<!-- /nav-haut -->

# course-service : modèle de données

Express · base `course_db`

Les matières de chaque classe (une filière et un niveau) et les notes finales reçues, pour calculer la performance.

![Modèle de données](../images/donnees-course.png)

## Règles

- Une matière appartient à une seule classe, pèse de 1 à 30 crédits et se donne au semestre 1 ou 2.
- Seule l'administration crée et modifie les matières, et y affecte un enseignant.

## Tables techniques

| Table | Colonnes | Rôle |
|---|---|---|
| `outbox` | `seq`, `event_id`, `type`, `body`, `sent_at` | événements à publier |
| `processed_events` | `event_id` | événements déjà traités |

## Événements

Publie `course.created`, `course.updated`. Écoute `grade.published`.

<!-- nav-bas -->
<div class="nav-md">

---

[← student](student-service.md) &nbsp;·&nbsp; [↑ Haut de page](#) &nbsp;·&nbsp; [Sommaire](../README.md) &nbsp;·&nbsp; [enrollment →](enrollment-service.md)

</div>
<!-- /nav-bas -->
