<!-- nav-haut -->
<div class="nav-md">

[← Accueil](../README.md) &nbsp;·&nbsp; [Documentation](../docs/README.md) &nbsp;·&nbsp; [Architecture](../docs/architecture/README.md) &nbsp;·&nbsp; [API](../docs/api.md)

</div>
<!-- /nav-haut -->

# Application mobile

Application React Native (Expo) des services `auth-service` et `student-service`. Mêmes fonctions que l'interface web (`frontend/`).

| | |
|---|---|
| Langage | TypeScript / React Native 0.88, Expo SDK 58 |
| API | gateway, `http://<machine>:8080` |
| Serveur de développement | port `19000` (le port habituel d'Expo, 8081, est celui de auth-service) |

## Lancer

Prérequis : Node 22+, les services démarrés (`./scripts/start-local.sh` à la racine), et l'application **Expo Go** sur le téléphone, connecté au **même Wi-Fi** que la machine.

```bash
cd mobile
npm install
npm start            # puis scanner le QR code avec Expo Go
```

Le téléphone joint la gateway à l'adresse de la machine qui affiche le QR code. Pour en imposer une autre :

```bash
EXPO_PUBLIC_GATEWAY_URL=http://192.168.1.20:8080 npm start
```

Si « La gateway ne répond pas » s'affiche, ouvrir `http://<adresse de la machine>:8080/actuator/health` dans le navigateur du téléphone. Sans réponse : Wi-Fi différent, ou pare-feu bloquant les ports 8080 et 19000.

`npm run typecheck` vérifie les types.

## Écrans

| Écran | Accès | Contenu |
|---|---|---|
| Connexion | public | mot de passe ou visage |
| Inscription, confirmation, mot de passe oublié | public | on colle le code reçu par email |
| Accueil | connecté | totaux et raccourcis selon le rôle |
| Études | connecté | faculté → département → filière → cycles ; modification pour ADMIN |
| Comptes | ADMIN | comptes, rôles, désactivation, déverrouillage |
| Mon compte | connecté | profil, visage (3 captures), mot de passe |

## Choix techniques

- **Jetons dans le coffre du téléphone** (`expo-secure-store` : Keychain / Keystore).
- **Photos** réduites avant l'envoi et jamais enregistrées dans la galerie.
- **Liens des emails** : ils ouvrent l'interface web ; sur téléphone on colle le code, présent dans le même email.
- `src/api/types.ts`, `errors.ts` et `academic.ts` sont **identiques** à ceux de `frontend/src/api` : modifier les deux ensemble.
- Trafic **HTTP non chiffré** en développement seulement. Une version publiée devra passer par HTTPS.

## Structure

```
App.tsx           polices, session, navigation
src/api/          appels HTTP, types, session, photos
src/navigation/   onglets et piles d'écrans
src/screens/      un fichier par écran (auth/, studies/)
src/ui/           composants réutilisables
```
