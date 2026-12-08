# Sécurité

## Authentification

```mermaid
sequenceDiagram
  actor U as Utilisateur
  participant GW as Gateway
  participant A as auth
  participant S as Autre service
  U->>GW: POST /api/auth/login
  GW->>A: transmet
  A-->>U: accessToken (60 min) + refreshToken (7 jours)
  U->>GW: requête avec Authorization: Bearer
  GW->>GW: vérifie la signature
  GW->>S: transmet
  S->>S: revérifie le jeton et les rôles
```

- Jeton JWT signé en HS256, émetteur `campusconnect-auth`, champs `sub`, `email`, `roles`.
- La gateway contrôle tout sauf `/api/auth/**` et `/actuator/**`.
- **Chaque service revérifie** : les ports sont joignables sans la gateway en développement.
- Le jeton de renouvellement est à usage unique.

## Protection des comptes

| Mesure | Détail |
|---|---|
| Mots de passe | hachés avec Argon2 |
| Verrouillage | 15 minutes après 5 échecs |
| Email | vérification obligatoire avant la connexion |
| Visages | vecteurs chiffrés en base, 3 au maximum par compte |
| Journal | chaque tentative de connexion est enregistrée |

## Droits

| Règle | Exemple |
|---|---|
| Rôle | seul un `ADMIN` crée un cours |
| Propriété | un étudiant ne paie que ses factures et ne lit que ses notifications |
| Périmètre | un enseignant ne note que les étudiants de ses cours |

Masquer un bouton dans l'interface est un confort : le contrôle est fait par les services.

## Avant une mise en production

Cette configuration est faite pour le développement. Il faudrait au minimum : HTTPS ; des secrets forts et hors du dépôt (`JWT_SECRET`, mots de passe, clé de chiffrement des visages) ; ne publier que l'interface et la gateway ; un utilisateur de base distinct par service.
