# Présentation

CampusConnect gère la vie d'un campus : les comptes, l'organisation des études, les cours et tout ce qui arrive à un étudiant entre son inscription et ses résultats.

## Les trois rôles

| Rôle | Peut faire |
|---|---|
| **Étudiant** (`STUDENT`) | créer son compte, s'inscrire à un cours, payer, consulter notes, présences, emploi du temps et notifications |
| **Enseignant** (`LECTURER`) | voir ses cours, saisir les notes, faire l'appel, suivre la performance de ses cours |
| **Administrateur** (`ADMIN`) | gérer comptes, référentiel, cours et emploi du temps, suivre inscriptions, paiements et rapports |

Un étudiant s'inscrit lui-même. Les comptes enseignants et administrateurs sont créés par un administrateur. Le premier administrateur est créé au démarrage.

## Le parcours principal

```mermaid
flowchart LR
  A["L'admin crée un cours"] --> B["L'étudiant s'inscrit"]
  B --> C["Une facture apparaît"]
  C --> D["L'étudiant paie"]
  D --> E["Inscription confirmée"]
  E --> F["L'enseignant note<br/>et fait l'appel"]
  F --> G["L'étudiant est notifié"]
  G --> H["Les rapports se mettent à jour"]
```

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
