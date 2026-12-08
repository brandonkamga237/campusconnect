# timetable-service

FastAPI · port 8089 · emploi du temps sans conflit de salle, d'enseignant ou de cours. Publie `timetable.session-scheduled` ; écoute `course.*` et `enrollment.*`.

Contrat des événements : [`contracts/events.contract.json`](../contracts/events.contract.json).

```bash
cd timetable-service && ../.venv/bin/pytest -q
```
