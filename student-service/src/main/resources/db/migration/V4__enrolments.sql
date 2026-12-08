-- Un compte n'est un étudiant que s'il a une inscription active. Alimenté par les événements
-- enrollment.confirmed / enrollment.cancelled d'enrollment-service.
CREATE TABLE enrolments (
    user_id       UUID PRIMARY KEY,
    enrollment_id UUID         NOT NULL,
    matricule     VARCHAR(20)  NOT NULL,
    full_name     VARCHAR(200) NOT NULL,
    field_name    VARCHAR(200) NOT NULL,
    level_code    VARCHAR(40)  NOT NULL,
    academic_year VARCHAR(9)   NOT NULL,
    active        BOOLEAN      NOT NULL,
    last_event_at TIMESTAMPTZ  NOT NULL
);
