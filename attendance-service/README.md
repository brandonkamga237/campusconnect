<!-- nav-haut -->
<div class="nav-md">

[← Accueil](../README.md) &nbsp;·&nbsp; [Documentation](../docs/README.md) &nbsp;·&nbsp; [Architecture](../docs/architecture/README.md) &nbsp;·&nbsp; [API](../docs/api.md)

</div>
<!-- /nav-haut -->

# attendance-service

FastAPI · port 8088 · appel et assiduité. Publie `attendance.absence-recorded` ; écoute `enrollment.*` et `course.updated`.

Contrat des événements : [`contracts/events.contract.json`](../contracts/events.contract.json).

```bash
cd attendance-service && ../.venv/bin/pytest -q
```
