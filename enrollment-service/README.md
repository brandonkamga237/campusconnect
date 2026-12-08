# enrollment-service

Express · port 8084 · inscriptions avec contrôle de capacité. Publie `enrollment.created`, `.confirmed`, `.cancelled` ; écoute `course.*` et `payment.succeeded`.

Contrat des événements : [`contracts/events.contract.json`](../contracts/events.contract.json).

```bash
npm test --workspace enrollment-service   # depuis la racine
```
