// Les modèles de données de chaque service.
import { modele } from './dessin.mjs';

const t = (id, x, y, cols, extra = {}) => ({ id, x, y, cols, ...extra });
const col = [60, 520, 980, 1440];
const TECH = (y, x, eventId = true) => [
  t('outbox', x, y, [['seq', 'bigserial', 'PK'], ...(eventId ? [['event_id', 'uuid']] : []), ['type', 'text'], ['body', 'text'], ['sent_at', 'timestamp']], { technique: true }),
  t('processed_events', x, y + (eventId ? 250 : 220), [['event_id', 'uuid', 'PK']], { technique: true }),
];
const ROSTER = [['student_id', 'uuid', 'PK'], ['course_id', 'uuid', 'PK'], ['student_email', 'texte'], ['course_title', 'texte'], ['teacher_id', 'uuid']];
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
    t('students', col[3], 140, [['user_id', 'compte auth', 'PK'], ['email', 'texte'], ['status', 'ACTIVE · DISABLED'], ['email_verified', 'booléen'], ['registered_at', 'timestamptz'], ['last_event_at', 'timestamptz'], ['updated_at', 'timestamptz']], { ton: 'ambre' }),
  ], [['faculties', 'departments'], ['departments', 'fields'], ['fields', 'field_cycles'], ['academic_cycles', 'field_cycles'], ['academic_cycles', 'study_levels']]),

  'donnees-course': modele('course-service', 'Base course_db — cours et notes reçues', [
    t('courses', col[0], 140, [['id', 'uuid', 'PK'], ['code', 'unique', 'UK'], ['title', 'texte'], ['description', 'texte'], ['capacity', '> 0'], ['fee', 'FCFA, 0 = gratuit'], ['teacher_id', 'compte enseignant'], ['teacher_email', 'texte'], ['status', 'OPEN · CLOSED'], ['created_at', 'timestamptz']]),
    t('course_grades', col[1], 140, [['course_id', 'uuid', 'PK'], ['student_id', 'uuid', 'PK'], ['score', 'réel']], { ton: 'bleu' }),
    ...TECH(140, col[2]),
  ], [['courses', 'course_grades']]),

  'donnees-enrollment': modele('enrollment-service', 'Base enrollment_db — inscriptions et copie des cours', [
    t('courses', col[0], 140, [['id', 'copie', 'PK'], ['code', 'texte'], ['title', 'texte'], ['capacity', 'entier'], ['fee', 'entier'], ['teacher_id', 'uuid'], ['status', 'OPEN · CLOSED']], { ton: 'ambre' }),
    t('enrollments', col[1], 140, [['id', 'uuid', 'PK'], ['student_id', 'uuid'], ['student_email', 'texte'], ['course_id', 'uuid', 'FK'], ['status', 'PENDING · CONFIRMED · CANCELLED'], ['created_at', 'timestamptz']]),
    ...TECH(140, col[2]),
  ], [['courses', 'enrollments']]),

  'donnees-payment': modele('payment-service', 'Base payment_db — une facture par inscription payante', [
    t('invoices', col[0], 140, [['id', 'uuid', 'PK'], ['enrollment_id', 'unique', 'UK'], ['student_id', 'uuid'], ['student_email', 'texte'], ['course_id', 'uuid'], ['course_title', 'texte'], ['amount', 'FCFA'], ['status', 'voir le cycle de vie'], ['method', 'MOBILE_MONEY · CARD'], ['reference', 'texte'], ['paid_at', 'timestamptz'], ['created_at', 'timestamptz']]),
    ...TECH(140, col[1]),
  ]),

  'donnees-notification': modele('notification-service', 'Base notification_db — les messages de chaque utilisateur', [
    t('notifications', col[0], 140, [['id', 'uuid', 'PK'], ['user_id', 'uuid'], ['title', 'texte'], ['message', 'texte'], ['read', 'booléen'], ['created_at', 'timestamptz']]),
    ...TECH(140, col[1]),
  ]),

  'donnees-grade': modele('grade-service', 'Base grade_db — notes et inscrits par cours', [
    t('roster', col[0], 140, ROSTER, { ton: 'ambre' }),
    t('grades', col[1], 140, [['student_id', 'uuid', 'PK'], ['course_id', 'uuid', 'PK'], ['course_title', 'texte'], ['score', '0 à 20']]),
    ...TECH(140, col[2], false),
  ], [['roster', 'grades', '0..1']]),

  'donnees-attendance': modele('attendance-service', 'Base attendance_db — appels et inscrits par cours', [
    t('roster', col[0], 140, ROSTER, { ton: 'ambre' }),
    t('attendance', col[1], 140, [['student_id', 'uuid', 'PK'], ['course_id', 'uuid', 'PK'], ['day', 'date', 'PK'], ['present', 'booléen'], ['course_title', 'texte']]),
    ...TECH(140, col[2], false),
  ], [['roster', 'attendance']]),

  'donnees-timetable': modele('timetable-service', 'Base timetable_db — séances hebdomadaires (liens logiques)', [
    t('courses', col[1], 140, [['id', 'copie', 'PK'], ['code', 'texte'], ['title', 'texte'], ['teacher_id', 'uuid']], { ton: 'ambre' }),
    t('sessions', col[0], 140, [['id', 'uuid', 'PK'], ['course_id', 'uuid'], ['weekday', '0 = lundi'], ['starts_at', 'heure'], ['ends_at', 'heure'], ['room', 'texte']]),
    t('roster', col[2], 140, ROSTER, { ton: 'ambre' }),
    ...TECH(410, col[1], false),
  ], [['courses', 'sessions'], ['courses', 'roster']]),

  'donnees-reporting': modele('reporting-service', 'Base reporting_db — état connu et journal des événements', [
    t('facts', col[0], 140, [['kind', 'user, course…', 'PK'], ['key', 'texte', 'PK'], ['course_id', 'uuid'], ['label', 'rôles, titre ou statut'], ['value', 'montant ou note']]),
    t('journal', col[1], 140, [['id', 'entier', 'PK'], ['type', 'texte'], ['occurred_at', 'texte'], ['detail', 'texte']], { ton: 'bleu' }),
    ...TECH(140, col[2], false),
  ]),
};
