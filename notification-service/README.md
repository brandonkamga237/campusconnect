<!-- nav-haut -->
<div class="nav-md">

[← Accueil](../README.md) &nbsp;·&nbsp; [Documentation](../docs/README.md) &nbsp;·&nbsp; [Architecture](../docs/architecture/README.md) &nbsp;·&nbsp; [API](../docs/api.md)

</div>
<!-- /nav-haut -->

# notification-service

Express · port 8086 · notifications dans l'application et emails. Écoute les inscriptions, paiements, notes et absences. SMS et WhatsApp ne sont pas branchés.

Contrat des événements : [`contracts/events.contract.json`](../contracts/events.contract.json).

```bash
npm test --workspace notification-service   # depuis la racine
```
