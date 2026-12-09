<!-- nav-haut -->
<div class="nav-md">

| [Accueil](../../README.md) | [Sommaire](../README.md) | [Présentation](../presentation.md) | [Installation](../installation/README.md) | **Architecture** | [Données](../donnees/README.md) | [API](../api.md) | [Démonstration](../demonstration.md) | [Tests](../tests-et-ci.md) | [Contribuer](../contribuer.md) |
|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|

[CampusConnect](../../README.md) › [Documentation](../README.md) › [Architecture](README.md) › Choix et limites

<sub>ARCHITECTURE</sub> &nbsp; [Vue d’ensemble](README.md) · [Composants](composants.md) · [Événements](evenements.md) · [Sécurité](securite.md) · **Choix et limites**

</div>
<!-- /nav-haut -->

# Choix techniques et limites connues

## Choix

| Décision | Pourquoi |
|---|---|
| Seulement 4 services Java | une JVM consomme beaucoup plus de mémoire qu'un service Node ou Python |
| JVM plafonnées à 256 Mo de tas | faire tenir la pile sur un portable |
| Un kit commun par langage | huit services identiques dans leur plomberie, une seule à maintenir |
| Un serveur PostgreSQL, une base par service | isolation des données sans huit conteneurs |
| Chorégraphie plutôt qu'orchestrateur | simple, et aucun service central |
| Copies locales plutôt qu'appels HTTP | un service continue si un autre est arrêté |
| Paiement simulé | aucun fournisseur de paiement à contracter |
| Tests sur PostgreSQL embarqué (Node) ou SQLite (Python) | rapides et sans Docker |

## Limites connues

| Limite | Conséquence |
|---|---|
| auth-service publie sans boîte d'envoi | un événement `user.*` émis pendant une panne de RabbitMQ est perdu (journalisé et compté) |
| Une file n'existe qu'après le premier démarrage de son service | les événements antérieurs à l'ajout d'un service ne lui parviennent pas |
| Le compte administrateur initial ne publie pas d'événement | il n'est pas compté dans les rapports |
| Les rapports comptent les paiements à rembourser | « Encaissé » les inclut encore |
| Deux séances créées au même instant | le contrôle de conflit de l'emploi du temps n'est pas verrouillé |
| Une inscription annulée ne supprime pas notes et présences déjà saisies | elles restent en base |
| SMS et WhatsApp | non branchés : notifications dans l'application et email |
| Application mobile | comptes et référentiel seulement |
| Données de démonstration du 2e semestre | le seed charge emploi du temps, notes et présences du 1er semestre seulement ; les matières du 2e semestre existent mais sans créneau ni note |
| Le seed ne tourne qu'une fois | un redémarrage garde les données ; `docker compose down -v` pour repartir de zéro |
| Visiteur et étudiant ont le même rôle `STUDENT` | notes, présences et calendrier ne renvoient rien à un visiteur, mais la liste des matières reste lisible par tout compte connecté |
| Une matière appartient à une seule classe | un cours commun à deux filières se saisit deux fois |
| Pas de passage automatique au niveau supérieur | à la réinscription, l'étudiant choisit son niveau et l'administration vérifie |
| Les rapports comptent les inscriptions, pas les personnes | un étudiant réinscrit est compté une fois par année |
| Un impayé après échéance et délai de grâce de 30 jours | seul l'accès est restreint ; aucune relance automatique n'est envoyée |
| Le relevé suit la classe actuelle | après réinscription, les notes de l'année précédente restent en base mais ne s'affichent plus |

<!-- nav-bas -->
<div class="nav-md">

---

[← Sécurité](securite.md) &nbsp;·&nbsp; [↑ Haut de page](#) &nbsp;·&nbsp; [Sommaire](../README.md) &nbsp;·&nbsp; [Vue d’ensemble →](../donnees/README.md)

</div>
<!-- /nav-bas -->
