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

Rien à lancer : au premier démarrage, le service `seed` remplit le campus, puis s'arrête. Tout passe par l'API, en suivant les vraies règles (dossier, justificatif, frais d'étude, validation, paiements) :

| Contenu | Volume |
|---|---|
| Facultés, départements, filières | 2, 4, 5 (Génie logiciel, Réseaux, Maths-info, Gestion, Économie) |
| Classes | 19, de la L1 au M2 |
| Matières | 114, avec crédits et semestre |
| Enseignants | 16 |
| Étudiants inscrits | environ 230, et une trentaine de candidatures à tous les stades |
| Emploi du temps | tout le 1er semestre, sans conflit de salle, de classe ni d'enseignant |
| Notes | contrôle continu partout, session normale dans deux matières par classe |
| Appels | les trois dernières semaines |

Comptez une dizaine de minutes au premier démarrage (`SEED_WORKERS` règle le nombre de requêtes en parallèle, 8 par défaut).

```bash
docker compose logs -f seed     # attendre « Démonstration prête »
```

| Compte (`@campusconnect.dev`) | Rôle dans la démonstration | Mot de passe |
|---|---|---|
| `nadia.essomba` | visiteuse : elle vient de créer son compte | `Demo-Passw0rd!` |
| `junior.tchamba` | dossier validé, doit payer ses frais d'inscription | `Demo-Passw0rd!` |
| `awa.ndiaye` | étudiante en Génie logiciel L3, 2e tranche à payer avant son échéance | `Demo-Passw0rd!` |
| `mireille.abena` | étudiante, 1re tranche à payer | `Demo-Passw0rd!` |
| `franck.mvondo`, `linda.ekani` | dossiers transmis (frais d'étude payés), à étudier | `Demo-Passw0rd!` |
| `paul.mbarga` | enseignant en Génie logiciel L1, L3 et M1 : il change de classe dans la barre latérale | `Demo-Passw0rd!` |
| `admin` | administration | `Admin123!` |

Tous les autres comptes du seed (`prenom.nom@campusconnect.dev`) ont le mot de passe `Demo-Passw0rd!` ; ils sont listés dans l'administration, page Comptes. Le seed couvre les 19 classes : chaque étudiant inscrit voit les matières, le calendrier et les notes de sa classe, quelle que soit la filière. Seul le 1er semestre a emploi du temps, notes et présences.

> Les redémarrages suivants gardent vos données. Pour repartir de zéro avant une présentation : `docker compose down -v` (**efface toutes les données**), puis `docker compose up -d`.

## Montrer, dans l'ordre

Utiliser une fenêtre normale pour l'administration et une fenêtre privée pour les autres comptes, en se déconnectant entre deux.

| # | Qui | Action dans http://localhost:3000 | Ce que cela démontre |
|---|---|---|---|
| 1 | Visiteur | le site de l'université : formations, vie de campus, **Mon espace** | la plateforme n'est qu'un accès, l'université est au premier plan |
| 2 | Nadia | **Déposer ma candidature** : nom, prénom, CNI, Bac et sa série, justificatif (PDF ou photo), filière souhaitée ; puis **Payer les frais d'étude** | un compte n'est pas encore un étudiant ; le niveau d'entrée se déduit du diplôme ; le dossier n'est transmis qu'une fois les frais d'étude payés |
| 3 | Admin | **Dossiers de candidature** : **Ouvrir** celui de Nadia, lire le justificatif, valider | l'administration étudie tout le dossier au même endroit |
| 4 | Nadia | **Payer les frais d'inscription** | l'espace étudiant s'ouvre tout seul, avec son matricule et toutes ses matières ; la pension se paie ensuite |
| 4 bis | Admin | **Paiements**, **Montants et échéances** : dates des deux tranches | une tranche n'est en retard qu'après son échéance et 30 jours après l'inscription ; le retard déclenche un rappel |
| 5 | Paul | **Appel** : décocher un absent, enregistrer | l'appel suit le calendrier |
| 6 | Paul | **Mes classes**, matière « Génie logiciel » : saisir la note de session normale (SN) d'Awa | la note finale se calcule seule |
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
