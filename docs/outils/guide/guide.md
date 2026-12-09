## Vue d'ensemble

CampusConnect est la plateforme d'une université : un site public (formations, candidature), puis un espace par profil (étudiant, enseignant, administration). Derrière, **13 conteneurs applicatifs** qui communiquent par HTTP (synchrone, à travers une passerelle) et par événements RabbitMQ (asynchrone).

![Architecture générale](images/architecture.png)

### Les idées à retenir en une page

- **Un service = une responsabilité = sa propre base.** Aucun service ne lit la base d'un autre. Les identifiants (`studentId`, `courseId`…) sont les seuls liens entre bases.
- **Deux modes de communication.** Une requête de l'utilisateur passe par la passerelle (HTTP). Ce qui doit être su ailleurs (un paiement reçu, un dossier validé) est publié comme événement sur RabbitMQ ; les services intéressés le consomment et gardent une copie locale de ce qu'il leur faut.
- **Les services Java portent l'infrastructure Spring Cloud** (config, découverte, passerelle) et le référentiel académique. Les autres services sont en Node.js ou Python, volontairement plus légers, et **rejoignent la même infrastructure sans Spring** : ils parlent aux API REST d'Eureka et du Config Server.
- **L'identité est vérifiée deux fois** : à la passerelle, puis dans chaque service (défense en profondeur). Le jeton est un JWT signé avec un secret partagé.
- **Aucun événement n'est perdu en cas de panne** : les services Node/Python écrivent l'événement dans leur base (boîte d'envoi) dans la même transaction que le changement, puis un relais le publie.

### Les technologies et pourquoi

| Domaine | Choix | Raison |
|---|---|---|
| Infrastructure Spring | Spring Boot 4.2.0, Spring Cloud 2026.0.0, Java 17 | standard de l'écosystème pour config, découverte et passerelle |
| Services métier légers | Node.js 22 + Express 5 ; Python 3.12 + FastAPI | une JVM consomme beaucoup plus de mémoire : seulement 4 services Java |
| Authentification | FastAPI (dossier `authservice`) | cryptographie (Argon2id) et reconnaissance faciale (OpenCV) plus simples en Python |
| Données | PostgreSQL 17, un serveur, une base par service | isolation sans multiplier les conteneurs |
| Bus | RabbitMQ 4 | exchange topic, files durables, file d'échec |
| Interface | React 19 + Vite, servie par nginx ; application mobile Expo (React Native) | une interface par profil, mobile limité aux comptes et au référentiel |
| Observabilité | Prometheus, Grafana, Mailpit (emails de test) | métriques, alertes, boîte mail de démonstration |

### Les 13 services et les ports

| Service | Port | Langage | Base | Rôle en une phrase |
|---|---|---|---|---|
| config-server | 8888 | Java | aucune | distribue la configuration |
| discovery-server | 8761 | Java | aucune | annuaire Eureka des services |
| api-gateway | 8080 | Java | aucune | point d'entrée unique, contrôle du jeton, routage |
| auth-service | 8081 | Python | auth_db | comptes, connexion, jetons, visage |
| course-service | 8082 | Node | campus-db | catalogue des matières |
| student-service | 8083 | Java | student_db | structure académique, étudiants, matricules |
| enrollment-service | 8084 | Node | campus-db | candidatures et inscriptions |
| payment-service | 8085 | Node | campus-db | frais, tranches, paiements simulés |
| notification-service | 8086 | Node | campus-db | notifications et emails |
| grade-service | 8087 | Python | campus-db | notes |
| attendance-service | 8088 | Python | campus-db | appel et absences |
| timetable-service | 8089 | Python | campus-db | emploi du temps |
| reporting-service | 8090 | Python | campus-db | tableau de bord de l'administration |

Autour : frontend (3000), RabbitMQ (5672 ; interface 15672), Mailpit (8025), Prometheus (9090), Grafana (3001). `campus-db` est un seul serveur PostgreSQL qui héberge huit bases (script `infra/postgres/init.sql`), une par service Node/Python.

## Rôle et responsabilités de chaque service

Pour chaque service : ce qu'il possède, ce qu'il expose, ce qu'il publie et consomme. Rappel des noms d'événements : `type` = clé de routage RabbitMQ.

![Comment les données se relient](images/identifiants.png)

### config-server (8888, Java)

- **Responsabilité** : servir à chaque service sa configuration. Il n'a pas de base.
- **Comment** : mode `native` par défaut, il lit le dossier `configurations/` embarqué dans son jar (`classpath:/configurations`). Variable `CONFIG_SOURCE` pour changer de mode ; `CONFIG_GIT_URI` pour lire un dépôt Git.
- **Contenu** : `application.yml` (partagé par tous : adresse d'Eureka, `prefer-ip-address`, secret JWT, exposition des endpoints d'actuator) et un fichier par service (`student-service.yml`, `api-gateway.yml`… avec port, base de données, routes de la passerelle).
- **Limite** : la configuration est empaquetée dans le jar. Changer une valeur impose de reconstruire et redémarrer le config-server ; il n'y a pas de rafraîchissement à chaud (pas de Spring Cloud Bus).

### discovery-server (8761, Java)

- **Responsabilité** : annuaire Eureka. Chaque service s'y enregistre avec son nom et son adresse ; la passerelle y cherche où envoyer une requête.
- **Particularité** : il récupère lui-même sa configuration au démarrage (import non optionnel) et ne s'enregistre pas auprès de lui-même (`register-with-eureka: false`, `fetch-registry: false`).
- **Interface** : http://localhost:8761 liste les instances enregistrées.

### api-gateway (8080, Java)

- **Responsabilité** : être le seul point d'entrée du navigateur et du mobile. Il valide le jeton JWT puis transfère la requête.
- **Technologie** : Spring Cloud Gateway Server WebMVC. Les routes sont déclarées dans `api-gateway.yml` (config-server) avec des URI `lb://nom-du-service` : `lb` signifie « résoudre le nom par Eureka et répartir la charge ».
- **Table de routage** : `/api/auth/**` vers auth-service ; `/api/faculties, departments, fields, academic-cycles, study-levels, students/**` vers student-service ; `/api/courses/**` vers course-service ; `/api/enrollments/**` vers enrollment-service ; `/api/payments/**` vers payment-service ; `/api/notifications/**` vers notification-service ; `/api/grades/**` vers grade-service ; `/api/attendance/**` vers attendance-service ; `/api/timetable/**` vers timetable-service ; `/api/reports/**` vers reporting-service.
- **Sécurité** : exige un jeton valide sur tout sauf `/api/auth/**` (connexion, inscription, vérification de l'email, renouvellement). Les droits fins (rôle ADMIN, etc.) restent dans chaque service.

### auth-service (8081, Python / FastAPI)

- **Responsabilité** : identité. Création de compte, vérification de l'email, connexion par mot de passe ou par visage, émission et renouvellement des jetons, réinitialisation du mot de passe, gestion des comptes par l'administration.
- **Base** : `auth_db` (comptes, rôles, jetons de renouvellement, modèles de visage, événements en attente), migrations Alembic.
- **Routes** : `/api/auth/register`, `verify-email`, `verify-email/resend`, `login`, `login/face`, `refresh`, `logout`, `password/forgot`, `password/reset` ; `/api/auth/me` (profil, mot de passe) et `/api/auth/me/face` (visage) ; `/api/auth/users` (liste, création, lecture, modification, réservées à l'ADMIN).
- **Publie** : `user.registered`, `user.email-verified`, `user.updated`.
- **Consomme** : rien.
- **Particularité** : il n'utilise pas le kit commun Python ; il a sa propre intégration Eureka (`eureka.py`), Config Server (`config.py`) et publication (`events.py`), voir les chapitres suivants.

### course-service (8082, Node)

- **Responsabilité** : le catalogue des matières : code, intitulé, classe (filière + niveau), semestre, crédits, enseignant responsable. Une matière appartient à une seule classe.
- **Routes** : `GET /api/courses` et `/:id` (tout compte connecté), `POST` et `PUT` (ADMIN), `GET /api/courses/:id/performance` (ADMIN ou l'enseignant de la matière : nombre de notes, moyenne, réussites).
- **Publie** : `course.created`, `course.updated`.
- **Consomme** : `grade.published`, pour calculer la performance (copie locale `subject_results`, uniquement la note finale quand contrôle continu et examen sont saisis).

### student-service (8083, Java)

- **Responsabilité** : la structure académique et les étudiants. Facultés, départements, filières, cycles (Licence, Master…), niveaux (L1 à M2), puis les étudiants avec leur **matricule** et leur inscription courante.
- **Base** : `student_db`, migrations Flyway (`V1` structure, `V2` référentiel LMD, `V3` étudiants, `V4` inscriptions). `ddl-auto: validate` : Hibernate vérifie le schéma mais ne le modifie jamais.
- **Routes** : `/api/faculties`, `/api/departments`, `/api/fields` (et `/cycles`), `/api/academic-cycles`, `/api/study-levels`, `/api/students`. Lecture pour tout compte connecté, écriture pour l'ADMIN.
- **Consomme** : `user.*` (projection locale des comptes qui ont le rôle STUDENT : un compte qui perd ce rôle disparaît de la table, un événement plus ancien que le dernier appliqué est ignoré) ; `enrollment.confirmed` et `enrollment.cancelled` (inscription courante : classe, année, matricule).
- **Particularité** : seul service Java métier ; couvert par tests unitaires, d'API, de contrat et d'intégration (Testcontainers).

### enrollment-service (8084, Node)

- **Responsabilité** : le parcours de candidature et d'inscription : dépôt du dossier (identité, CNI, dernier diplôme avec justificatif, filière souhaitée), validation ou refus par l'administration, confirmation, annulation, réinscription.
- **Machine à états** : `DRAFT` (brouillon, frais d'étude à payer) puis `SUBMITTED` (dossier transmis) puis `APPROVED` (validé) puis `ENROLLED` (inscrit, matricule attribué), avec les issues `REJECTED` et `CANCELLED`.
- **Routes** : `POST /api/enrollments` (STUDENT, c'est-à-dire tout compte), `GET /mine`, `GET /` (ADMIN), `GET /:id/document`, `POST /:id/approve` et `/reject` (ADMIN), `DELETE /:id`.
- **Publie** : `enrollment.created`, `.submitted`, `.approved`, `.rejected`, `.confirmed`, `.cancelled`.
- **Consomme** : `payment.succeeded` : c'est le paiement des frais d'étude qui soumet le dossier, et le paiement des frais d'inscription qui le confirme.

### payment-service (8085, Node)

- **Responsabilité** : barème des frais, factures, paiements (simulés : aucun fournisseur de paiement n'est branché), échéances.
- **Montants** : frais d'étude de dossier 2 000 ; frais d'inscription 50 000 ; pension en deux tranches de 100 000, avec dates d'échéance et délai de grâce de 30 jours.
- **Routes** : `GET /api/payments/fees`, `PUT /api/payments/fees` (ADMIN), `GET /mine`, `GET /` (ADMIN), `POST /:id/pay`.
- **Publie** : `payment.succeeded`, `payment.overdue`.
- **Consomme** : `enrollment.created` (facture des frais d'étude), `enrollment.approved` (factures d'inscription et de tranches), `enrollment.confirmed`, `enrollment.cancelled`.

### notification-service (8086, Node)

- **Responsabilité** : informer les personnes. Notification dans l'application (cloche, compteur de non lues) et email (via nodemailer vers Mailpit en démonstration).
- **Consomme** : `user.registered`, `enrollment.created/submitted/approved/rejected/confirmed/cancelled`, `payment.succeeded`, `payment.overdue`, `grade.published`, `attendance.absence-recorded`, `course.created/updated`, `timetable.session-cancelled`. Chaque type de message est traduit en un texte pour la bonne personne (étudiant, enseignant de la matière, administration).
- **Publie** : rien.

### grade-service (8087, Python)

- **Responsabilité** : notes par matière : contrôle continu (CC, 30 %) et examen (SN, 70 %), note finale sur 20.
- **Routes** : `PUT /api/grades` (enseignant de la matière ou ADMIN), `GET /mine` (relevé de l'étudiant), `GET /courses/{id}`.
- **Publie** : `grade.published`.
- **Consomme** : `enrollment.*` et `course.*` (qui est dans quelle classe, qui enseigne quoi), pour refuser une note à un non-inscrit ou à un enseignant qui n'est pas celui de la matière.

### attendance-service (8088, Python)

- **Responsabilité** : l'appel. Une séance s'ouvre à l'appel 15 minutes avant son début (fuseau WAT) ; l'enseignant marque présents et absents.
- **Routes** : `GET /api/attendance/sessions`, `GET` et `PUT /sessions/{id}`, `GET /courses/{id}`, `GET /mine`.
- **Publie** : `attendance.absence-recorded`.
- **Consomme** : `timetable.session-scheduled` et `timetable.session-cancelled` (les séances à appeler), plus `enrollment.*` et `course.*`.

### timetable-service (8089, Python)

- **Responsabilité** : emploi du temps. Créneaux hebdomadaires récurrents sur une période, transformés en séances datées.
- **Contrôles de conflit** (HTTP 409) : `ROOM_CONFLICT` (salle déjà prise), `CLASS_CONFLICT` (la classe a déjà cours), `TEACHER_CONFLICT` (l'enseignant a déjà cours).
- **Routes** : `POST /api/timetable`, `GET`, `GET /sessions`, `DELETE /sessions/{id}`, `DELETE /{slot}` ; création et suppression réservées à l'ADMIN.
- **Publie** : `timetable.session-scheduled`, `timetable.session-cancelled`.
- **Consomme** : `enrollment.*` et `course.*`.

### reporting-service (8090, Python)

- **Responsabilité** : le tableau de bord de l'administration (comptes, dossiers, inscriptions, encaissements, notes, absences).
- **Consomme** : **tous les événements** (clé `#`) et les range dans une table `entries` (genre, clé, étiquette). Il ne publie rien.
- **Routes** : `GET /api/reports/summary`, `GET /api/reports/events`.

### Frontend et mobile

- **frontend** (React 19, Vite, nginx, port 3000) : site public de l'université, puis espace visiteur, étudiant, enseignant et administration. Il ne parle qu'à la passerelle. Il gère la session (jeton d'accès et de renouvellement) côté navigateur.
- **mobile** (Expo / React Native) : comptes et référentiel seulement.

![Les espaces de l'application](images/espaces.png)

## Qui dépend de qui

### Dépendances au démarrage

Docker Compose impose l'ordre par `depends_on` avec `condition: service_healthy` :

1. **config-server** d'abord (rien ne peut se configurer sans lui).
2. **discovery-server** ensuite, une fois le config-server prêt.
3. Les bases (`auth-db`, `student-db`, `campus-db`) et **RabbitMQ** : chaque service attend sa base et le bus.
4. Les services métier, quand config-server, discovery-server, leur base et RabbitMQ sont prêts. Mailpit (`service_started`) pour auth-service et notification-service.
5. **api-gateway**, puis le **frontend**.
6. Le service **seed** (voir plus loin), après la passerelle.

### Dépendances à l'exécution

| Si ceci est arrêté | Conséquence |
|---|---|
| config-server | les services déjà démarrés continuent ; un redémarrage échoue pour les services Java non « optional » (discovery-server) ; les services Java métier ont des valeurs de secours dans leur `application.yml` |
| discovery-server | la passerelle garde en cache la liste qu'elle connaît, mais ne voit plus les nouveaux services ; les enregistrements échouent et sont retentés |
| api-gateway | plus aucun accès depuis l'interface ; les services continuent de s'échanger des événements |
| RabbitMQ | les requêtes HTTP fonctionnent encore ; les événements s'accumulent dans les boîtes d'envoi (Node/Python) et partent au retour du bus ; auth-service journalise et compte les échecs |
| auth-service | plus de connexion ni de renouvellement ; les jetons déjà émis restent valides jusqu'à expiration (60 minutes) car chaque service les vérifie lui-même |
| un service métier (par exemple payment-service) | seules ses routes sont indisponibles ; ses événements en attente sont consommés à son retour (la file est durable) |
| une base | le service concerné se déclare non sain (`/actuator/health`) |

Les services ne s'appellent **pas** en HTTP entre eux : ils échangent des événements et gardent des copies locales (par exemple `grade-service` sait qui est inscrit dans quelle classe grâce aux événements `enrollment.*`). C'est ce qui permet à un service de continuer quand un autre est arrêté.

![Composants](images/composants.png)

### Copies locales et cohérence

Chaque consommateur applique une règle simple : **ignorer un événement plus ancien que ce qu'il a déjà** (horodatage `occurredAt`) et **ignorer un événement déjà traité** (table `processed_events` pour Node/Python, comparaison de date dans `EnrollmentEventListener` pour Java). Le résultat est « finalement cohérent » : après un court délai, tous les services voient la même chose.

## Spring Cloud : configuration, découverte, passerelle

### Config Server : comment la configuration circule

1. Au démarrage, un service Java lit son `application.yml` local, qui contient `spring.config.import: optional:configserver:${CONFIG_SERVER_URL:http://localhost:8888}` et `spring.application.name`.
2. Spring appelle le config-server : `GET /{nom-du-service}/default`.
3. Le config-server renvoie une liste de sources : `application.yml` (partagé) et `{nom-du-service}.yml` (spécifique).
4. Ces valeurs sont **fusionnées** avec la configuration locale. L'ordre de priorité, du plus fort au plus faible : variables d'environnement, configuration du config-server, `application.yml` local (valeurs de secours).
5. Le mot-clé `optional:` signifie « si le config-server est absent, continuer avec la configuration locale ». Le discovery-server n'a pas ce `optional:` : il exige le config-server.

![Démarrage et configuration d'un service](images/configuration-demarrage.png)

Ce qui est partagé par tous (`configurations/application.yml`) :

```yaml
eureka:
  client:
    service-url:
      defaultZone: ${EUREKA_URL:http://localhost:8761/eureka}
  instance:
    prefer-ip-address: true
management:
  endpoints:
    web:
      exposure:
        include: health,info
jwt:
  secret: ${JWT_SECRET:dev-secret-change-me-at-least-32-bytes!!}
```

Le secret par défaut n'existe que pour le développement : en Docker Compose, `JWT_SECRET` est fourni par l'environnement et prime sur cette valeur.

### Eureka : comment un service Java s'enregistre

Avec `spring-cloud-starter-netflix-eureka-client` sur le classpath, Spring Boot **enregistre automatiquement** le service au démarrage, sous `spring.application.name`, avec son adresse IP (`prefer-ip-address: true`, parce que dans Docker les noms d'hôte ne sont pas fiables) et son port. Ensuite :

- un **battement** (renouvellement de bail) est envoyé à intervalle régulier (30 secondes par défaut) ;
- si Eureka n'en reçoit plus pendant la durée du bail (90 secondes par défaut), il **retire** l'instance ;
- à l'arrêt propre, le service se **désinscrit**.

Le serveur Eureka lui-même se configure en trois lignes : un port, `register-with-eureka: false` et `fetch-registry: false` (il est l'annuaire, il n'a pas à s'y inscrire).

### La passerelle : comment une requête trouve son service

1. Le navigateur appelle `http://localhost:8080/api/courses`.
2. La passerelle vérifie le jeton (sauf `/api/auth/**`).
3. La route dont le prédicat `Path=/api/courses/**` correspond donne `uri: lb://course-service`.
4. `lb://` déclenche l'équilibreur de charge (Spring Cloud LoadBalancer) : il interroge Eureka pour la liste des instances de `course-service`, en choisit une, et transmet la requête.
5. Le nom est la seule chose connue de la passerelle, jamais une adresse. Un service peut changer d'adresse ou être multiplié sans toucher à la passerelle.

Conséquence pratique : une instance qui vient de s'enregistrer n'est visible de la passerelle qu'après que celle-ci a rafraîchi sa copie du registre. Prévoir environ 30 secondes.

## Les services qui ne sont pas en Java

Une question probable du jury : « comment Eureka et le Config Server fonctionnent-ils avec des services Node et Python ? » Réponse : **Eureka et Config Server sont des API REST**. Spring les utilise via une bibliothèque cliente, mais n'importe quel langage peut faire les mêmes appels HTTP. Les services non Java les font eux-mêmes.

### Enregistrement auprès d'Eureka (Node : le « campus-kit »)

Dans `shared/node/index.js`, un kit commun à tous les services Node implémente le protocole Eureka :

| Moment | Appel HTTP vers Eureka | Détail |
|---|---|---|
| Démarrage | `POST /eureka/apps/NOM` | corps JSON : `instanceId`, `hostName`, `ipAddr`, `app`, `port`, `vipAddress`, `status: UP`, `healthCheckUrl`, `dataCenterInfo` |
| Toutes les 15 s | `PUT /eureka/apps/NOM/instanceId` | battement ; si Eureka répond **404** (il a oublié l'instance), le service se **réenregistre** |
| Arrêt propre | `DELETE /eureka/apps/NOM/instanceId` | désinscription |

![Enregistrement d'un service non Java auprès d'Eureka](images/eureka-enregistrement.png)

### Enregistrement auprès d'Eureka (Python)

- **auth-service** : module `app/eureka.py`, avec la bibliothèque `py_eureka_client`.
- **Services FastAPI** (grade, attendance, timetable, reporting) : kit `shared/python/campus_kit`, même bibliothèque, avec renouvellement toutes les 30 s et expiration au bout de 90 s.

La bibliothèque fait exactement les mêmes appels REST que le kit Node (enregistrement, battement, désinscription).

### Lecture de la configuration (Config Server)

Les services non Java appellent `GET /{nom}/default` sur le config-server et lisent la réponse JSON (`propertySources`). Deux niveaux d'usage :

- **Kits Node et Python** : ne lisent que `server.port`, pour savoir sur quel port écouter. Tout le reste vient des variables d'environnement : `DATABASE_URL`, `RABBITMQ_URL`, `JWT_SECRET`, `EUREKA_URL`.
- **auth-service** : lit toute sa configuration (durée des jetons, `jwt.expiration-minutes`, `jwt.refresh-expiration-days`, paramètres d'email…). Priorité : valeurs par défaut du code, puis config-server, puis variables d'environnement qui ont le dernier mot.

![Config Server et variables d'environnement](images/configuration-demarrage.png)

### Ce que les services non Java partagent avec Java

| Élément | Comment c'est partagé |
|---|---|
| Nom et adresse | enregistrement REST dans Eureka |
| Port | lu dans le config-server |
| Secret JWT | variable d'environnement `JWT_SECRET` (même valeur pour tous) |
| Format des événements | contrat unique `contracts/events.contract.json`, vérifié par des tests |
| Format du jeton | contrat `contracts/access-token.contract.json`, vérifié par des tests croisés Python/Java |

### Le kit commun : ce que font Node et Python en commun

- **Un squelette de service** : serveur HTTP, `/actuator/health`, `/metrics` (Prometheus), journal de requêtes, gestion d'erreurs uniforme (`{ code, message }`).
- **Authentification** : vérifie le JWT (signature HS256, émetteur `campusconnect-auth`, expiration) puis les rôles par route.
- **Base de données** : connexion PostgreSQL, création du schéma au démarrage, tables `outbox` et `processed_events`.
- **Événements** : publication via la boîte d'envoi, consommation avec reprise (voir le chapitre RabbitMQ).

Résultat : les services Node et Python ne contiennent que leurs routes et leurs gestionnaires d'événements.

## RabbitMQ : comment tout le monde communique

### Topologie

![Les événements entre services](images/evenements.png)

| Élément | Valeur |
|---|---|
| Exchange principal | `campusconnect.events`, type **topic**, durable |
| Exchange d'échec | `campusconnect.events.dlx`, type **direct** |
| File d'un service | `<service>.events` (durable), liée à l'exchange par **une clé par type d'événement géré** |
| File d'échec | `<service>.events.dlq`, reliée au DLX |
| Clé de routage | le type de l'événement : `enrollment.approved`, `payment.succeeded`… |
| Enveloppe | `{ id, type, occurredAt, data }` (contrat `events.contract.json`) |

Un service ne déclare que ce qu'il consomme : Node et Python lient la file à toutes les clés présentes dans `handlers` ; student-service lie `user.*` et, pour l'inscription, `enrollment.confirmed` et `enrollment.cancelled` ; reporting-service lie `#` (tout).

### Catalogue des événements

| Événement | Publié par |
|---|---|
| `user.registered`, `user.email-verified`, `user.updated` | auth-service |
| `course.created`, `course.updated` | course-service |
| `enrollment.created`, `.submitted`, `.approved`, `.rejected`, `.confirmed`, `.cancelled` | enrollment-service |
| `payment.succeeded`, `payment.overdue` | payment-service |
| `grade.published` | grade-service |
| `attendance.absence-recorded` | attendance-service |
| `timetable.session-scheduled`, `timetable.session-cancelled` | timetable-service |

### Publier sans jamais perdre : la boîte d'envoi (outbox)

Problème classique : si on écrit en base **puis** on publie, une panne entre les deux perd l'événement ; si on publie puis on écrit, un événement peut annoncer quelque chose qui n'a pas eu lieu. Solution :

1. Dans **la même transaction** que le changement métier, le service insère une ligne dans sa table `outbox`.
2. Un **relais** lit les lignes non publiées, publie sur l'exchange avec **confirmation** (`confirm channel`, message **persistant**), puis marque la ligne comme publiée.
3. Si RabbitMQ est indisponible, les lignes attendent ; le relais **se reconnecte en boucle** et reprend.

![Publication d'un événement](images/publication-evenement.png)

### Consommer sans doublon : l'idempotence

RabbitMQ garantit « au moins une fois », pas « exactement une fois » : un message peut arriver deux fois. Le consommateur note l'`id` de chaque événement traité dans `processed_events`, dans la même transaction que son traitement. Un second passage est ignoré.

![Traitement d'un événement](images/traitement.png)

### Échecs : reprises et file d'échec

| Côté | Mécanisme |
|---|---|
| Node / Python | `prefetch 1` (un message à la fois), **3 tentatives** ; au-delà, `nack` sans remise en file : le message part dans `<service>.events.dlq` |
| Java (Spring AMQP) | reprise locale : 4 tentatives, première attente 1 s, multiplicateur 2 ; `default-requeue-rejected: false` donc, après échec, message en file d'échec |

L'alerte Prometheus `EventsInDeadLetter` prévient quand une file d'échec n'est pas vide.

### Cas particuliers à connaître

- **auth-service publie sans boîte d'envoi** (au mieux) : si RabbitMQ est arrêté pendant une inscription, l'événement `user.*` est journalisé et compté en métrique, mais perdu.
- **Une file n'existe qu'après le premier démarrage de son service** : un événement publié avant n'est pas rattrapé.
- **reporting-service** reçoit tout parce que son rôle est de compter.

### Qui parle à RabbitMQ, avec quoi

| Service | Bibliothèque |
|---|---|
| Java (student-service) | Spring AMQP (`@RabbitListener`) |
| Node | `amqplib` (via le campus-kit) |
| Python FastAPI | `pika` (via `campus_kit`) |
| auth-service | publication Python dédiée (`events.py`) |

Le protocole (AMQP 0-9-1) est le même : c'est lui qui rend possible le mélange des langages. Le format de message est du JSON UTF-8.

## Authentification, autorisation et sécurité

![Connexion et accès](images/connexion.png)

### Stratégie en une phrase

Un **jeton d'accès court** (JWT) pour prouver l'identité à chaque requête, un **jeton de renouvellement long et opaque** pour en obtenir un nouveau sans retaper le mot de passe, et une **vérification à deux niveaux** (passerelle puis service).

### Jeton d'accès (JWT)

| Propriété | Valeur |
|---|---|
| Algorithme | HS256 (HMAC-SHA256, secret partagé) |
| Émetteur (`iss`) | `campusconnect-auth` |
| Durée | 60 minutes |
| Contenu | identifiant de l'utilisateur, email, rôles |
| Vérifié par | la passerelle, **et** chaque service avec le même secret |

Pourquoi HS256 (symétrique) plutôt que RS256 (asymétrique) : plus simple pour un projet de cette taille, un seul secret à distribuer. Limite : tout service qui connaît le secret pourrait **émettre** un jeton ; avec RS256, seul auth-service posséderait la clé privée. C'est un compromis à assumer devant le jury (voir les questions).

### Jeton de renouvellement

- **Opaque** (une chaîne aléatoire, pas un JWT), valable 7 jours.
- **Stocké haché** en base (SHA-256) : une fuite de la base ne donne pas de jeton utilisable.
- **Rotation** : chaque renouvellement donne un nouveau jeton et invalide l'ancien.
- **Détection de réutilisation** : si un ancien jeton déjà échangé est présenté de nouveau, c'est le signe d'un vol : **toutes** les sessions de la personne sont révoquées.

![Renouvellement du jeton](images/jeton-renouvellement.png)

### Mots de passe et protection contre la force brute

- **Argon2id** (gagnant du concours de hachage, résistant aux GPU) pour les mots de passe.
- **Verrouillage** après 5 échecs pendant 15 minutes.
- **Temps constant** : quand l'email n'existe pas, un faux hachage est quand même calculé, pour que la durée de réponse ne révèle pas si le compte existe.
- **Vérification de l'email** par lien, **réinitialisation** par email (réponse identique que le compte existe ou non).

### Connexion par le visage

- Le navigateur envoie une image ; le serveur détecte le visage (modèle **YuNet**) puis calcule un vecteur d'identité (modèle **SFace**, OpenCV).
- Comparaison par **similarité cosinus** avec les modèles enregistrés, seuil **0,363** (seuil de référence du modèle SFace).
- Les vecteurs sont **chiffrés** en base (Fernet) : jamais d'image stockée.
- Gestion : `POST`, `GET` et `DELETE` sur `/api/auth/me/face`.

### Rôles et droits

| Rôle | Peut |
|---|---|
| `STUDENT` | tout compte créé : candidater, consulter ses données. visiteur et étudiant ont le même rôle ; c'est la **présence d'une inscription confirmée** qui ouvre l'espace étudiant |
| `LECTURER` | saisir notes et appel de ses matières, voir ses classes |
| `ADMIN` | référentiel, comptes, dossiers, barème, emploi du temps, rapports |

### Défense en profondeur

1. **Passerelle** : rejette toute requête sans jeton valide (hors `/api/auth/**`).
2. **Chaque service** : revérifie le jeton (signature, émetteur, expiration) et applique ses droits (`auth('ADMIN')`, `@PreAuthorize`…). Pourquoi : un service atteint sans passer par la passerelle (autre conteneur, mauvaise configuration) reste protégé.
3. **Règles métier** : par exemple, un enseignant ne note que sa matière ; un étudiant ne lit que son relevé.

### Contrat du jeton testé des deux côtés

Python (émetteur) et Java (consommateur) doivent s'accorder sur le format du jeton. Le script `scripts/contract-check.sh` fait émettre de vrais jetons par auth-service (tests `-m contract`), puis fait lire ces jetons par la vraie chaîne de sécurité de student-service (tests `*ContractTest`).

## Les règles métier à connaître

![Le parcours d'une personne](images/parcours.png)

### Le modèle universitaire

CampusConnect suit le fonctionnement d'une vraie université : **inscription annuelle**, puis **scolarité en deux tranches**. On n'achète pas de cours à l'unité.

| Étape | Montant | Effet |
|---|---|---|
| Frais d'étude de dossier | 2 000 | le dossier passe de `DRAFT` à `SUBMITTED` |
| Validation par l'administration | | `APPROVED` : les factures d'inscription et de pension sont créées |
| Frais d'inscription | 50 000 | `ENROLLED` : l'espace étudiant s'ouvre, matricule attribué |
| Pension, 1re tranche | 100 000 | échéance avec **30 jours de grâce** après l'inscription |
| Pension, 2e tranche | 100 000 | échéance fixée par l'administration |

![Cycle de vie d'un dossier](images/cycle-inscription.png)

![Cycle d'une facture](images/cycle-facture.png)

### Évaluation

- Note finale sur 20 = **contrôle continu (CC) à 30 %** + **examen (SN) à 70 %**.
- Une matière a des **crédits** ; la validation se fait à partir de 10/20.
- Le relevé suit la classe actuelle : après réinscription, les notes de l'année précédente restent en base mais ne s'affichent plus.

### Emploi du temps et appel

- Un créneau est hebdomadaire sur une période ; il devient des séances datées.
- Refus si la salle, la classe ou l'enseignant sont déjà occupés.
- L'appel s'ouvre 15 minutes avant la séance ; une absence saisie déclenche une notification à l'étudiant.

### Année académique, matricule, réinscription

- L'année académique commence en **août** (donc août 2026 à juillet 2027 : « 2026-2027 »).
- Le **matricule** a la forme `2026-0005` (année puis numéro d'ordre) et est attribué à la confirmation de l'inscription.
- À la **réinscription**, pas de frais d'étude ni de justificatif ; l'étudiant choisit son niveau, l'administration vérifie (pas de passage automatique au niveau supérieur). L'**admission par équivalence** permet à l'administration d'accorder, en validant le dossier, un autre niveau que celui du diplôme (transfert, L1 déjà validée).

### Comptes de démonstration

Le service `seed` (script `scripts/demo-data.py`) remplit une université complète au premier démarrage : 2 facultés, 4 départements, 5 filières (Génie logiciel, Réseaux et télécoms, Mathématiques-Informatique, Gestion, Économie), 19 classes, 115 matières, 16 enseignants, environ 250 étudiants et candidats, emploi du temps du 1er semestre, notes et trois semaines d'appel.

| Compte (`@campusconnect.dev`) | Profil | Mot de passe |
|---|---|---|
| `admin` | administration | `Admin123!` |
| `paul.mbarga` | enseignant, Génie logiciel L1, L3, M1 | `Demo-Passw0rd!` |
| `awa.ndiaye` | étudiante en Génie logiciel L3, 2e tranche à payer | `Demo-Passw0rd!` |
| `mireille.abena` | étudiante, 1re tranche à payer | `Demo-Passw0rd!` |
| `junior.tchamba` | dossier validé, doit payer l'inscription | `Demo-Passw0rd!` |
| `franck.mvondo`, `linda.ekani` | dossier transmis, à étudier | `Demo-Passw0rd!` |
| `nadia.essomba` | visiteuse sans dossier | `Demo-Passw0rd!` |

Tous les autres comptes (`prenom.nom@campusconnect.dev`) ont `Demo-Passw0rd!`. Le seed passe par l'API publique, donc chaque donnée respecte les vraies règles. Il est **rejouable** : si `linda.ekani` (créée en dernier) existe, il ne fait rien. `SEED_DEMO=false` démarre une base vide. Seul le 1er semestre a emploi du temps, notes et appel.

## Les tests : par niveau et par type

### Vue d'ensemble

| Niveau | Question posée | Type | Où |
|---|---|---|---|
| 1. Unitaire | une règle isolée est-elle juste ? | boîte blanche, sans réseau | `authservice/tests/unit`, tests `*ServiceTest` Java |
| 2. API (composant) | une route répond-elle correctement, droits compris ? | fonctionnel, base légère | tests Node (PGlite, un PostgreSQL embarqué sans Docker), FastAPI (SQLite), `authservice/tests/api` |
| 3. Contrat | deux services s'accordent-ils sur un message ? | contrat (consumer/producer) | `contracts/`, `*ContractTest`, `authservice/tests/contract` |
| 4. Intégration | marche-t-il avec de vrais PostgreSQL et RabbitMQ ? | intégration, Testcontainers | `*IT.java`, `authservice/tests/integration` |
| 5. Bout en bout | toute la pile joue-t-elle un parcours complet ? | système, boîte noire | `scripts/e2e.sh` (Newman), `scripts/campus-flow.py` |
| 6. Charge | tient-on 500 étudiants simultanés ? | performance | `scripts/load.sh` (JMeter, hey) |
| 7. Qualité statique | le code est-il propre et typé ? | analyse statique | ruff, `tsc`, `promtool`, `docker compose config` en CI |

### Détail par service

| Cible | Nature | Quantité au dernier passage complet |
|---|---|---|
| auth-service | unitaires (hachage, verrouillage, calcul du visage), API (mot de passe, visage, admin, événements, métriques), contrat (jeton, événement), intégration PostgreSQL | 84 tests |
| Services Node (course, enrollment, payment, notification) | règles, droits et événements sur PGlite (PostgreSQL embarqué) | 24 tests |
| Services FastAPI (grade, attendance, timetable, reporting) | règles, droits et événements | 15 tests |
| Java (config-server, discovery-server, api-gateway, student-service) | démarrage du contexte Spring, services, validation, contrats | 69 tests, plus 19 tests d'intégration |
| Parcours complet | collection Postman exécutée par Newman à travers la passerelle, puis chargement du seed | exécuté en CI |

Ces nombres sont ceux du dernier passage complet ; relancer les commandes avant la présentation pour confirmer.

### Tests de contrat : le cœur de l'interopérabilité

- `contracts/events.contract.json` décrit chaque événement (producteur, champs). Les producteurs et consommateurs le vérifient.
- `contracts/access-token.contract.json` décrit le jeton ; `login-response.contract.json` la réponse de connexion ; `user-event.contract.json` les événements `user.*`.
- **Pourquoi** : deux langages produisent et lisent les mêmes messages ; sans contrat, un champ renommé en Python casserait Java sans qu'aucun test unitaire ne le voie.

### Test de bout en bout

`scripts/e2e.sh` : démarre la pile (`docker compose up --wait`), exécute la collection Postman avec Newman (rapport JUnit), lance `campus-flow.py` (parcours à travers tous les services), charge le seed, puis **éteint et efface** (`down -v`) sauf avec `KEEP_UP=1`.

### Test de charge

JMeter simule `USERS` étudiants (500 par défaut, montée en charge de 30 s) qui s'inscrivent, se connectent et lisent le référentiel ; `hey` mesure le débit brut. `load-tests/check_results.py` fait échouer la mesure si une requête dépasse **1 % d'erreurs** ou un **p95 de 3 000 ms** (valeurs réglables).

### Intégration continue

![Intégration continue](images/ci.png)

Jobs : services Express, services FastAPI (lint ruff + tests), auth-service, Java (matrice sur les 4 services), interface web (typage et build), documentation (build VitePress), monitoring (`docker compose config`, `promtool check config`), et enfin le parcours complet (job `e2e`, qui attend tous les autres). Le rapport e2e est déposé en artefact en cas d'échec.

## Observabilité et exploitation

| Outil | Rôle |
|---|---|
| Actuator (Java) et `/metrics` (Node, Python) | exposent des métriques au format Prometheus |
| Prometheus (9090) | collecte (profil `monitoring`) |
| Alertes (`monitoring/alerts.yml`) | `ServiceDown`, `HighErrorRate`, `SlowRequests`, `LoginFailuresSpike`, `EventsInDeadLetter` |
| Grafana (3001) | tableaux de bord |
| Mailpit (8025) | boîte mail de démonstration |
| Point de santé de chaque service (`/actuator/health`) | utilisé par Docker (`healthcheck`) et par `depends_on` |

### Lancer, arrêter, repartir de zéro

```bash
docker compose up -d --build        # démarre tout, le seed se charge seul
docker compose logs -f seed         # attendre « Démonstration prête »
docker compose ps                   # tout doit être healthy ou running
./scripts/campus-flow.py            # vérifie que les services communiquent
docker compose down -v              # EFFACE toutes les données
SEED_DEMO=false docker compose up -d   # base vide
```

## Choix techniques et limites assumées

### Choix

| Décision | Pourquoi |
|---|---|
| Seulement 4 services Java | mémoire |
| JVM plafonnées à 256 Mo de tas | faire tenir la pile sur un portable |
| Un kit commun par langage | la plomberie n'est écrite qu'une fois |
| Un serveur PostgreSQL, une base par service | isolation sans multiplier les conteneurs |
| Chorégraphie plutôt qu'orchestrateur | aucun service central à maintenir |
| Copies locales plutôt qu'appels HTTP | un service continue si un autre est arrêté |
| Paiement simulé | aucun fournisseur à contracter |

### Limites connues (à dire avant qu'on vous les fasse remarquer)

| Limite | Conséquence |
|---|---|
| auth-service publie sans boîte d'envoi | un événement `user.*` émis pendant une panne de RabbitMQ est perdu (journalisé et compté) |
| Une file n'existe qu'après le premier démarrage de son service | pas de rattrapage des événements antérieurs |
| Configuration empaquetée dans le jar | pas de rafraîchissement à chaud |
| JWT HS256 avec secret partagé | tout service connaissant le secret pourrait émettre un jeton |
| Le compte administrateur initial ne publie pas d'événement | il n'est pas compté dans les rapports |
| Rapports : paiements à rembourser comptés | « Encaissé » les inclut |
| Deux séances créées au même instant | contrôle de conflit non verrouillé |
| Annulation d'inscription | notes et présences déjà saisies restent en base |
| SMS et WhatsApp | non branchés |
| Application mobile | comptes et référentiel seulement |
| Seed : 2e semestre | matières présentes, sans emploi du temps ni notes |
| Impayé après échéance et grâce | restriction d'accès, aucune relance automatique |

## Questions probables du jury

### Architecture

**Pourquoi des microservices pour ce projet ?**  
Chaque domaine (identité, paiement, notes…) évolue et se déploie séparément, et chaque membre de l'équipe peut travailler sans bloquer les autres. Le coût (réseau, cohérence) est le sujet même du projet.

**Pourquoi seulement quatre services en Java ?**  
Une JVM consomme beaucoup plus de mémoire. Les services Spring Cloud sont là parce que leur écosystème est en Java. Les autres sont en Node ou Python pour que la pile entière tienne sur un portable.

**Comment un service non Java rejoint-il l'écosystème Spring Cloud ?**  
Eureka et le Config Server exposent des API REST. Les services Node et Python font les mêmes appels HTTP que le client Java : `POST /eureka/apps/NOM` pour s'enregistrer, `PUT` toutes les 15 à 30 s pour rester vivants, `DELETE` à l'arrêt ; `GET /{nom}/default` sur le config-server pour lire leur configuration.

**Que se passe-t-il si Eureka tombe ?**  
La passerelle conserve sa copie du registre et continue d'acheminer vers les instances connues. Les nouveaux services ne sont plus découverts ; les services non Java retentent leur enregistrement.

**Que se passe-t-il si le Config Server tombe ?**  
Les services déjà lancés continuent. Au redémarrage, les services Java métier utilisent leurs valeurs de secours (`optional:configserver:`). Le discovery-server, lui, exige le config-server.

**Pourquoi `prefer-ip-address` ?**  
Dans Docker, le nom d'hôte d'un conteneur n'est pas résolvable depuis les autres conteneurs de la même façon ; l'adresse IP l'est.

### Communication

**Pourquoi RabbitMQ plutôt qu'appeler les services en HTTP ?**  
Découplage : le producteur ne sait pas qui consomme, et un consommateur arrêté rattrape son retard. Avec du HTTP direct, une panne se propage.

**Comment garantissez-vous qu'un événement n'est pas perdu ?**  
Boîte d'envoi : l'événement est écrit en base dans la même transaction que le changement, puis publié avec confirmation. Messages persistants, files durables.

**Et s'il est reçu deux fois ?**  
Idempotence : l'`id` de l'événement est noté dans `processed_events` ; le second passage est ignoré.

**Et si le traitement échoue ?**  
Trois tentatives (quatre côté Java), puis file d'échec (`.dlq`). Une alerte Prometheus se déclenche.

**Pourquoi un exchange topic ?**  
La clé de routage est le type d'événement ; chaque service ne lie que ce qui l'intéresse, et reporting-service lie `#` pour tout recevoir.

**Qu'est-ce qui n'est pas garanti ?**  
L'ordre global entre événements de types différents, et la perte d'un `user.*` quand RabbitMQ est arrêté (auth-service publie sans boîte d'envoi).

### Sécurité

**Pourquoi vérifier le jeton à la passerelle et dans chaque service ?**  
Défense en profondeur : un service contourné ou mal exposé reste protégé, et les droits fins (rôle, propriétaire de la ressource) ne peuvent de toute façon être décidés que dans le service.

**Pourquoi HS256 ?**  
Simplicité : un secret partagé. Le compromis (tout service qui connaît le secret peut émettre un jeton) est assumé ; la migration vers RS256 est la suite naturelle.

**Comment fonctionne le renouvellement ?**  
Jeton opaque de 7 jours, haché en base, à usage unique (rotation). Un jeton déjà utilisé qui revient révoque toutes les sessions.

**Pourquoi Argon2id ?**  
Résistant aux attaques matérielles (consommation mémoire), recommandé par l'OWASP.

**Comment protégez-vous la reconnaissance faciale ?**  
Aucune image stockée : un vecteur numérique, chiffré en base (Fernet). Comparaison par similarité cosinus (seuil 0,363).

**Que se passe-t-il quand le secret JWT fuite ?**  
Il faut le changer pour tous les services (variable `JWT_SECRET`) et redémarrer ; tous les jetons existants deviennent invalides.

### Données et métier

**Pourquoi une base par service ?**  
Isolation : un service ne peut pas casser les tables d'un autre, et chacun choisit son schéma. Le seul lien est l'identifiant.

**Comment faites-vous une jointure entre services ?**  
On n'en fait pas : chaque service garde les copies locales dont il a besoin, alimentées par événements.

**Un compte est-il un étudiant ?**  
Non. Tout compte a le rôle `STUDENT` et apparaît dans la projection de student-service, mais l'espace étudiant, le matricule et la classe n'existent qu'après les frais d'inscription payés (`enrollment.confirmed`). Avant, la personne est visiteuse.

**Où est calculée la note finale ?**  
Dans grade-service : 30 % de contrôle continu, 70 % d'examen, sur 20.

### Tests et qualité

**Comment prouvez-vous que Java et Python s'entendent sur le jeton ?**  
Un test de contrat : auth-service exporte de vrais jetons, student-service les relit avec sa vraie chaîne de sécurité (`scripts/contract-check.sh`).

**Qu'est-ce qu'un test d'intégration ici ?**  
Un test avec de vrais PostgreSQL et RabbitMQ lancés par Testcontainers (student-service, auth-service pour PostgreSQL).

**Que fait la CI ?**  
Lint, tests de chaque service, build du frontend et de la documentation, validation de la configuration Prometheus et Compose, puis un parcours complet avec Docker Compose.

**Avez-vous testé la charge ?**  
Oui : 500 étudiants simultanés avec JMeter, seuils d'échec à 1 % d'erreurs et p95 de 3 s ; les résultats sont dans `reports/load` à chaque exécution.

## Aide-mémoire

### Adresses

| Adresse | Contenu |
|---|---|
| http://localhost:3000 | application |
| http://localhost:8080 | passerelle (API) |
| http://localhost:8761 | Eureka |
| http://localhost:8888/student-service/default | ce que le config-server renvoie à student-service |
| http://localhost:15672 | RabbitMQ (`campus` / `campus`) |
| http://localhost:8025 | Mailpit |
| http://localhost:9090 | Prometheus (profil `monitoring`) |
| http://localhost:3001 | Grafana (profil `monitoring`) |

### Pour montrer le mécanisme en direct

- **Eureka** : ouvrir http://localhost:8761 : tous les services doivent apparaître, y compris Node et Python. Arrêter un service (`docker compose stop grade-service`) : l'instance disparaît après l'expiration du bail.
- **Config Server** : ouvrir `/student-service/default` : la liste `propertySources` montre l'ordre de priorité.
- **RabbitMQ** : onglet Exchanges (`campusconnect.events`), onglet Queues (une file `.events` et une `.dlq` par service).
- **Événement de bout en bout** : valider un dossier dans l'administration, puis regarder la notification de l'étudiant, l'email dans Mailpit et le compteur du tableau de bord.

### Les fichiers qui expliquent le plus

| Fichier | Ce qu'on y trouve |
|---|---|
| `config-server/src/main/resources/configurations/` | toute la configuration, routes de la passerelle comprises |
| `shared/node/index.js` | Eureka REST, lecture de config, boîte d'envoi, consommation (Node) |
| `shared/python/campus_kit/__init__.py` | idem pour Python |
| `authservice/app/{eureka,config,security,events}.py` | intégration et sécurité d'auth-service |
| `contracts/*.json` | les contrats d'événements et de jetons |
| `docker-compose.yml` | ordre de démarrage, variables d'environnement, seed |
| `.github/workflows/ci.yml` | l'intégration continue |
| `scripts/` | e2e, charge, contrat, démonstration |
