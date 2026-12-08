<!-- nav-haut -->
<div class="nav-md">

[← Accueil](../README.md) &nbsp;·&nbsp; [Documentation](../docs/README.md) &nbsp;·&nbsp; [Architecture](../docs/architecture/README.md) &nbsp;·&nbsp; [API](../docs/api.md)

</div>
<!-- /nav-haut -->

# Interface web

Interface React des services `auth-service` et `student-service`.

| | |
|---|---|
| Langage | TypeScript / React 19, Vite |
| Port | `3000` (adresse utilisée dans les liens envoyés par email, `FRONTEND_URL`) |
| API | via la gateway ; `/api` est relayé à `http://localhost:8080` |

## Lancer

Prérequis : Node 22+, et les services démarrés (`./scripts/start-local.sh` à la racine).

```bash
cd frontend
npm install
npm run dev          # http://localhost:3000
```

| Commande | Rôle |
|---|---|
| `npm run typecheck` | vérifie les types |
| `npm run build` | version de production dans `dist/` |
| `npm run preview` | sert la version de production sur le port 3000 |

Variable : `GATEWAY_URL` (défaut `http://localhost:8080`).

Compte administrateur de développement : `admin@campusconnect.dev` / `Admin123!`. Emails : http://localhost:8025.

## Pages

| Chemin | Accès | Contenu |
|---|---|---|
| `/login` | public | mot de passe ou visage ; décompte si le compte est verrouillé |
| `/register`, `/verify-email` | public | inscription, confirmation de l'email |
| `/forgot-password`, `/reset-password` | public | mot de passe oublié |
| `/` | connecté | tableau de bord selon le rôle |
| `/plan` | connecté | faculté → département → filière → cycles |
| `/faculties`, `/departments`, `/fields`, `/cycles` | connecté | lecture pour tous, modification pour ADMIN |
| `/fields/:id` | connecté | fiche d'une filière et ses cycles |
| `/account` | connecté | profil, mot de passe, visage (3 captures) |
| `/users` | ADMIN | comptes, rôles, désactivation, déverrouillage |

Masquer un bouton n'est qu'un confort : ce sont les services qui contrôlent les rôles (403).

## Choix techniques

- **Même origine** : le serveur du frontend relaie `/api` à la gateway. Aucun service n'a besoin de configuration CORS.
- **Erreurs** : l'interface traduit le champ `code` (stable) des réponses `problem+json`, pas le texte `detail`. Voir `src/api/errors.ts`.
- **Session** : un 401 déclenche un renouvellement puis rejoue la requête. Le refresh token étant à usage unique, les renouvellements simultanés sont regroupés, y compris entre onglets (Web Locks). Voir `src/api/client.ts`.
- **Jetons dans `localStorage`** : simple et commun aux onglets, mais lisible par un script injecté (XSS). Un cookie `HttpOnly` serait plus sûr et demanderait de modifier auth-service.
- **Une seule page de liste** pour facultés, départements et filières : `CatalogPage` reçoit une configuration (`catalogs.tsx`).

## Structure

```
src/
  api/      appels HTTP, types, session, traduction des erreurs
  auth/     utilisateur courant, protection des pages
  ui/       composants réutilisables (boutons, champs, fenêtres, caméra)
  pages/    une page par écran (auth/, academic/)
  styles/   couleurs et polices (base), composants, pages
```
