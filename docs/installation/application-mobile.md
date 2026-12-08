<!-- nav-haut -->
<div class="nav-md">

| [Accueil](../../README.md) | [Sommaire](../README.md) | [Présentation](../presentation.md) | **Installation** | [Architecture](../architecture/README.md) | [Données](../donnees/README.md) | [API](../api.md) | [Démonstration](../demonstration.md) | [Tests](../tests-et-ci.md) | [Contribuer](../contribuer.md) |
|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|

[CampusConnect](../../README.md) › [Documentation](../README.md) › [Installation](README.md) › Mobile

<sub>INSTALLATION</sub> &nbsp; [Choisir](README.md) · [Docker Compose](docker-compose.md) · [Développement local](developpement-local.md) · [Un seul service](un-seul-service.md) · **Mobile** · [Supervision](supervision.md) · [Dépannage](depannage.md)

</div>
<!-- /nav-haut -->

# Application mobile

Application Expo (React Native) dans [`mobile/`](../../mobile/README.md).

> Elle couvre **les comptes et le référentiel académique uniquement**. Les cours, inscriptions, paiements, notes, présences, emploi du temps, notifications et rapports ne sont disponibles que dans l'interface web.

```bash
docker compose up -d --build      # ou ./scripts/start-local.sh
cd mobile && npm install && npm start
```

Scanner le QR code avec **Expo Go**, téléphone sur le même Wi-Fi que la machine. Détails et dépannage : [README mobile](../../mobile/README.md).

<!-- nav-bas -->
<div class="nav-md">

---

[← Un seul service](un-seul-service.md) &nbsp;·&nbsp; [↑ Haut de page](#) &nbsp;·&nbsp; [Sommaire](../README.md) &nbsp;·&nbsp; [Supervision →](supervision.md)

</div>
<!-- /nav-bas -->
