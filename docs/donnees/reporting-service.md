<!-- nav-haut -->
<div class="nav-md">

| [Accueil](../../README.md) | [Sommaire](../README.md) | [Présentation](../presentation.md) | [Installation](../installation/README.md) | [Architecture](../architecture/README.md) | **Données** | [API](../api.md) | [Démonstration](../demonstration.md) | [Tests](../tests-et-ci.md) | [Contribuer](../contribuer.md) |
|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|

[CampusConnect](../../README.md) › [Documentation](../README.md) › [Données](README.md) › reporting

<sub>DONNÉES</sub> &nbsp; [Vue d’ensemble](README.md) · [auth](auth-service.md) · [student](student-service.md) · [course](course-service.md) · [enrollment](enrollment-service.md) · [payment](payment-service.md) · [notification](notification-service.md) · [grade](grade-service.md) · [attendance](attendance-service.md) · [timetable](timetable-service.md) · **reporting**

</div>
<!-- /nav-haut -->

# reporting-service : modèle de données

FastAPI · base `reporting_db`

Le dernier état connu de chaque objet, et le journal des événements reçus.

![Modèle de données](../images/donnees-reporting.png)

## Principe

Les chiffres sont calculés à partir de `ledger` : un message rejoué ne compte pas deux fois.

## Tables techniques

| Table | Colonnes | Rôle |
|---|---|---|
| `outbox` | `seq`, `type`, `body`, `sent_at` | événements à publier |
| `processed_events` | `event_id` | événements déjà traités |

## Événements

Écoute **tous** les événements (`#`). Ne publie rien.

<!-- nav-bas -->
<div class="nav-md">

---

[← timetable](timetable-service.md) &nbsp;·&nbsp; [↑ Haut de page](#) &nbsp;·&nbsp; [Sommaire](../README.md) &nbsp;·&nbsp; [API →](../api.md)

</div>
<!-- /nav-bas -->
