// Les modèles de données de chaque service.
import { modele } from './dessin.mjs';

const t = (id, x, y, cols, extra = {}) => ({ id, x, y, cols, ...extra });
const col = [60, 520, 980, 1440];
const TECH = (y, x, eventId = true) => [
  t('outbox', x, y, [['seq', 'bigserial', 'PK'], ...(eventId ? [['event_id', 'uuid']] : []), ['type', 'text'], ['body', 'text'], ['sent_at', 'timestamp']], { technique: true }),
  t('processed_events', x, y + (eventId ? 250 : 220), [['event_id', 'uuid', 'PK']], { technique: true }),
];
const MEMBERS = [['student_id', 'uuid', 'PK'], ['student_email', 'texte'], ['student_name', 'texte'], ['field_id', 'filière'], ['level_id', 'niveau']];
const SUBJECTS = [['course_id', 'copie', 'PK'], ['code', 'texte'], ['title', 'texte'], ['credits', 'entier'], ['semester', '1 · 2'], ['field_id / name', 'filière'], ['level_id / code', 'niveau'], ['teacher_id', 'uuid']];
const jeton = [['id', 'uuid', 'PK'], ['user_id', 'uuid', 'FK'], ['token_hash', 'unique'], ['expires_at', 'timestamptz'], ['used_at', 'timestamptz']];

