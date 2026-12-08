<!-- nav-haut -->
<div class="nav-md">

| [Accueil](../../README.md) | [Sommaire](../README.md) | [Présentation](../presentation.md) | [Installation](../installation/README.md) | [Architecture](../architecture/README.md) | **Données** | [API](../api.md) | [Démonstration](../demonstration.md) | [Tests](../tests-et-ci.md) | [Contribuer](../contribuer.md) |
|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|

[CampusConnect](../../README.md) › [Documentation](../README.md) › [Données](README.md) › student

<sub>DONNÉES</sub> &nbsp; [Vue d’ensemble](README.md) · [auth](auth-service.md) · **student** · [course](course-service.md) · [enrollment](enrollment-service.md) · [payment](payment-service.md) · [notification](notification-service.md) · [grade](grade-service.md) · [attendance](attendance-service.md) · [timetable](timetable-service.md) · [reporting](reporting-service.md)

</div>
<!-- /nav-haut -->

# student-service : modèle de données

Spring Boot · base `student_db`

Le référentiel académique, et la liste des étudiants construite à partir des événements. Schéma géré par Flyway.

Un compte seul n'est pas un étudiant : la liste ne montre que les personnes dont l'inscription est confirmée.

![Modèle de données](../images/donnees-student.png)

## Règles

- Données de départ : cycles Licence, Master, Doctorat et leurs niveaux.
- `students` n'a pas de clé étrangère vers auth-service : `user_id` est l'identifiant du compte.
- Un compte qui perd le rôle `STUDENT` est retiré de la table.
- `enrolments` retient la dernière inscription confirmée de chaque personne (matricule, classe, année) ; `active` passe à faux si elle est annulée.
- Un événement plus ancien que `last_event_at` est ignoré.

## Événements

Écoute `user.*`, `enrollment.confirmed` et `enrollment.cancelled`. Ne publie rien.

<!-- nav-bas -->
<div class="nav-md">

---

[← auth](auth-service.md) &nbsp;·&nbsp; [↑ Haut de page](#) &nbsp;·&nbsp; [Sommaire](../README.md) &nbsp;·&nbsp; [course →](course-service.md)

</div>
<!-- /nav-bas -->
