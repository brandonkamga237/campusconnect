# course-service

Express · port 8082 · catalogue des cours, enseignant, performance. Publie `course.created`, `course.updated` ; écoute `grade.published`.

Contrat des événements : [`contracts/events.contract.json`](../contracts/events.contract.json).

```bash
npm test --workspace course-service   # depuis la racine
```