export default {
  'donnees-auth': modele('auth-service', 'Base auth_db — comptes, rôles et connexions', [
    t('users', col[1], 250, [['id', 'uuid', 'PK'], ['email', 'unique', 'UK'], ['password_hash', 'Argon2'], ['status', 'ACTIVE · DISABLED'], ['email_verified', 'booléen'], ['failed_attempts', 'entier'], ['locked_until', 'timestamptz'], ['last_login_at', 'timestamptz'], ['created_at', 'timestamptz'], ['updated_at', 'timestamptz']]),
    t('user_roles', col[0], 130, [['user_id', 'uuid', 'PK'], ['role', 'STUDENT · LECTURER · ADMIN', 'PK']]),
    t('refresh_tokens', col[0], 290, [['id', 'uuid', 'PK'], ['user_id', 'uuid', 'FK'], ['token_hash', 'SHA-256', 'UK'], ['expires_at', 'timestamptz'], ['revoked_at', 'timestamptz'], ['replaced_by', 'auto-référence', 'FK']], { ton: 'bleu' }),
    t('face_templates', col[0], 580, [['id', 'uuid', 'PK'], ['user_id', 'uuid', 'FK'], ['embedding', 'chiffré'], ['model', 'texte'], ['created_at', 'timestamptz']], { ton: 'violet' }),
    t('email_verification_tokens', col[2], 130, jeton, { ton: 'bleu' }),
    t('password_reset_tokens', col[2], 380, jeton, { ton: 'bleu' }),
    t('login_events', col[2], 630, [['id', 'bigint', 'PK'], ['user_id', 'facultatif', 'FK'], ['email', 'texte'], ['method', 'PASSWORD · FACE · REFRESH'], ['success', 'booléen'], ['reason', 'texte'], ['ip', 'texte']], { ton: 'ambre' }),
  ], ['user_roles', 'refresh_tokens', 'face_templates', 'email_verification_tokens', 'password_reset_tokens', 'login_events'].map((n) => ['users', n])),

  'donnees-student': modele('student-service', 'Base student_db — référentiel académique et étudiants', [
    t('faculties', col[0], 140, [['id', 'uuid', 'PK'], ['code', 'unique', 'UK'], ['name', 'texte'], ['description', 'texte'], ['status', 'ACTIVE · INACTIVE']]),
    t('departments', col[1], 140, [['id', 'uuid', 'PK'], ['faculty_id', 'uuid', 'FK'], ['code', 'unique', 'UK'], ['name', 'texte'], ['status', 'texte']]),
    t('fields', col[2], 140, [['id', 'uuid', 'PK'], ['department_id', 'uuid', 'FK'], ['code', 'unique', 'UK'], ['name', 'texte'], ['status', 'texte']]),
    t('study_levels', col[0], 450, [['id', 'uuid', 'PK'], ['academic_cycle_id', 'uuid', 'FK'], ['code', 'unique', 'UK'], ['name', 'texte'], ['position', 'unique par cycle']], { ton: 'bleu' }),
    t('academic_cycles', col[1], 450, [['id', 'uuid', 'PK'], ['code', 'unique', 'UK'], ['name', 'texte'], ['description', 'texte'], ['status', 'texte']], { ton: 'bleu' }),
    t('field_cycles', col[2], 450, [['id', 'uuid', 'PK'], ['field_id', 'uuid', 'FK'], ['academic_cycle_id', 'uuid', 'FK'], ['status', 'texte']], { ton: 'bleu' }),
    t('enrolments', col[3], 450, [['user_id', 'compte auth', 'PK'], ['enrollment_id', 'dossier'], ['matricule', 'texte'], ['full_name', 'texte'], ['field_name', 'filière'], ['level_code', 'niveau'], ['academic_year', 'année'], ['active', 'booléen'], ['last_event_at', 'timestamptz']], { ton: 'ambre' }),
    t('students', col[3], 140, [['user_id', 'compte auth', 'PK'], ['email', 'texte'], ['status', 'ACTIVE · DISABLED'], ['email_verified', 'booléen'], ['registered_at', 'timestamptz'], ['last_event_at', 'timestamptz'], ['updated_at', 'timestamptz']], { ton: 'ambre' }),
  ], [['faculties', 'departments'], ['departments', 'fields'], ['fields', 'field_cycles'], ['academic_cycles', 'field_cycles'], ['academic_cycles', 'study_levels']]),

  'donnees-course': modele('course-service', 'Base course_db — matières et notes finales reçues', [
    t('subjects', col[0], 140, [['id', 'uuid', 'PK'], ['code', 'unique', 'UK'], ['title', 'texte'], ['description', 'texte'], ['credits', '1 à 30'], ['semester', '1 · 2'], ['field_id', 'filière'], ['field_name', 'texte'], ['level_id', 'niveau'], ['level_code', 'texte'], ['teacher_id', 'compte enseignant'], ['teacher_email', 'texte']]),
    t('subject_results', col[1], 140, [['course_id', 'uuid', 'PK'], ['student_id', 'uuid', 'PK'], ['score', 'note finale']], { ton: 'bleu' }),
    ...TECH(140, col[2]),
  ], [['subjects', 'subject_results']]),

  'donnees-enrollment': modele('enrollment-service', 'Base enrollment_db — les dossiers de candidature', [
    t('applications', col[0], 140, [['id', 'uuid', 'PK'], ['student_id', 'uuid'], ['student_email', 'texte'], ['first_name / last_name', 'texte'], ['national_id', 'CNI, unique par année'], ['phone', 'texte'], ['diploma / series', 'liste fermée'], ['field_id / name', 'filière'], ['level_id / code', 'niveau'], ['academic_year', 'ex. 2026-2027'], ['status', 'voir le cycle de vie'], ['reason', 'motif de refus'], ['registration_paid', 'booléen'], ['matricule', 'donné à l’inscription']]),
    t('application_documents', col[1], 140, [['application_id', 'uuid', 'PK'], ['file_name', 'texte'], ['content_type', 'PDF · JPEG · PNG'], ['content', 'octets, 2 Mo max'], ['uploaded_at', 'timestamptz']], { ton: 'violet' }),
    ...TECH(140, col[2]),
  ], [['applications', 'application_documents', '0..1']]),

  'donnees-payment': modele('payment-service', 'Base payment_db — tarifs et versements', [
    t('fee_settings', col[0], 140, [['kind', 'texte', 'PK'], ['label', 'texte'], ['amount', 'FCFA'], ['position', 'ordre'], ['due_date', 'échéance (tranches)']], { ton: 'bleu' }),
    t('bills', col[1], 140, [['id', 'uuid', 'PK'], ['enrollment_id', 'unique avec kind', 'UK'], ['student_id', 'uuid'], ['student_email', 'texte'], ['student_name', 'texte'], ['kind', 'étude · inscription · tranche'], ['label', 'texte'], ['amount', 'FCFA'], ['status', 'voir le cycle de vie'], ['method', 'MOBILE_MONEY · CARD · CASH'], ['reference', 'texte'], ['paid_at', 'timestamptz'], ['due_date', 'échéance'], ['reminded_at', 'rappel de retard envoyé']]),
    ...TECH(140, col[2]),
  ], [['fee_settings', 'bills']]),

  'donnees-notification': modele('notification-service', 'Base notification_db — les messages de chaque utilisateur', [
    t('notifications', col[0], 140, [['id', 'uuid', 'PK'], ['user_id', 'une personne…'], ['role', '…ou tout un rôle'], ['kind', 'catégorie'], ['link', 'page à ouvrir'], ['title', 'texte'], ['message', 'texte'], ['read', 'booléen'], ['created_at', 'timestamptz']]),
    t('notification_states', col[1], 140, [['notification_id', 'uuid', 'PK'], ['user_id', 'uuid', 'PK'], ['read_at', 'timestamptz'], ['cleared_at', 'timestamptz']], { ton: 'violet' }),
    t('teachings', col[1], 430, [['course_id', 'copie', 'PK'], ['teacher_id', 'uuid'], ['field_id', 'filière'], ['level_id', 'niveau']], { ton: 'ambre' }),
    t('members', col[1], 650, [['student_id', 'copie', 'PK'], ['field_id', 'filière'], ['level_id', 'niveau']], { ton: 'ambre' }),
    ...TECH(140, col[2]),
  ], [['notifications', 'notification_states']]),

  'donnees-grade': modele('grade-service', 'Base grade_db — notes, avec la copie des classes', [
    t('members', col[0], 140, MEMBERS, { ton: 'ambre' }),
    t('marks', col[1], 140, [['student_id', 'uuid', 'PK'], ['course_id', 'uuid', 'PK'], ['ca', 'contrôle continu'], ['exam', 'examen']]),
    t('subjects', col[2], 140, SUBJECTS, { ton: 'ambre' }),
    ...TECH(140, col[3], false),
  ], [['members', 'marks'], ['subjects', 'marks']]),

  'donnees-attendance': modele('attendance-service', 'Base attendance_db — séances et appels', [
    t('members', col[0], 140, MEMBERS, { ton: 'ambre' }),
    t('presence', col[1], 140, [['session_id', 'uuid', 'PK'], ['student_id', 'uuid', 'PK'], ['course_id', 'uuid'], ['day', 'date'], ['present', 'booléen']]),
    t('meetings', col[2], 140, [['id', 'copie de la séance', 'PK'], ['course_id', 'uuid'], ['day', 'date'], ['starts_at', 'heure'], ['ends_at', 'heure'], ['room', 'texte'], ['cancelled', 'booléen']], { ton: 'ambre' }),
    t('subjects', col[3], 140, SUBJECTS, { ton: 'ambre' }),
    ...TECH(540, col[1], false),
  ], [['members', 'presence'], ['meetings', 'presence']]),

  'donnees-timetable': modele('timetable-service', 'Base timetable_db — créneaux et séances datées (liens logiques)', [
    t('slots', col[0], 140, [['id', 'uuid', 'PK'], ['course_id', 'uuid'], ['weekday', '0 = lundi'], ['starts_at', 'heure'], ['ends_at', 'heure'], ['room', 'texte'], ['starts_on', 'date'], ['ends_on', 'date']]),
    t('class_sessions', col[1], 140, [['id', 'uuid', 'PK'], ['slot_id', 'uuid'], ['course_id', 'uuid'], ['day', 'date'], ['starts_at', 'heure'], ['ends_at', 'heure'], ['room', 'texte'], ['cancelled', 'booléen']]),
    t('subjects', col[2], 140, SUBJECTS, { ton: 'ambre' }),
    t('members', col[3], 140, MEMBERS, { ton: 'ambre' }),
    ...TECH(540, col[1], false),
  ], [['slots', 'class_sessions']]),

  'donnees-reporting': modele('reporting-service', 'Base reporting_db — état connu et journal des événements', [
    t('ledger', col[0], 140, [['kind', 'user, course…', 'PK'], ['key', 'texte', 'PK'], ['parent', 'classe ou matière'], ['label', 'rôles, titre ou statut'], ['value', 'montant ou note']]),
    t('journal', col[1], 140, [['id', 'entier', 'PK'], ['type', 'texte'], ['occurred_at', 'texte'], ['detail', 'texte']], { ton: 'bleu' }),
    ...TECH(140, col[2], false),
  ]),
};
