<!-- nav-haut -->
<div class="nav-md">

| [Accueil](../../README.md) | [Sommaire](../README.md) | [Présentation](../presentation.md) | **Installation** | [Architecture](../architecture/README.md) | [Données](../donnees/README.md) | [API](../api.md) | [Démonstration](../demonstration.md) | [Tests](../tests-et-ci.md) | [Contribuer](../contribuer.md) |
|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|

[CampusConnect](../../README.md) › [Documentation](../README.md) › [Installation](README.md) › Dépannage

<sub>INSTALLATION</sub> &nbsp; [Choisir](README.md) · [Docker Compose](docker-compose.md) · [Développement local](developpement-local.md) · [Un seul service](un-seul-service.md) · [Mobile](application-mobile.md) · [Supervision](supervision.md) · **Dépannage**

</div>
<!-- /nav-haut -->

# Dépannage

| Symptôme | Cause probable | Solution |
|---|---|---|
| `port is already allocated` | un autre programme utilise le port | changer la valeur dans `.env` (voir [configuration](README.md#configuration)) |
| `Temporary failure in name resolution` pendant la construction | le DNS du réseau Docker est bloqué | `BUILD_NETWORK=host` dans `.env` |
| La construction échoue au téléchargement | réseau lent ou coupé | relancer la même commande : ce qui est fait reste en cache |
| `503` sur une route juste après le démarrage | la gateway n'a pas encore découvert le service | attendre 30 secondes ; vérifier http://localhost:8761 |
| `COURSE_NOT_FOUND` à l'inscription d'un cours tout neuf | l'événement n'est pas encore arrivé | réessayer après quelques secondes |
| Une donnée n'apparaît pas dans un autre service | événement non traité | voir les files dans RabbitMQ, dont celles en `.dlq` |
| La machine rame | trop de conteneurs | ne démarrer que les services utiles |

## Enquêter

```bash
docker compose ps -a
docker compose logs --tail=100 <service>
curl -s localhost:8087/actuator/health        # état de la base et de RabbitMQ
```

## Messages en dead-letter

Une file `<service>.events.dlq` non vide contient des messages refusés après plusieurs essais. Les lire dans l'interface RabbitMQ (onglet **Queues** → **Get messages**), corriger la cause dans le journal du service, puis les republier ou les purger.

## Repartir de zéro

```bash
docker compose down -v && docker compose up -d --build     # efface toutes les données
```

<!-- nav-bas -->
<div class="nav-md">

---

[← Supervision](supervision.md) &nbsp;·&nbsp; [↑ Haut de page](#) &nbsp;·&nbsp; [Sommaire](../README.md) &nbsp;·&nbsp; [Vue d’ensemble →](../architecture/README.md)

</div>
<!-- /nav-bas -->
