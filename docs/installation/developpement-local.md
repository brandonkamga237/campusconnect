# Développement local

Seules l'infrastructure (bases, RabbitMQ, Mailpit) tourne dans Docker. Les services s'exécutent sur la machine, ce qui évite de reconstruire une image à chaque modification.

## Prérequis

Docker, JDK 17 ou plus, Python 3.12 ou plus, Node 22 ou plus.

## Démarrer

```bash
./scripts/start-local.sh          # Ctrl+C arrête tout
```

Le script démarre les services dans l'ordre et attend chacun avant le suivant. Les journaux sont dans `.logs/<service>.log`.

Dans un second terminal, pour l'interface :

```bash
cd frontend && npm install && npm run dev      # http://localhost:3000
```

## Modes à ne pas mélanger

Le script et `docker compose up` utilisent les mêmes ports. Arrêter l'un avant de lancer l'autre (`docker compose down`).
