<!-- nav-haut -->
<div class="nav-md">

| [Accueil](../README.md) | [Sommaire](README.md) | **Présentation** | [Installation](installation/README.md) | [Architecture](architecture/README.md) | [Données](donnees/README.md) | [API](api.md) | [Démonstration](demonstration.md) | [Tests](tests-et-ci.md) | [Contribuer](contribuer.md) |
|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|

[CampusConnect](../README.md) › [Documentation](README.md) › [Présentation](presentation.md) › Candidature

<sub>PRÉSENTATION</sub> &nbsp; [Présentation](presentation.md) · **Candidature**

</div>
<!-- /nav-haut -->

# Candidature et inscription : règles de gestion

Statut : **proposé** à la relecture du groupe (pull request vers `develop`). Les points laissés ouverts ont été tranchés : délai de grâce de 30 jours (section 4), réinscription sans frais d'étude ni justificatif (section 8).

Ce document fixe le parcours d'une personne depuis le site jusqu'à son espace étudiant, puis ce que font l'enseignant et l'administration. Il remplace les règles précédentes là où elles diffèrent (résumé à la fin).

## 1. Le parcours

```mermaid
stateDiagram-v2
  [*] --> Brouillon : dossier déposé
  Brouillon --> Soumis : frais d'étude de dossier payés
  Brouillon --> Annulé : le candidat retire son dossier
  Soumis --> Validé : l'administration valide
  Soumis --> Refusé : l'administration refuse (motif)
  Refusé --> [*] : nouveau dossier possible, frais d'étude à repayer
  Validé --> Inscrit : frais d'inscription payés (accès + matricule)
  Validé --> Annulé
  Inscrit --> Annulé : par l'administration seulement
```

| État | Code | Ce qui se passe |
|---|---|---|
| Brouillon | `DRAFT` | le dossier est enregistré, la facture « frais d'étude de dossier » est à payer |
| Soumis | `SUBMITTED` | le dossier apparaît chez l'administration |
| Validé | `APPROVED` | les factures d'inscription, 1re et 2e tranche sont créées |
| Inscrit | `ENROLLED` | l'espace étudiant est ouvert, le matricule attribué |
| Refusé / Annulé | `REJECTED` / `CANCELLED` | dossier clos |

## 2. Portail

- Le lien sous le formulaire de connexion devient **« Déposer ma candidature »**.
- La première étape reste la création d'un compte (email, mot de passe, vérification de l'email). Un compte n'est pas un étudiant.

## 3. Le dossier

| Champ | Règle |
|---|---|
| Nom | obligatoire |
| Prénom(s) | obligatoire |
| Téléphone | obligatoire |
| N° de CNI | obligatoire, 6 à 20 lettres ou chiffres ; **un seul dossier en cours par CNI et par année** |
| Dernier diplôme | liste fermée : Baccalauréat, GCE A-Level, BTS / HND / DUT, Licence, Master |
| Série du Bac | seulement pour le Baccalauréat : A, B, C, D, E, F, G, TI. **Toutes les séries sont acceptées** dans toutes les filières |
| Justificatif du diplôme | obligatoire : PDF, JPEG ou PNG, 2 Mo au plus |
| Filière souhaitée | seulement les filières actives qui proposent le niveau d'entrée |
| Niveau d'entrée | **déduit du diplôme**, non modifiable (tableau ci-dessous) |

| Diplôme | Niveau d'entrée |
|---|---|
| Baccalauréat, GCE A-Level | L1 |
| BTS, HND, DUT | L3 |
| Licence | M1 |
| Master | M2 |

