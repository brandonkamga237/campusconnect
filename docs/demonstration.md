<!-- nav-haut -->
<div class="nav-md">

| [Accueil](../README.md) | [Sommaire](README.md) | [Présentation](presentation.md) | [Installation](installation/README.md) | [Architecture](architecture/README.md) | [Données](donnees/README.md) | [API](api.md) | **Démonstration** | [Tests](tests-et-ci.md) | [Contribuer](contribuer.md) |
|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|

[CampusConnect](../README.md) › [Documentation](README.md) › Démonstration

</div>
<!-- /nav-haut -->

# Démonstration guidée

Durée : environ 10 minutes. La pile doit être démarrée ([Docker Compose](installation/docker-compose.md)).

## Préparer

Une fois tous les services prêts (`docker compose ps`) :

```bash
python3 scripts/demo-data.py
```

Le campus se remplit : 5 cours, leurs séances, 3 enseignants, 10 étudiants, des notes et des présences.

| Compte (`@campusconnect.dev`) | Rôle dans la démonstration | Mot de passe |
|---|---|---|
| `junior.tchamba` | candidat qui a choisi un cours et doit payer | `Demo-Passw0rd!` |
| `awa.ndiaye` | étudiante inscrite | `Demo-Passw0rd!` |
| `paul.mbarga` | enseignant | `Demo-Passw0rd!` |
| `nadia.essomba` | candidate de secours, partie de zéro | `Demo-Passw0rd!` |
| `admin` | administration | `Admin123!` |

> Le script ne se lance qu'une fois. Pour repartir de zéro avant une présentation : `docker compose down -v` (**efface toutes les données**), `docker compose up -d`, puis le script.

## Montrer, dans l'ordre

Utiliser une fenêtre normale pour l'administration et une fenêtre privée pour les autres comptes, en se déconnectant entre deux.

| # | Qui | Action dans http://localhost:3000 | Ce que cela démontre |
|---|---|---|---|
| 1 | Visiteur | la page d'accueil | le produit en une minute |
| 2 | Junior | **Mon inscription** : l'emploi du temps n'est pas encore là | accès limité du candidat |
| 3 | Junior | **Régler mes frais**, payer, attendre quelques secondes | l'espace étudiant s'ouvre tout seul |
| 4 | Awa | **Emploi du temps**, **Mes résultats** | la vie d'un étudiant |
| 5 | Paul | **Notes et présences** : noter Awa, faire l'appel | chacun n'agit que sur ses cours |
| 6 | Awa | **Notifications** | l'information arrive d'elle-même |
| 7 | Admin | **Ajouter un enseignant** | le personnel ne s'inscrit pas |
| 8 | Admin | **Vue d'ensemble** puis **Rapports** | supervision de tout le campus |

Pour vérifier les échanges entre services sans l'interface, `./scripts/campus-flow.py` joue tout le parcours. Il ajoute des comptes de test : à éviter juste avant de présenter.

## Montrer la résilience (le point fort)

```bash
docker compose stop notification-service
```

Faire une action (inscription, note…). Tout continue de fonctionner. Dans http://localhost:15672 (`campus` / `campus`), onglet **Queues**, la file `notification-service.events` se remplit.

```bash
docker compose start notification-service
```

La file se vide et les notifications en retard apparaissent.

<!-- nav-bas -->
<div class="nav-md">

---

[← API](api.md) &nbsp;·&nbsp; [↑ Haut de page](#) &nbsp;·&nbsp; [Sommaire](README.md) &nbsp;·&nbsp; [Tests et CI →](tests-et-ci.md)

</div>
<!-- /nav-bas -->
