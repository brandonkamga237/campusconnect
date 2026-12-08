<!-- nav-haut -->
<div class="nav-md">

| [Accueil](../README.md) | [Sommaire](README.md) | **Présentation** | [Installation](installation/README.md) | [Architecture](architecture/README.md) | [Données](donnees/README.md) | [API](api.md) | [Démonstration](demonstration.md) | [Tests](tests-et-ci.md) | [Contribuer](contribuer.md) |
|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|

[CampusConnect](../README.md) › [Documentation](README.md) › Présentation

</div>
<!-- /nav-haut -->

# Présentation

CampusConnect gère la vie d'un campus : les comptes, l'organisation des études, les cours et tout ce qui arrive à un étudiant entre son inscription et ses résultats.

## En images

| Connexion | Cours | Inscriptions | Rapports |
|:---:|:---:|:---:|:---:|
| ![Connexion](./images/ecrans/ecran-connexion.png) | ![Cours](./images/ecrans/ecran-cours.png) | ![Inscriptions](./images/ecrans/ecran-inscriptions.png) | ![Rapports](./images/ecrans/ecran-rapports.png) |

## Les trois rôles

| Rôle | Peut faire |
|---|---|
| **Étudiant** (`STUDENT`) | créer son compte, s'inscrire à un cours, payer, consulter notes, présences, emploi du temps et notifications |
| **Enseignant** (`LECTURER`) | voir ses cours, saisir les notes, faire l'appel, suivre la performance de ses cours |
| **Administrateur** (`ADMIN`) | gérer comptes, référentiel, cours et emploi du temps, suivre inscriptions, paiements et rapports |

Un étudiant s'inscrit lui-même. Les comptes enseignants et administrateurs sont créés par un administrateur. Le premier administrateur est créé au démarrage.

## Le parcours principal

![Le parcours d'un cours](./images/parcours.png)

Un cours gratuit saute le paiement : l'inscription est confirmée immédiatement.

## Fonctionnalités par domaine

| Domaine | Fonctionnalités | Service |
|---|---|---|
| Comptes | inscription, email de vérification, connexion par mot de passe ou visage, mot de passe oublié, rôles | auth |
| Référentiel | facultés, départements, filières, cycles, niveaux, liste des étudiants | student |
| Cours | catalogue, enseignant, capacité, frais, performance | course |
| Inscriptions | contrôle des places, annulation | enrollment |
| Paiements | factures, paiement **simulé** (Mobile Money, carte) | payment |
| Notes | note sur 20 par cours | grade |
| Présences | appel par date, taux d'assiduité | attendance |
| Emploi du temps | séances hebdomadaires, refus des conflits | timetable |
| Notifications | dans l'application et par email | notification |
| Rapports | chiffres clés et journal des événements | reporting |

## Vocabulaire

| Terme | Sens |
|---|---|
| Événement | message publié par un service quand quelque chose s'est produit (`payment.succeeded`) |
| Producteur / consommateur | le service qui publie / ceux qui écoutent |
| Gateway | point d'entrée unique de toutes les requêtes |
| Copie locale | données d'un autre service, recopiées à partir de ses événements |

<!-- nav-bas -->
<div class="nav-md">

---

[← Sommaire](README.md) &nbsp;·&nbsp; [↑ Haut de page](#) &nbsp;·&nbsp; [Sommaire](README.md) &nbsp;·&nbsp; [Choisir →](installation/README.md)

</div>
<!-- /nav-bas -->
