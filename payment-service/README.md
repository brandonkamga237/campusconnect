<!-- nav-haut -->
<div class="nav-md">

[← Accueil](../README.md) &nbsp;·&nbsp; [Documentation](../docs/README.md) &nbsp;·&nbsp; [Architecture](../docs/architecture/README.md) &nbsp;·&nbsp; [API](../docs/api.md)

</div>
<!-- /nav-haut -->

# payment-service

Express · port 8085 · frais d'étude de dossier, frais d'inscription et pension en deux tranches avec échéances (paiement simulé). Publie `payment.succeeded` et `payment.overdue` ; écoute `enrollment.created`, `.approved` et `.cancelled`.

Contrat des événements : [`contracts/events.contract.json`](../contracts/events.contract.json).

```bash
npm test --workspace payment-service   # depuis la racine
```
