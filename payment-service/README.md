# payment-service

Express · port 8085 · frais de scolarité (paiement simulé). Publie `payment.succeeded` ; écoute `enrollment.created` et `.cancelled`.

Contrat des événements : [`contracts/events.contract.json`](../contracts/events.contract.json).

```bash
npm test --workspace payment-service   # depuis la racine
```
