<!-- nav-haut -->
<div class="nav-md">

| [Accueil](../README.md) | **Sommaire** | [Présentation](presentation.md) | [Installation](installation/README.md) | [Architecture](architecture/README.md) | [Données](donnees/README.md) | [API](api.md) | [Démonstration](demonstration.md) | [Tests](tests-et-ci.md) | [Contribuer](contribuer.md) |
|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|

[CampusConnect](../README.md) › Documentation

</div>
<!-- /nav-haut -->

# Documentation de CampusConnect

Ces pages se lisent ici, sur GitHub, ou sous forme de site : `cd docs && npm install && npm run dev`.

## Sommaire

### Comprendre
- [Présentation](presentation.md) : à quoi sert l'application, qui fait quoi
- [Candidature et inscription](candidature.md) : les règles du parcours, du dépôt du dossier à l'espace étudiant
- [Démonstration guidée](demonstration.md)
- [Guide de l'équipe (PDF)](guide-equipe.pdf) : rôle de chaque service, Spring Cloud, Eureka, RabbitMQ, authentification, tests et questions du jury. Régénéré par `npm run guide`

### Installer
- [Choisir son mode d'installation](installation/README.md)
- [Tout avec Docker Compose](installation/docker-compose.md)
- [Développement local](installation/developpement-local.md)
- [Travailler sur un seul service](installation/un-seul-service.md)
- [Application mobile](installation/application-mobile.md)
- [Supervision (Prometheus, Grafana)](installation/supervision.md)
- [Dépannage](installation/depannage.md)

### Architecture
- [Vue d'ensemble](architecture/README.md)
- [Vue composants](architecture/composants.md)
- [Communication par événements](architecture/evenements.md)
- [Sécurité](architecture/securite.md)
- [Choix techniques et limites connues](architecture/decisions-et-limites.md)

### Données (vue détaillée)
- [Vue d'ensemble des bases](donnees/README.md)
- [auth-service](donnees/auth-service.md) · [student-service](donnees/student-service.md) · [course-service](donnees/course-service.md) · [enrollment-service](donnees/enrollment-service.md) · [payment-service](donnees/payment-service.md)
- [notification-service](donnees/notification-service.md) · [grade-service](donnees/grade-service.md) · [attendance-service](donnees/attendance-service.md) · [timetable-service](donnees/timetable-service.md) · [reporting-service](donnees/reporting-service.md)

### Référence
- [API](api.md)
- [Tests et intégration continue](tests-et-ci.md)
- [Contribuer](contribuer.md)

<!-- nav-bas -->
<div class="nav-md">

---

[↑ Haut de page](#) &nbsp;·&nbsp; [Présentation →](presentation.md)

</div>
<!-- /nav-bas -->
