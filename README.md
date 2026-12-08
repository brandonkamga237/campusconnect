<div align="center">

<img src="docs/images/banniere.png" alt="CampusConnect — toute la vie du campus au même endroit" width="100%"/>

<br/><br/>

[![Étoiles](https://img.shields.io/github/stars/brandonkamga237/campusconnect?style=for-the-badge&logo=github&label=%C3%89toiles&color=0f6b57)](https://github.com/brandonkamga237/campusconnect/stargazers)
[![Forks](https://img.shields.io/github/forks/brandonkamga237/campusconnect?style=for-the-badge&logo=github&label=Forks&color=0f6b57)](https://github.com/brandonkamga237/campusconnect/forks)
[![Issues](https://img.shields.io/github/issues/brandonkamga237/campusconnect?style=for-the-badge&label=Issues&color=0f6b57)](https://github.com/brandonkamga237/campusconnect/issues)
[![CI](https://img.shields.io/badge/CI-GitHub_Actions-0f6b57?style=for-the-badge&logo=githubactions&logoColor=white)](https://github.com/brandonkamga237/campusconnect/actions)

<img src="docs/images/icones/star.svg" width="18" alt=""/> **Le projet vous plaît ? Laissez-lui une étoile, cela nous encourage beaucoup.**

[**Documentation**](docs/README.md) &nbsp;·&nbsp; [**Installation**](docs/installation/README.md) &nbsp;·&nbsp; [**Signaler un bug**](https://github.com/brandonkamga237/campusconnect/issues/new) &nbsp;·&nbsp; [**Proposer une idée**](https://github.com/brandonkamga237/campusconnect/issues/new)

</div>

<div align="center">

| [Présentation](docs/presentation.md) | [Installation](docs/installation/README.md) | [Architecture](docs/architecture/README.md) | [Données](docs/donnees/README.md) | [API](docs/api.md) | [Démonstration](docs/demonstration.md) | [Tests](docs/tests-et-ci.md) | [Contribuer](docs/contribuer.md) |
|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|

</div>

---

## Sommaire

- [À propos](#à-propos)
- [Aperçu](#aperçu)
- [Fonctionnalités](#fonctionnalités)
- [Comment ça marche](#comment-ça-marche)
- [Démarrage rapide](#démarrage-rapide)
- [Architecture](#architecture)
- [Technologies](#technologies)
- [Documentation](#documentation)
- [Contribuer](#contribuer)
- [Équipe](#équipe)

## À propos

Sur un campus, les démarches sont souvent éparpillées : un guichet pour s'inscrire, un autre pour payer, des listes affichées pour les horaires, et des résultats que l'on attend longtemps.

**CampusConnect** réunit tout cela dans une seule application :

- **l'étudiant** dépose son dossier, règle son inscription et sa pension, reçoit toutes les matières de sa classe, consulte son emploi du temps, ses notes et ses présences, et il est prévenu de ce qui le concerne ;
- **l'enseignant** retrouve ses classes, fait l'appel sur les séances prévues et publie les notes de contrôle continu et de session normale ;
- **l'administration** valide les dossiers, organise les filières, les matières et le calendrier, suit les paiements et garde une vue d'ensemble.

C'est un projet open source, construit en équipe.

## Aperçu

<img src="docs/images/ecrans/vitrine.png" alt="Le site public de l’université" width="100%"/>

### Un espace pour chacun

Créer un compte ne suffit pas pour entrer sur le campus. Le visiteur dépose sa candidature (identité, CNI, diplôme et justificatif) et paie les frais d'étude de dossier ; l'administration l'étudie et la valide, et l'espace étudiant s'ouvre dès que les frais d'inscription sont réglés. La pension se paie ensuite en deux tranches, chacune avec son échéance. Les enseignants, eux, ne s'inscrivent pas : l'administration crée leur compte.

<img src="docs/images/espaces.png" alt="Les espaces visiteur, étudiant, enseignant et administration" width="100%"/>

| **Visiteur** : son inscription, étape par étape | **Étudiant** : sa journée sur le campus |
|:---:|:---:|
| <img src="docs/images/ecrans/espace-visiteur.png" alt="Espace visiteur" width="100%"/> | <img src="docs/images/ecrans/espace-etudiant.png" alt="Espace étudiant" width="100%"/> |
| **Enseignant** : ses cours et ses classes | **Administration** : tout le campus d'un coup d'œil |
| <img src="docs/images/ecrans/espace-enseignant.png" alt="Espace enseignant" width="100%"/> | <img src="docs/images/ecrans/espace-administration.png" alt="Espace administration" width="100%"/> |

| Ses matières | Suivre sa semaine | Consulter ses résultats |
|:---:|:---:|:---:|
| <img src="docs/images/ecrans/matieres.png" alt="Les matières de la classe" width="100%"/> | <img src="docs/images/ecrans/emploi-du-temps.png" alt="Emploi du temps" width="100%"/> | <img src="docs/images/ecrans/resultats.png" alt="Résultats" width="100%"/> |

## Fonctionnalités

| | Fonctionnalité | Ce qu'elle apporte |
|:---:|---|---|
| <img src="docs/images/icones/shield-check.svg" width="28" alt=""/> | **Compte personnel** | inscription, vérification par email, connexion par mot de passe ou par le visage |
| <img src="docs/images/icones/landmark.svg" width="28" alt=""/> | **Organisation des études** | facultés, départements, filières, cycles et niveaux |
| <img src="docs/images/icones/library.svg" width="28" alt=""/> | **Matières** | par filière et niveau, avec crédits, semestre et enseignant |
| <img src="docs/images/icones/clipboard-check.svg" width="28" alt=""/> | **Inscriptions** | dossier annuel validé par l'administration, confirmé après paiement |
| <img src="docs/images/icones/credit-card.svg" width="28" alt=""/> | **Paiements** | inscription et pension en deux tranches, Mobile Money et carte (paiement simulé) |
| <img src="docs/images/icones/trophy.svg" width="28" alt=""/> | **Notes et présences** | contrôle continu 30 %, session normale 70 %, appel sur les séances du calendrier |
| <img src="docs/images/icones/calendar-days.svg" width="28" alt=""/> | **Emploi du temps** | calendrier de séances datées, sans conflit de salle, de classe ni d'enseignant |
| <img src="docs/images/icones/bell.svg" width="28" alt=""/> | **Notifications** | dans l'application et par email |
| <img src="docs/images/icones/chart-column.svg" width="28" alt=""/> | **Tableau de bord** | les chiffres clés du campus |

## Comment ça marche

<img src="docs/images/parcours.png" alt="Le parcours d'un étudiant, du compte aux résultats" width="100%"/>

## Démarrage rapide

Il vous faut Docker avec Docker Compose et environ 4 Go de mémoire libre.

```bash
git clone https://github.com/brandonkamga237/campusconnect.git
cd campusconnect
docker compose up -d --build
```

Le campus de démonstration (matières, calendrier, personnes, notes) se charge tout seul au premier démarrage. Comptez quelques minutes, puis `docker compose logs seed` doit afficher « Démonstration prête ».

Pour partir d'une base vide : `SEED_DEMO=false docker compose up -d --build`.

| Se connecter en tant que | Email (`@campusconnect.dev`) | Mot de passe |
|---|---|---|
| Administration | `admin` | `Admin123!` |
| Enseignant | `paul.mbarga` | `Demo-Passw0rd!` |
| Étudiant | `awa.ndiaye` | `Demo-Passw0rd!` |
| Dossier validé, doit payer | `junior.tchamba` | `Demo-Passw0rd!` |
| Visiteur qui vient d'arriver | `nadia.essomba` | `Demo-Passw0rd!` |

| Adresse | Contenu | Identifiants |
|---|---|---|
| http://localhost:3000 | l'application | tableau ci-dessus |
| http://localhost:8025 | les emails envoyés | |
| http://localhost:15672 | le bus d'événements | `campus` / `campus` |

Autres méthodes et aide : [installation](docs/installation/README.md) · [dépannage](docs/installation/depannage.md).

## Architecture

L'application est découpée en services indépendants, un par métier. Ils s'informent par événements : si l'un s'arrête, les autres continuent.

<img src="docs/images/architecture.png" alt="Architecture de CampusConnect" width="100%"/>

<details>
<summary><b>Exemple : du dossier à l'inscription</b></summary>
<br/>
<img src="docs/images/inscription.png" alt="Séquence d'une inscription" width="100%"/>
</details>

## Technologies

<div align="center">

<img src="https://skillicons.dev/icons?i=java,spring,python,fastapi,nodejs,express,react,ts,rabbitmq,postgres,docker,prometheus,grafana,githubactions&perline=7" alt="Java, Spring, Python, FastAPI, Node.js, Express, React, TypeScript, RabbitMQ, PostgreSQL, Docker, Prometheus, Grafana, GitHub Actions"/>

</div>

## Documentation

| | Rubrique | Contenu |
|:---:|---|---|
| <img src="docs/images/icones/book-open.svg" width="24" alt=""/> | [Présentation](docs/presentation.md) | rôles, parcours et vocabulaire |
| <img src="docs/images/icones/download.svg" width="24" alt=""/> | [Installation](docs/installation/README.md) | Docker, développement local, mobile, supervision |
| <img src="docs/images/icones/blocks.svg" width="24" alt=""/> | [Architecture](docs/architecture/README.md) | composants, événements, sécurité, limites connues |
| <img src="docs/images/icones/database.svg" width="24" alt=""/> | [Données](docs/donnees/README.md) | le modèle de chaque service |
| <img src="docs/images/icones/plug.svg" width="24" alt=""/> | [API](docs/api.md) | toutes les routes |
| <img src="docs/images/icones/play.svg" width="24" alt=""/> | [Démonstration](docs/demonstration.md) | un scénario pas à pas |
| <img src="docs/images/icones/flask-conical.svg" width="24" alt=""/> | [Tests et CI](docs/tests-et-ci.md) | lancer et comprendre les tests |

La documentation existe aussi sous forme de site, avec recherche et mode sombre :

```bash
cd docs && npm install && npm run dev
```

## Contribuer

Les contributions sont les bienvenues.

1. Forkez le dépôt.
2. Créez votre branche depuis `develop` : `git switch -c feature/mon-idee`.
3. Commitez : `git commit -m "feat(cours): ma nouveauté"`.
4. Poussez la branche et ouvrez une pull request vers `develop`.

Les règles sont détaillées dans le [guide de contribution](docs/contribuer.md).

## Équipe

<div align="center">

| [<img src="https://github.com/brandonkamga237.png" width="80" alt=""/><br/>brandonkamga237](https://github.com/brandonkamga237) | [<img src="https://github.com/juniorpointeu.png" width="80" alt=""/><br/>juniorpointeu](https://github.com/juniorpointeu) | [<img src="https://github.com/confort12.png" width="80" alt=""/><br/>confort12](https://github.com/confort12) | [<img src="https://github.com/laura-dev97.png" width="80" alt=""/><br/>laura-dev97](https://github.com/laura-dev97) | [<img src="https://github.com/florinda-237-bits.png" width="80" alt=""/><br/>florinda-237-bits](https://github.com/florinda-237-bits) |
|:---:|:---:|:---:|:---:|:---:|

</div>
