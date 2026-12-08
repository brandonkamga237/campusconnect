<!-- nav-haut -->
<div class="nav-md">

| [Accueil](../../README.md) | [Sommaire](../README.md) | [Présentation](../presentation.md) | [Installation](../installation/README.md) | [Architecture](../architecture/README.md) | **Données** | [API](../api.md) | [Démonstration](../demonstration.md) | [Tests](../tests-et-ci.md) | [Contribuer](../contribuer.md) |
|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|

[CampusConnect](../../README.md) › [Documentation](../README.md) › [Données](README.md) › grade

<sub>DONNÉES</sub> &nbsp; [Vue d’ensemble](README.md) · [auth](auth-service.md) · [student](student-service.md) · [course](course-service.md) · [enrollment](enrollment-service.md) · [payment](payment-service.md) · [notification](notification-service.md) · **grade** · [attendance](attendance-service.md) · [timetable](timetable-service.md) · [reporting](reporting-service.md)

</div>
<!-- /nav-haut -->

# grade-service : modèle de données

FastAPI · base `grade_db`

Les notes de contrôle continu (CC) et de session normale (SN, colonne `exam`), avec une copie des classes et des matières.

![Modèle de données](../images/donnees-grade.png)

## Règles

- Note finale = 30 % contrôle continu + 70 % session normale. Pas de rattrapage. Elle n'existe que lorsque les deux sont saisies.
- Une matière est validée à partir de 10 sur 20 ; les moyennes sont pondérées par les crédits.
- Seuls les inscrits confirmés d'une classe reçoivent des notes.

## Tables techniques

| Table | Colonnes | Rôle |
|---|---|---|
| `outbox` | `seq`, `type`, `body`, `sent_at` | événements à publier |
| `processed_events` | `event_id` | événements déjà traités |

## Événements

Publie `grade.published`. Écoute `enrollment.confirmed`, `enrollment.cancelled`, `course.*`.

<!-- nav-bas -->
<div class="nav-md">

---

[← notification](notification-service.md) &nbsp;·&nbsp; [↑ Haut de page](#) &nbsp;·&nbsp; [Sommaire](../README.md) &nbsp;·&nbsp; [attendance →](attendance-service.md)

</div>
<!-- /nav-bas -->
