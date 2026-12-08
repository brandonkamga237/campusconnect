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

Rien à lancer : au premier démarrage, le service `seed` remplit le campus (facultés et filières, matières, calendrier, enseignants, étudiants, notes et présences), puis s'arrête.

```bash
docker compose logs -f seed     # attendre « Démonstration prête »
```

| Compte (`@campusconnect.dev`) | Rôle dans la démonstration | Mot de passe |
|---|---|---|
| `nadia.essomba` | visiteuse : elle vient de créer son compte | `Demo-Passw0rd!` |
| `junior.tchamba` | dossier validé, doit payer | `Demo-Passw0rd!` |
| `awa.ndiaye` | étudiante en Génie logiciel L3 | `Demo-Passw0rd!` |
| `franck.mvondo`, `linda.ekani` | dossiers à valider | `Demo-Passw0rd!` |
| `paul.mbarga` | enseignant, a cours chaque jour de semaine | `Demo-Passw0rd!` |
| `admin` | administration | `Admin123!` |

> Les redémarrages suivants gardent vos données. Pour repartir de zéro avant une présentation : `docker compose down -v` (**efface toutes les données**), puis `docker compose up -d`.

## Montrer, dans l'ordre

Utiliser une fenêtre normale pour l'administration et une fenêtre privée pour les autres comptes, en se déconnectant entre deux.

| # | Qui | Action dans http://localhost:3000 | Ce que cela démontre |
|---|---|---|---|
| 1 | Visiteur | le site de l'université : formations, vie de campus, **Mon espace** | la plateforme n'est qu'un accès, l'université est au premier plan |
| 2 | Nadia | **M'inscrire à l'université** : filière et niveau | un compte n'est pas encore un étudiant ; la filière n'est demandée qu'à ce moment |
| 3 | Admin | **Dossiers d'inscription** : valider celui de Nadia | l'administration décide |
| 4 | Nadia | **Régler mes frais** : inscription puis 1re tranche | l'espace étudiant s'ouvre tout seul, avec son matricule et toutes ses matières |
| 5 | Paul | **Appel** : décocher un absent, enregistrer | l'appel suit le calendrier |
| 6 | Paul | **Mes classes**, matière « Génie logiciel » : saisir la note d'examen d'Awa | la note finale se calcule seule |
| 7 | Awa | **Mes résultats**, **Notifications** | l'information arrive d'elle-même |
| 8 | Admin | **Emploi du temps** : planifier un cours | un créneau crée toutes les séances |
| 9 | Admin | **Vue d'ensemble** puis **Rapports** | supervision de tout le campus |

L'appel n'est possible que les jours où une séance est prévue : le script en place du lundi au vendredi pour Paul.

Pour vérifier les échanges entre services sans l'interface, `./scripts/campus-flow.py` joue tout le parcours. Il ajoute des comptes de test : à éviter juste avant de présenter.

## Montrer la résilience (le point fort)

```bash
docker compose stop notification-service
```

Faire une action (validation d'un dossier, note…). Tout continue de fonctionner. Dans http://localhost:15672 (`campus` / `campus`), onglet **Queues**, la file `notification-service.events` se remplit.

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
