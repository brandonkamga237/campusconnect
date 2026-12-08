<!-- nav-haut -->
<div class="nav-md">

| [Accueil](../README.md) | [Sommaire](README.md) | **Présentation** | [Installation](installation/README.md) | [Architecture](architecture/README.md) | [Données](donnees/README.md) | [API](api.md) | [Démonstration](demonstration.md) | [Tests](tests-et-ci.md) | [Contribuer](contribuer.md) |
|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|

[CampusConnect](../README.md) › [Documentation](README.md) › Présentation

</div>
<!-- /nav-haut -->

# Présentation

CampusConnect gère la vie d'un campus : les comptes, l'organisation des études, les cours et tout ce qui arrive à un étudiant entre son inscription et ses résultats.

## Un espace pour chacun

![Les espaces candidat, étudiant, enseignant et administration](./images/espaces.png)

| Espace | Qui | Ce qu'on y trouve |
|---|---|---|
| **Candidat** | compte créé, aucune inscription confirmée | les étapes de son inscription, le catalogue, les frais, les formations, les notifications |
| **Étudiant** | au moins une inscription confirmée | emploi du temps, résultats, présences, en plus du catalogue et des frais |
| **Enseignant** | compte créé par l'administration | ses cours, l'appel et les notes, son emploi du temps |
| **Administration** | compte créé par l'administration | comptes, organisation des études, cours, horaires, inscriptions et supervision du campus |

Le passage de candidat à étudiant est automatique : dès que le paiement est confirmé, l'espace s'ouvre sans se reconnecter. Le premier administrateur est créé au démarrage.

### La page d'accueil

![La page d'accueil](./images/ecrans/vitrine.png)

### Candidat

![Espace candidat](./images/ecrans/espace-candidat.png)

### Étudiant

![Espace étudiant](./images/ecrans/espace-etudiant.png)

### Enseignant

![Espace enseignant](./images/ecrans/espace-enseignant.png)

### Administration

![Espace administration](./images/ecrans/espace-administration.png)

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
