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

```bash
./scripts/campus-flow.py
```

Ce script joue tout le parcours et vérifie chaque synchronisation. S'il termine par « Parcours réussi », la démonstration peut commencer. Il laisse en base un enseignant, un étudiant et un cours (mot de passe `Demo-Passw0rd!`, emails `prof…@` et `etudiant…@campusconnect.dev`).

## Montrer, dans l'ordre

Ouvrir deux fenêtres : une pour l'administrateur, une en navigation privée pour l'étudiant.

| # | Qui | Action dans http://localhost:3000 | Ce que cela démontre |
|---|---|---|---|
| 1 | Admin | **Comptes** : créer un enseignant | rôles |
| 2 | Admin | **Cours** : créer un cours payant avec cet enseignant | `course.created` |
| 3 | Étudiant | créer un compte, ouvrir le lien reçu dans http://localhost:8025 | email et `user.*` |
| 4 | Étudiant | **Cours** : s'inscrire | contrôle de capacité |
| 5 | Étudiant | **Mes inscriptions** : payer | saga : paiement puis confirmation automatique |
| 6 | Enseignant | **Notes et présences** : noter, faire l'appel | droits par cours |
| 7 | Étudiant | **Notifications** et **Mes résultats** | notifications issues des événements |
| 8 | Admin | **Rapports** | journal des événements en direct |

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
