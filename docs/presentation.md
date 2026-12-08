<!-- nav-haut -->
<div class="nav-md">

| [Accueil](../README.md) | [Sommaire](README.md) | **Présentation** | [Installation](installation/README.md) | [Architecture](architecture/README.md) | [Données](donnees/README.md) | [API](api.md) | [Démonstration](demonstration.md) | [Tests](tests-et-ci.md) | [Contribuer](contribuer.md) |
|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|

[CampusConnect](../README.md) › [Documentation](README.md) › [Présentation](presentation.md) › Présentation

<sub>PRÉSENTATION</sub> &nbsp; **Présentation** · [Candidature](candidature.md)

</div>
<!-- /nav-haut -->

# Présentation

CampusConnect gère la vie d'un campus : les comptes, l'organisation des études, les matières et tout ce qui arrive à un étudiant entre son inscription et ses résultats.

## Un espace pour chacun

![Les espaces visiteur, étudiant, enseignant et administration](./images/espaces.png)

| Espace | Qui | Ce qu'on y trouve |
|---|---|---|
| **Visiteur** | compte créé, pas encore inscrit | son dossier d'inscription étape par étape, les frais, les formations, les notifications |
| **Étudiant** | dossier validé, frais d'inscription réglés | les matières de sa classe, emploi du temps, résultats, présences, frais |
| **Enseignant** | compte créé par l'administration | ses classes, l'appel, les notes et le suivi de chaque étudiant, son emploi du temps |
| **Administration** | compte créé par l'administration | comptes, organisation des études, matières, calendrier, dossiers, paiements et supervision du campus |

Créer un compte ne fait pas un étudiant. Le passage de visiteur à étudiant est automatique : dès que les paiements sont confirmés, un matricule est attribué et l'espace s'ouvre sans se reconnecter. Chaque nouvelle année, l'étudiant se réinscrit depuis son accueil et garde son matricule. Le premier administrateur est créé au démarrage.

### Le site de l'université

La page publique présente l'établissement : formations, raisons de le choisir, vie de campus et admission. La plateforme n'y est qu'un accès, « Mon espace ».

![Le site de l'université](./images/ecrans/vitrine.png)

Le nom, les filières et les crédits des photos se modifient dans [`university.ts`](../frontend/src/university.ts) ; les photos sont dans `frontend/public/campus/`.

### Visiteur

![Espace visiteur](./images/ecrans/espace-visiteur.png)

### Étudiant

![Espace étudiant](./images/ecrans/espace-etudiant.png)

### Enseignant

![Espace enseignant](./images/ecrans/espace-enseignant.png)

### Administration

![Espace administration](./images/ecrans/espace-administration.png)

## Le parcours principal

![Le parcours d'un étudiant](./images/parcours.png)

Le candidat dépose son dossier (identité, CNI, diplôme et justificatif) et paie les frais d'étude (2 000 FCFA) pour le transmettre. Une fois le dossier validé, les frais d'inscription (50 000 FCFA) ouvrent l'accès ; la pension (deux tranches de 100 000 FCFA) se règle ensuite, chacune avant son échéance. Les règles complètes : [Candidature et inscription](candidature.md). L'étudiant ne choisit pas ses matières : il reçoit toutes celles de sa filière et de son niveau.

## Fonctionnalités par domaine

| Domaine | Fonctionnalités | Service |
|---|---|---|
| Comptes | inscription, email de vérification, connexion par mot de passe ou visage, mot de passe oublié, rôles | auth |
| Référentiel | facultés, départements, filières, cycles, niveaux, liste des étudiants | student |
| Matières | filière, niveau, semestre, crédits, enseignant, performance | course |
| Inscriptions | dossier annuel, validation ou refus, annulation | enrollment |
| Paiements | inscription et deux tranches, paiement **simulé** (Mobile Money, carte, espèces au guichet) | payment |
| Notes | contrôle continu (30 %) et session normale (70 %) sur 20, pas de rattrapage | grade |
| Présences | appel sur les séances prévues, assiduité par étudiant | attendance |
| Emploi du temps | créneaux hebdomadaires qui génèrent les séances datées, refus des conflits | timetable |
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

[← Sommaire](README.md) &nbsp;·&nbsp; [↑ Haut de page](#) &nbsp;·&nbsp; [Sommaire](README.md) &nbsp;·&nbsp; [Candidature →](candidature.md)

</div>
<!-- /nav-bas -->
