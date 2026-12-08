-- Une base par service dans un seul serveur PostgreSQL : l'isolation des données est conservée
-- sans lancer huit conteneurs de base de données.
CREATE DATABASE course_db;
CREATE DATABASE enrollment_db;
CREATE DATABASE payment_db;
CREATE DATABASE notification_db;
CREATE DATABASE grade_db;
CREATE DATABASE attendance_db;
CREATE DATABASE timetable_db;
CREATE DATABASE reporting_db;
