<!-- nav-haut -->
<div class="nav-md">

[← Accueil](../README.md) &nbsp;·&nbsp; [Documentation](../docs/README.md) &nbsp;·&nbsp; [Architecture](../docs/architecture/README.md) &nbsp;·&nbsp; [API](../docs/api.md)

</div>
<!-- /nav-haut -->

# course-service

Express · port 8082 · matières par filière et niveau, crédits, semestre, enseignant, performance. Publie `course.created`, `course.updated` ; écoute `grade.published`.

Contrat des événements : [`contracts/events.contract.json`](../contracts/events.contract.json).

```bash
npm test --workspace course-service   # depuis la racine
```
