<div align="center">

# CampusConnect

**La gestion d'un campus en microservices, pilotée par les événements.**

[![Étoiles](https://img.shields.io/github/stars/brandonkamga237/campusconnect?style=for-the-badge&logo=github&label=%C3%89toiles)](https://github.com/brandonkamga237/campusconnect/stargazers)
[![Forks](https://img.shields.io/github/forks/brandonkamga237/campusconnect?style=for-the-badge&logo=github&label=Forks)](https://github.com/brandonkamga237/campusconnect/forks)
[![Issues](https://img.shields.io/github/issues/brandonkamga237/campusconnect?style=for-the-badge&label=Issues)](https://github.com/brandonkamga237/campusconnect/issues)
[![CI](https://img.shields.io/github/actions/workflow/status/brandonkamga237/campusconnect/ci.yml?branch=main&style=for-the-badge&logo=githubactions&logoColor=white&label=CI)](https://github.com/brandonkamga237/campusconnect/actions)

![Java](https://img.shields.io/badge/Java-17-ED8B00?logo=openjdk&logoColor=white)
![Spring Boot](https://img.shields.io/badge/Spring_Boot-4.2-6DB33F?logo=springboot&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-Python_3.12-009688?logo=fastapi&logoColor=white)
![Express](https://img.shields.io/badge/Express_5-Node_22-000000?logo=express&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![RabbitMQ](https://img.shields.io/badge/RabbitMQ-events-FF6600?logo=rabbitmq&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-17-4169E1?logo=postgresql&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)
![Prometheus](https://img.shields.io/badge/Prometheus-metrics-E6522C?logo=prometheus&logoColor=white)
![Grafana](https://img.shields.io/badge/Grafana-dashboards-F46800?logo=grafana&logoColor=white)

⭐ **Le projet vous plaît ? Laissez-lui une étoile, cela nous encourage beaucoup !** ⭐

[Documentation](docs/README.md) · [Installation](docs/installation/README.md) · [Signaler un bug](https://github.com/brandonkamga237/campusconnect/issues/new) · [Proposer une idée](https://github.com/brandonkamga237/campusconnect/issues/new)

</div>

---

## Sommaire

- [À propos](#à-propos)
- [Fonctionnalités](#fonctionnalités)
- [Architecture](#architecture)
- [Démarrage rapide](#démarrage-rapide)
- [Documentation](#documentation)
- [Contribuer](#contribuer)
- [Équipe](#équipe)

## À propos

**CampusConnect** est un projet open source réalisé en équipe. Il réunit au même endroit la vie d'un campus : les comptes, l'organisation des études, les cours, les inscriptions, les paiements et le suivi des étudiants.

L'application est découpée en **10 services métier** et 3 services d'infrastructure. Chaque service a une responsabilité claire et sa propre base de données. Entre eux, ils communiquent par **événements RabbitMQ** : si l'un s'arrête, les autres continuent.

## Fonctionnalités

| | |
|---|---|
| 🔐 **Comptes** | inscription, vérification par email, connexion par mot de passe ou par le visage |
| 🏛️ **Référentiel** | facultés, départements, filières, cycles et niveaux |
| 📚 **Cours** | catalogue, enseignant, capacité, frais, performance |
| 📝 **Inscriptions** | contrôle des places, confirmation automatique après paiement |
| 💳 **Paiements** | factures, Mobile Money et carte (simulés) |
| 🎯 **Notes et présences** | saisie par l'enseignant, taux d'assiduité |
| 🗓️ **Emploi du temps** | séances hebdomadaires sans conflit |
| 🔔 **Notifications** | dans l'application et par email |
| 📊 **Rapports** | chiffres clés et journal des événements |

## Architecture

```mermaid
flowchart LR
  UI["Web React<br/>Mobile Expo"] --> GW["API Gateway"]
  GW --> S["10 services métier<br/>FastAPI · Express · Spring Boot"]
  S <-. événements .-> MQ["RabbitMQ"]
  S --> DB[("PostgreSQL<br/>une base par service")]
  P["Prometheus + Grafana"] -. mesure .-> S
```

| Service | Technologie | Port |
|---|---|---|
| auth | FastAPI | 8081 |
| course | Express | 8082 |
| student | Spring Boot | 8083 |
| enrollment | Express | 8084 |
| payment | Express | 8085 |
| notification | Express | 8086 |
| grade | FastAPI | 8087 |
| attendance | FastAPI | 8088 |
| timetable | FastAPI | 8089 |
| reporting | FastAPI | 8090 |
| api-gateway, discovery-server, config-server | Spring | 8080, 8761, 8888 |

Pour aller plus loin : [vue composants](docs/architecture/composants.md) · [événements](docs/architecture/evenements.md) · [modèles de données](docs/donnees/README.md).

## Démarrage rapide

Il vous faut Docker avec Docker Compose et environ 4 Go de mémoire libre.

```bash
git clone https://github.com/brandonkamga237/campusconnect.git
cd campusconnect
docker compose up -d --build
```

| Adresse | Contenu | Identifiants |
|---|---|---|
| http://localhost:3000 | l'application | `admin@campusconnect.dev` / `Admin123!` |
| http://localhost:15672 | RabbitMQ | `campus` / `campus` |
| http://localhost:8025 | emails envoyés | |

Autres méthodes et aide au démarrage : [installation](docs/installation/README.md) · [dépannage](docs/installation/depannage.md).

## Documentation

| Rubrique | Contenu |
|---|---|
| [Présentation](docs/presentation.md) | rôles, parcours et vocabulaire |
| [Installation](docs/installation/README.md) | Docker, développement local, mobile, supervision |
| [Architecture](docs/architecture/README.md) | composants, événements, sécurité, limites connues |
| [Données](docs/donnees/README.md) | le modèle de chaque service |
| [API](docs/api.md) | toutes les routes |
| [Démonstration](docs/demonstration.md) | un scénario pas à pas |
| [Tests et CI](docs/tests-et-ci.md) | lancer et comprendre les tests |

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

**Fait avec ❤️ en équipe**

</div>
