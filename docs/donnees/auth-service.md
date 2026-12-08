<!-- nav-haut -->
<div class="nav-md">

| [Accueil](../../README.md) | [Sommaire](../README.md) | [Présentation](../presentation.md) | [Installation](../installation/README.md) | [Architecture](../architecture/README.md) | **Données** | [API](../api.md) | [Démonstration](../demonstration.md) | [Tests](../tests-et-ci.md) | [Contribuer](../contribuer.md) |
|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|

[CampusConnect](../../README.md) › [Documentation](../README.md) › [Données](README.md) › auth

<sub>DONNÉES</sub> &nbsp; [Vue d’ensemble](README.md) · **auth** · [student](student-service.md) · [course](course-service.md) · [enrollment](enrollment-service.md) · [payment](payment-service.md) · [notification](notification-service.md) · [grade](grade-service.md) · [attendance](attendance-service.md) · [timetable](timetable-service.md) · [reporting](reporting-service.md)

</div>
<!-- /nav-haut -->

# auth-service : modèle de données

FastAPI · base `auth_db`

Les comptes, leurs rôles et tout ce qui sert à se connecter. Schéma géré par Alembic.

![Modèle de données](../images/donnees-auth.png)

## Règles

- Aucun mot de passe ni jeton en clair : seuls des hachés sont stockés.
- Supprimer un compte supprime ses rôles, jetons et visages ; le journal des connexions est conservé.

## Événements

Publie `user.registered`, `user.email-verified`, `user.updated`. Pas de table de boîte d'envoi ([limite connue](../architecture/decisions-et-limites.md)).

<!-- nav-bas -->
<div class="nav-md">

---

[← Vue d’ensemble](README.md) &nbsp;·&nbsp; [↑ Haut de page](#) &nbsp;·&nbsp; [Sommaire](../README.md) &nbsp;·&nbsp; [student →](student-service.md)

</div>
<!-- /nav-bas -->
