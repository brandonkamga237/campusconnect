# CampusConnect

Projet de TP en microservices.

## Cloner le projet

```bash
git clone git@github.com:brandonkamga237/campusconnect.git
cd campusconnect
git config core.hooksPath .githooks   # active le hook qui refuse les "Co-authored-by"
```

## Démarrer toute l'application

Prérequis : Docker et Docker Compose (environ 4 Go de mémoire libre).

```bash
docker compose up -d --build        # premier lancement : plusieurs minutes
```

| Adresse | Contenu |
|---|---|
| http://localhost:3000 | **l'application web** |
| http://localhost:15672 | RabbitMQ (`campus` / `campus`) : exchanges, files, messages |
| http://localhost:8025 | Mailpit : tous les emails envoyés |
| http://localhost:8761 | Eureka : les services enregistrés |

Compte administrateur : `admin@campusconnect.dev` / `Admin123!`.

Un port déjà utilisé sur votre machine ? Copiez `.env.example` vers `.env` et changez la valeur.
Si la construction échoue sur la résolution de noms (`Temporary failure in name resolution`), ajoutez `BUILD_NETWORK=host` dans ce fichier.

Remplir l'application avec un parcours complet (enseignant, étudiant, cours, paiement, note…) et vérifier que tout communique :

```bash
./scripts/campus-flow.py
```

Supervision : `docker compose --profile monitoring up -d`, puis Prometheus sur http://localhost:9090 et Grafana sur http://localhost:3001 (`admin` / `admin`).

## Architecture

| Service | Technologie | Port | Rôle | Publie | Écoute |
|---|---|---|---|---|---|
| config-server | Spring Boot | 8888 | configuration centralisée | | |
| discovery-server | Spring Boot (Eureka) | 8761 | annuaire des services | | |
| api-gateway | Spring Cloud Gateway | 8080 | point d'entrée, vérification du JWT | | |
| auth-service | FastAPI | 8081 | comptes, connexion (mot de passe ou visage), rôles | `user.*` | |
| student-service | Spring Boot | 8083 | référentiel académique, liste des étudiants | | `user.*` |
| course-service | Express | 8082 | cours, enseignant, performance | `course.*` | `grade.published` |
| enrollment-service | Express | 8084 | inscriptions et capacité | `enrollment.*` | `course.*`, `payment.succeeded` |
| payment-service | Express | 8085 | frais (paiement simulé) | `payment.succeeded` | `enrollment.created`, `enrollment.cancelled` |
| notification-service | Express | 8086 | notifications et emails | | inscriptions, paiements, notes, absences |
| grade-service | FastAPI | 8087 | notes | `grade.published` | `enrollment.*`, `course.updated` |
| attendance-service | FastAPI | 8088 | appel et assiduité | `attendance.absence-recorded` | `enrollment.*`, `course.updated` |
| timetable-service | FastAPI | 8089 | emploi du temps sans conflit | `timetable.session-scheduled` | `course.*`, `enrollment.*` |
| reporting-service | FastAPI | 8090 | tableau de bord | | tous les événements |

### Communication par événements (RabbitMQ)

Les services métier ne s'appellent jamais directement : ils publient sur l'exchange topic `campusconnect.events` et gardent chacun une copie de ce dont ils ont besoin. Un service arrêté rattrape son retard au redémarrage.

```
enrollment.created ──> payment-service (facture)
        paiement ──> payment.succeeded ──> enrollment-service (confirme)
enrollment.confirmed ──> notes, présences, emploi du temps, notification, rapports
```

- **Boîte d'envoi** (services Express et FastAPI) : l'événement est écrit dans la même transaction que la donnée, puis publié. Une panne de RabbitMQ le retarde sans le perdre.
- **Idempotence** : chaque consommateur ignore un message déjà traité.
- **Dead-letter** : après trois échecs, le message part dans `<service>.events.dlq` (student-service : `student-service.user-events.dlq`).
- **Contrats** : [`contracts/`](contracts/) fixe le contenu de chaque événement ; les tests des producteurs et des consommateurs s'y réfèrent.
- Limite connue : auth-service publie sans boîte d'envoi ; un événement `user.*` émis pendant une panne de RabbitMQ est perdu (journalisé et compté).

Les services Express partagent [`shared/node/`](shared/node/), les services FastAPI [`shared/python/`](shared/python/) : chaque service ne contient que son métier. Les 8 services métier ont chacun leur base dans un même serveur PostgreSQL.

## Tests

```bash
npm ci && npm test                      # services Express (PostgreSQL embarqué, sans Docker)
python3 -m venv .venv && .venv/bin/pip install -r shared/python/requirements-dev.txt
for s in grade attendance timetable reporting; do (cd $s-service && ../.venv/bin/pytest -q); done
(cd student-service && ./mvnw verify)   # Docker requis (PostgreSQL et RabbitMQ réels)
(cd authservice && .venv/bin/pytest -q)
./scripts/e2e.sh                        # toute la pile, de bout en bout
```

La CI (`.github/workflows/ci.yml`) rejoue tout cela sur `main` et `develop`.

## Branches

`main` (versions stables) ← `develop` (intégration) ← `feature/*` (une branche par évolution).

## Développer sans conteneuriser les services

```bash
./scripts/start-local.sh   # Ctrl+C arrête tout ; logs dans .logs/
```

Seules les bases, RabbitMQ et Mailpit tournent dans Docker. Interface : `cd frontend && npm install && npm run dev`.

## Documentation des API et tests Postman

| Service | Swagger |
|---|---|
| auth-service | http://localhost:8081/docs |
| student-service | http://localhost:8083/swagger-ui.html |
| grade, attendance, timetable, reporting | http://localhost:8087/docs, `8088`, `8089`, `8090` |

Dans Swagger, obtenir un jeton avec `POST /api/auth/login` (sur auth-service), puis le coller via le bouton « Authorize ».

Collection Postman : [`CampusConnect.postman_collection.json`](CampusConnect.postman_collection.json), à importer dans Postman (Import > fichier). Elle passe par la gateway (`http://localhost:8080`) et se joue dans l'ordre des dossiers, par exemple avec « Run collection » :

- les jetons et identifiants créés sont enregistrés automatiquement dans les variables de la collection ;
- les jetons envoyés par email (vérification, mot de passe oublié) sont lus automatiquement dans Mailpit ;
- le dossier « 2 · Auth – reconnaissance faciale » demande de choisir une photo pour le champ `image` de chaque requête (le décocher pour une exécution sans photo) ;
- le dernier dossier supprime tout ce que la collection a créé.