Pas d'entrée en doctorat. **Admission par équivalence** : en validant le dossier, l'administration peut accorder un autre niveau que celui du diplôme (transfert d'une autre université, L1 déjà validée…).

## 4. Frais

| Frais | Montant par défaut | Quand | Effet |
|---|---|---|---|
| Étude de dossier | 2 000 FCFA | dès le dépôt | transmet le dossier à l'administration ; **non remboursable**, même en cas de refus |
| Inscription | 50 000 FCFA | après validation | **ouvre l'espace étudiant** et attribue le matricule |
| 1re tranche | 100 000 FCFA | après validation, avant son échéance | aucun effet sur l'accès |
| 2e tranche | 100 000 FCFA | après la 1re, avant son échéance | aucun effet sur l'accès |

- L'administration fixe les montants et les **dates d'échéance** des deux tranches. Une nouvelle échéance s'applique aussi aux tranches pas encore payées.
- **Délai de grâce de 30 jours** : une tranche n'est due qu'à son échéance **et** au moins 30 jours après l'inscription confirmée. Un dossier validé mais pas encore inscrit n'est jamais en retard. Exemple : échéance le 15 novembre, inscription le 8 décembre → tranche due le 7 janvier.
- Une tranche non payée après cette date est **en retard** : l'étudiant reçoit une notification (une seule fois par échéance) et l'administration voit un badge « En retard ». **Rien n'est bloqué.**
- Après un refus, la personne peut redéposer un dossier la même année ; elle repaie les frais d'étude.

## 5. Administration

- La liste des dossiers montre les dossiers soumis (payés). Les brouillons n'y apparaissent pas.
- **Ouvrir** affiche le dossier complet dans une fenêtre : identité, CNI, diplôme et série, justificatif (aperçu), filière et niveau demandés, date de dépôt.
- Depuis cette fenêtre : **Valider**, ou **Refuser** avec un motif envoyé au candidat.

## 6. Espace étudiant

Ouvert dès le paiement des frais d'inscription. L'étudiant reçoit automatiquement tout ce que l'administration a préparé pour sa classe (filière + niveau) : matières, crédits et semestres, calendrier des séances, emploi du temps. Il **consulte** seulement : matières, emploi du temps, présences, notes, paiements et échéances.

## 7. Enseignant

- Ses classes viennent de ses séances dans l'emploi du temps.
- **Appel** : présent ou absent, uniquement pour ses propres séances, jamais pour une séance future.
- **Notes** : contrôle continu (CC) et session normale (SN), sur 20. **Note finale = 30 % CC + 70 % SN**, calculée quand les deux existent. Matière validée (crédits acquis) si la note finale est au moins 10. **Pas de rattrapage.**

## 8. Réinscription

Un étudiant qui a déjà un matricule se réinscrit l'année suivante depuis son accueil : son identité et son diplôme sont repris, il n'envoie pas de justificatif, **ne paie pas de frais d'étude de dossier** et choisit son niveau. Son dossier arrive directement à l'administration (`SUBMITTED`).

## 9. Ce qui change dans le code

| Service | Changement |
|---|---|
| frontend | lien du portail, formulaire du dossier, fenêtre du dossier pour l'administration, échéances et retards |
| enrollment-service | nouveaux champs, justificatif, état `DRAFT`, niveau déduit du diplôme, accès ouvert dès les frais d'inscription, événement `enrollment.submitted` |
| payment-service | facture `DOSSIER` (à la création du dossier), échéances, retards, événement `payment.overdue`, frais d'étude jamais remboursés |
| notification-service | messages des nouveaux événements ; « Examen » devient « Session normale » |
| reporting-service | nouvel état et nouveau type de frais dans les statistiques |
| shared/node | taille maximale du corps de requête réglable par service, tâches périodiques |
| contrats, scripts | `events.contract.json`, données de démonstration, parcours de bout en bout |

## 10. Résumé des changements de règles

| Avant | Après |
|---|---|
| « Créer un compte étudiant » | « Déposer ma candidature » |
| nom complet, diplôme en texte libre | nom et prénom séparés, CNI, diplôme dans une liste, justificatif |
| le candidat choisit son niveau | le niveau est déduit du diplôme |
| dossier transmis dès l'envoi | dossier transmis après les frais d'étude (2 000 FCFA) |
| accès après inscription **et** 1re tranche | accès après les frais d'inscription seuls |
| tranches sans date | tranches avec échéance et rappel en cas de retard |

<!-- nav-bas -->
<div class="nav-md">

---

[← Présentation](presentation.md) &nbsp;·&nbsp; [↑ Haut de page](#) &nbsp;·&nbsp; [Sommaire](README.md) &nbsp;·&nbsp; [Choisir →](installation/README.md)

</div>
<!-- /nav-bas -->
