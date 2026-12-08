# student-service : modèle de données

Spring Boot · base `student_db`

Le référentiel académique, et la liste des étudiants construite à partir des événements. Schéma géré par Flyway.

```mermaid
erDiagram
  faculties ||--o{ departments : "contient"
  departments ||--o{ fields : "propose"
  fields ||--o{ field_cycles : "ouvre"
  academic_cycles ||--o{ field_cycles : "est proposé par"
  academic_cycles ||--o{ study_levels : "comporte"
  faculties {
    uuid id PK
    varchar code UK
    varchar name
    varchar status "ACTIVE, INACTIVE"
  }
  departments {
    uuid id PK
    uuid faculty_id FK
    varchar code UK
    varchar name
    varchar status
  }
  fields {
    uuid id PK
    uuid department_id FK
    varchar code UK
    varchar name
    varchar status
  }
  academic_cycles {
    uuid id PK
    varchar code UK
    varchar name
    varchar status
  }
  study_levels {
    uuid id PK
    uuid academic_cycle_id FK
    varchar code UK
    varchar name
    int position "unique par cycle"
  }
  field_cycles {
    uuid id PK
    uuid field_id FK
    uuid academic_cycle_id FK
    varchar status
  }
  students {
    uuid user_id PK "compte auth-service"
    varchar email
    varchar status "ACTIVE, DISABLED"
    boolean email_verified
    timestamptz registered_at
    timestamptz last_event_at
  }
```

## Règles

- Données de départ : cycles Licence, Master, Doctorat et leurs niveaux.
- `students` n'a pas de clé étrangère vers auth-service : `user_id` est l'identifiant du compte.
- Un compte qui perd le rôle `STUDENT` est retiré de la table.
- Un événement plus ancien que `last_event_at` est ignoré.

## Événements

Écoute `user.*`. Ne publie rien.

[← Toutes les bases](README.md)
