# auth-service : modèle de données

FastAPI · base `auth_db`

Les comptes, leurs rôles et tout ce qui sert à se connecter. Schéma géré par Alembic.

```mermaid
erDiagram
  users ||--o{ user_roles : "a"
  users ||--o{ refresh_tokens : "ouvre"
  users ||--o{ face_templates : "enregistre"
  users ||--o{ email_verification_tokens : "reçoit"
  users ||--o{ password_reset_tokens : "demande"
  users |o--o{ login_events : "journalise"
  users {
    uuid id PK
    varchar email UK "en minuscules"
    text password_hash
    varchar status "ACTIVE, DISABLED"
    boolean email_verified
    smallint failed_attempts
    timestamptz locked_until
    timestamptz last_login_at
    timestamptz created_at
    timestamptz updated_at
  }
  user_roles {
    uuid user_id PK, FK
    varchar role PK "STUDENT, LECTURER, ADMIN"
  }
  refresh_tokens {
    uuid id PK
    uuid user_id FK
    varchar token_hash UK "SHA-256"
    timestamptz expires_at
    timestamptz revoked_at
    uuid replaced_by FK
  }
  face_templates {
    uuid id PK
    uuid user_id FK
    bytea embedding "chiffré"
    varchar model
  }
  email_verification_tokens {
    uuid id PK
    uuid user_id FK
    varchar token_hash UK
    timestamptz expires_at
    timestamptz used_at
  }
  password_reset_tokens {
    uuid id PK
    uuid user_id FK
    varchar token_hash UK
    timestamptz expires_at
    timestamptz used_at
  }
  login_events {
    bigint id PK
    uuid user_id FK
    varchar email
    varchar method "PASSWORD, FACE, REFRESH"
    boolean success
    varchar reason
    varchar ip
  }
```

## Règles

- Aucun mot de passe ni jeton en clair : seuls des hachés sont stockés.
- Supprimer un compte supprime ses rôles, jetons et visages ; le journal des connexions est conservé.

## Événements

Publie `user.registered`, `user.email-verified`, `user.updated`. Pas de table de boîte d'envoi ([limite connue](../architecture/decisions-et-limites.md)).

[← Toutes les bases](README.md)
