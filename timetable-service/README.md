<!-- nav-haut -->
<div class="nav-md">

[← Accueil](../README.md) &nbsp;·&nbsp; [Documentation](../docs/README.md) &nbsp;·&nbsp; [Architecture](../docs/architecture/README.md) &nbsp;·&nbsp; [API](../docs/api.md)

</div>
<!-- /nav-haut -->

# timetable-service

FastAPI · port 8089 · emploi du temps sans conflit de salle, d'enseignant ou de cours. Publie `timetable.session-scheduled` ; écoute `course.*` et `enrollment.*`.

Contrat des événements : [`contracts/events.contract.json`](../contracts/events.contract.json).

```bash
cd timetable-service && ../.venv/bin/pytest -q
```
