# Documentation de CampusConnect

## Par où commencer

| Vous êtes… | Lisez dans l'ordre |
|---|---|
| nouveau sur le projet | [présentation](presentation.md) → [installation](installation/README.md) → [vue d'ensemble](architecture/README.md) |
| développeur | [composants](architecture/composants.md) → [événements](architecture/evenements.md) → [données](donnees/README.md) → [contribuer](contribuer.md) |
| évaluateur | [vue d'ensemble](architecture/README.md) → [événements](architecture/evenements.md) → [démonstration](demonstration.md) → [choix et limites](architecture/decisions-et-limites.md) |

## Sommaire

### Comprendre
- [Présentation](presentation.md) : à quoi sert l'application, qui fait quoi
- [Démonstration guidée](demonstration.md)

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
