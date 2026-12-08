# grade-service

FastAPI · port 8087 · notes sur 20. Publie `grade.published` ; écoute `enrollment.*` et `course.updated`.

Contrat des événements : [`contracts/events.contract.json`](../contracts/events.contract.json).

```bash
cd grade-service && ../.venv/bin/pytest -q
```
