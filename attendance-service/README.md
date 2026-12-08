# attendance-service

FastAPI · port 8088 · appel et assiduité. Publie `attendance.absence-recorded` ; écoute `enrollment.*` et `course.updated`.

Contrat des événements : [`contracts/events.contract.json`](../contracts/events.contract.json).

```bash
cd attendance-service && ../.venv/bin/pytest -q
```
