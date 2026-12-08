<!-- nav-haut -->
<div class="nav-md">

[← Accueil](../README.md) &nbsp;·&nbsp; [Documentation](../docs/README.md) &nbsp;·&nbsp; [Architecture](../docs/architecture/README.md) &nbsp;·&nbsp; [API](../docs/api.md)

</div>
<!-- /nav-haut -->

# enrollment-service

Express · port 8084 · inscription annuelle (candidature avec justificatif, frais d'étude, validation, confirmation après les frais d'inscription). Publie `enrollment.created`, `.submitted`, `.approved`, `.rejected`, `.confirmed`, `.cancelled` ; écoute `payment.succeeded`.

Contrat des événements : [`contracts/events.contract.json`](../contracts/events.contract.json).

```bash
npm test --workspace enrollment-service   # depuis la racine
```
