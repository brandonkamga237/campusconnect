-- Étudiants, alimentés par les événements user.* d'auth-service (RabbitMQ). Pas de clé étrangère vers
-- auth-service : chaque service garde sa base. user_id est l'identifiant du compte (claim "sub" du JWT).
CREATE TABLE students (
    user_id        UUID PRIMARY KEY,
    email          VARCHAR(254) NOT NULL,
    status         VARCHAR(16)  NOT NULL CHECK (status IN ('ACTIVE', 'DISABLED')),
    email_verified BOOLEAN      NOT NULL,
    registered_at  TIMESTAMPTZ  NOT NULL,
    last_event_at  TIMESTAMPTZ  NOT NULL,
    updated_at     TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX ix_students_email ON students (lower(email));
