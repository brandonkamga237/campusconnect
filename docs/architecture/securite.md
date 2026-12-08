<!-- nav-haut -->
<div class="nav-md">

| [Accueil](../../README.md) | [Sommaire](../README.md) | [Présentation](../presentation.md) | [Installation](../installation/README.md) | **Architecture** | [Données](../donnees/README.md) | [API](../api.md) | [Démonstration](../demonstration.md) | [Tests](../tests-et-ci.md) | [Contribuer](../contribuer.md) |
|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|

[CampusConnect](../../README.md) › [Documentation](../README.md) › [Architecture](README.md) › Sécurité

<sub>ARCHITECTURE</sub> &nbsp; [Vue d’ensemble](README.md) · [Composants](composants.md) · [Événements](evenements.md) · **Sécurité** · [Choix et limites](decisions-et-limites.md)

</div>
<!-- /nav-haut -->

# Sécurité

## Authentification

![Connexion et accès](../images/connexion.png)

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
| Rôle | seul un `ADMIN` crée une matière ou valide un dossier |
| Propriété | un étudiant ne paie que ses propres versements et ne lit que ses notifications |
| Périmètre | un enseignant ne note que les étudiants de ses matières |

Masquer un bouton dans l'interface est un confort : le contrôle est fait par les services.

## Avant une mise en production

Cette configuration est faite pour le développement. Il faudrait au minimum : HTTPS ; des secrets forts et hors du dépôt (`JWT_SECRET`, mots de passe, clé de chiffrement des visages) ; ne publier que l'interface et la gateway ; un utilisateur de base distinct par service.

<!-- nav-bas -->
<div class="nav-md">

---

[← Événements](evenements.md) &nbsp;·&nbsp; [↑ Haut de page](#) &nbsp;·&nbsp; [Sommaire](../README.md) &nbsp;·&nbsp; [Choix et limites →](decisions-et-limites.md)

</div>
<!-- /nav-bas -->
