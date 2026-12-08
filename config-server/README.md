<!-- nav-haut -->
<div class="nav-md">

[← Accueil](../README.md) &nbsp;·&nbsp; [Documentation](../docs/README.md) &nbsp;·&nbsp; [Architecture](../docs/architecture/README.md) &nbsp;·&nbsp; [API](../docs/api.md)

</div>
<!-- /nav-haut -->

# config-server

Centralise la configuration de tous les services.

| | |
|---|---|
| Langage | Java 17 / Spring Boot |
| Port | `8888` |
| Santé | `GET http://localhost:8888/actuator/health` |
| Configs servies | `src/main/resources/configurations/<service>.properties` |
| Vérifier | `GET http://localhost:8888/<service>/default` |

## Lancer sans Docker

Prérequis : JDK 17+.

```bash
cd config-server
./mvnw spring-boot:run
```

## Lancer avec Docker

```bash
cd config-server
docker build -t campusconnect/config-server .
docker run --rm -p 8888:8888 campusconnect/config-server
```
