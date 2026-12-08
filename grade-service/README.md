<!-- nav-haut -->
<div class="nav-md">

[← Accueil](../README.md) &nbsp;·&nbsp; [Documentation](../docs/README.md) &nbsp;·&nbsp; [Architecture](../docs/architecture/README.md) &nbsp;·&nbsp; [API](../docs/api.md)

</div>
<!-- /nav-haut -->

# grade-service

FastAPI · port 8087 · notes sur 20. Publie `grade.published` ; écoute `enrollment.*` et `course.updated`.

Contrat des événements : [`contracts/events.contract.json`](../contracts/events.contract.json).

```bash
cd grade-service && ../.venv/bin/pytest -q
```
