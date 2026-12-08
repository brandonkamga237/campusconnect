// notification-service : prévient chacun de ce qui le concerne. Aucun service ne l'appelle ; il écoute les événements,
// garde des notifications consultables dans l'interface et envoie un email (Mailpit en développement).
//   - l'étudiant : son dossier, ses paiements, ses notes, ses absences, les séances annulées de sa classe ;
//   - l'enseignant : les matières qu'on lui confie, les étudiants qui rejoignent ses classes, ses séances annulées ;
//   - l'administration (tous les comptes ADMIN) : dossiers à étudier, nouveaux inscrits, tranches en retard.
// SMS et WhatsApp demanderaient un fournisseur payant : ils ne sont pas branchés.
import { auth, HttpError, randomUUID } from 'campus-kit';

const schema = `
  CREATE TABLE IF NOT EXISTS notifications (
    id         UUID PRIMARY KEY,
    user_id    UUID,
    title      TEXT NOT NULL,
    message    TEXT NOT NULL,
    read       BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  );
  CREATE INDEX IF NOT EXISTS ix_notifications_user ON notifications (user_id, created_at DESC);
  -- Une notification va soit à une personne (user_id), soit à tous les comptes d'un rôle (role).
  ALTER TABLE notifications ALTER COLUMN user_id DROP NOT NULL;
  ALTER TABLE notifications ADD COLUMN IF NOT EXISTS role TEXT;
  ALTER TABLE notifications ADD COLUMN IF NOT EXISTS kind TEXT NOT NULL DEFAULT 'info';
  ALTER TABLE notifications ADD COLUMN IF NOT EXISTS link TEXT;
  CREATE INDEX IF NOT EXISTS ix_notifications_role ON notifications (role, created_at DESC) WHERE role IS NOT NULL;
  -- Lu ou effacé, par personne, pour les notifications adressées à un rôle.
  CREATE TABLE IF NOT EXISTS notification_states (
    notification_id UUID NOT NULL REFERENCES notifications (id) ON DELETE CASCADE,
    user_id         UUID NOT NULL,
    read_at         TIMESTAMPTZ,
    cleared_at      TIMESTAMPTZ,
    PRIMARY KEY (notification_id, user_id)
  );
  -- Copies locales : qui enseigne quelle matière, qui est dans quelle classe.
  CREATE TABLE IF NOT EXISTS teachings (
    course_id  UUID PRIMARY KEY,
    teacher_id UUID,
    field_id   UUID NOT NULL,
    level_id   UUID NOT NULL
  );
  CREATE TABLE IF NOT EXISTS members (
    student_id UUID PRIMARY KEY,
    field_id   UUID NOT NULL,
    level_id   UUID NOT NULL
  );
`;

const view = (n) => ({
  id: n.id, title: n.title, message: n.message, read: n.seen, kind: n.kind, link: n.link, createdAt: n.created_at,
  forRole: n.role,
});

const classe = (d) => `${d.fieldName} ${d.levelCode}`;
const fcfa = (amount) => `${amount.toLocaleString('fr-FR')} FCFA`;
const ASSESSMENTS = { CC: 'Contrôle continu', EXAM: 'Session normale' };
const day = (iso) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
const days = (sessions) => sessions.map((s) => day(s.day)).join(', ');

// Destinataires
const student = (d, email = true) => ({ to: d.studentId ?? d.userId, email: email ? d.studentEmail : null });
const admins = { role: 'ADMIN' };

/** Les enseignants d'une classe (filière + niveau). */
const teachersOf = async (query, fieldId, levelId) => (await query(
  'SELECT DISTINCT teacher_id FROM teachings WHERE field_id = $1 AND level_id = $2 AND teacher_id IS NOT NULL',
  [fieldId, levelId])).map((r) => ({ to: r.teacher_id }));

/**
 * type d'événement -> notifications à créer : [destinataire, catégorie, lien, titre, message].
 * Une fonction asynchrone peut lire les copies locales (enseignants d'une classe, étudiants d'une classe).
 */
const MESSAGES = {
  'user.registered': (d) => [[student(d, false), 'account', '/account', 'Bienvenue sur CampusConnect', 'Votre compte a été créé.']],

  // Un nouveau candidat doit encore payer les frais d'étude ; un étudiant qui se réinscrit est déjà transmis.
  'enrollment.created': (d) => [d.status === 'DRAFT'
    ? [student(d, false), 'enrollment', '/', 'Dossier enregistré', `Réglez les frais d’étude de dossier pour transmettre votre demande en ${classe(d)}.`]
    : [student(d, false), 'enrollment', '/', 'Dossier reçu', `Votre demande d’inscription en ${classe(d)} est à l’étude.`]],
  'enrollment.submitted': (d) => [
    [student(d), 'enrollment', '/', 'Dossier transmis', `Votre demande d’inscription en ${classe(d)} est à l’étude.`],
    [admins, 'enrollment', '/enrollments', 'Dossier à étudier', `${d.studentName} demande à entrer en ${classe(d)}.`],
  ],
  'enrollment.approved': (d) => [[student(d), 'enrollment', '/payments', 'Dossier validé',
    `Réglez les frais d’inscription pour entrer en ${classe(d)}. La pension se règle ensuite en deux tranches.`]],
  'enrollment.rejected': (d) => [[student(d), 'enrollment', '/', 'Dossier refusé', `Votre demande en ${classe(d)} n’est pas retenue : ${d.reason}.`]],
  'enrollment.confirmed': async (d, query) => {
    await query(`INSERT INTO members (student_id, field_id, level_id) VALUES ($1, $2, $3)
                 ON CONFLICT (student_id) DO UPDATE SET field_id = $2, level_id = $3`, [d.studentId, d.fieldId, d.levelId]);
    return [
      [student(d), 'enrollment', '/', 'Inscription confirmée', `Vous êtes inscrit en ${classe(d)} pour ${d.academicYear}. Votre matricule : ${d.matricule}.`],
      [admins, 'enrollment', '/enrollments', 'Nouvel inscrit', `${d.studentName} (matricule ${d.matricule}) entre en ${classe(d)}.`],
      ...(await teachersOf(query, d.fieldId, d.levelId)).map((t) => [t, 'class', '/', 'Nouvel étudiant',
        `${d.studentName} rejoint votre classe de ${classe(d)}.`]),
    ];
  },
  'enrollment.cancelled': async (d, query) => {
    if (d.matricule) await query('DELETE FROM members WHERE student_id = $1 AND field_id = $2', [d.studentId, d.fieldId]);
    return [[student(d), 'enrollment', '/', 'Inscription annulée', `Votre inscription en ${classe(d)} est annulée.`],
      ...(d.matricule ? (await teachersOf(query, d.fieldId, d.levelId)).map((t) => [t, 'class', '/', 'Départ d’un étudiant',
        `${d.studentName} ne fait plus partie de votre classe de ${classe(d)}.`]) : [])];
  },

  'payment.succeeded': (d) => [[student(d), 'payment', '/payments', 'Paiement reçu', `${d.label} : ${fcfa(d.amount)}. Référence ${d.reference}.`]],
  'payment.overdue': (d) => [
    [student(d), 'payment', '/payments', 'Échéance dépassée', `${d.label} (${fcfa(d.amount)}) était à régler avant le ${day(d.dueDate)}.`],
    [admins, 'payment', '/payments', 'Tranche en retard', `${d.studentName} : ${d.label.toLowerCase()}, échue le ${day(d.dueDate)}.`],
  ],

  'grade.published': (d) => [[student(d), 'grade', '/results', 'Nouvelle note', `${ASSESSMENTS[d.assessment]} : ${d.score}/20 en « ${d.courseTitle} ».`]],
  'attendance.absence-recorded': (d) => [[student(d), 'attendance', '/results', 'Absence signalée', `Absence le ${day(d.day)} en « ${d.courseTitle} ».`]],

  // Une matière confiée (ou reprise par un autre) prévient le nouvel enseignant, une seule fois.
  'course.created': (d, query) => teaching(d, query),
  'course.updated': (d, query) => teaching(d, query),

  'timetable.session-cancelled': async (d, query) => {
    const [course] = await query('SELECT * FROM teachings WHERE course_id = $1', [d.courseId]);
    if (!course) return [];
    const message = `« ${d.courseTitle} » n’a pas lieu le ${days(d.sessions)}.`;
    const students = await query('SELECT student_id FROM members WHERE field_id = $1 AND level_id = $2', [course.field_id, course.level_id]);
    return [
      ...(course.teacher_id ? [[{ to: course.teacher_id }, 'timetable', '/timetable', 'Séance annulée', message]] : []),
      ...students.map((s) => [{ to: s.student_id }, 'timetable', '/timetable', 'Séance annulée', message]),
    ];
  },
};

async function teaching(d, query) {
  const [before] = await query('SELECT teacher_id FROM teachings WHERE course_id = $1', [d.courseId]);
  await query(`INSERT INTO teachings (course_id, teacher_id, field_id, level_id) VALUES ($1, $2, $3, $4)
               ON CONFLICT (course_id) DO UPDATE SET teacher_id = $2, field_id = $3, level_id = $4`,
  [d.courseId, d.teacherId, d.fieldId, d.levelId]);
  if (!d.teacherId || before?.teacher_id === d.teacherId) return [];
  return [[{ to: d.teacherId, email: d.teacherEmail }, 'class', '/teaching', 'Nouvelle matière',
    `Vous enseignez « ${d.title} » (${d.code}) en ${classe(d)}, semestre ${d.semester}.`]];
}

/** Ce que voit une personne : ses notifications et celles de ses rôles, sauf celles qu'elle a effacées. */
const VISIBLE = `
  FROM notifications n
  LEFT JOIN notification_states s ON s.notification_id = n.id AND s.user_id = $1
  WHERE (n.user_id = $1 OR n.role = ANY($2::text[])) AND s.cleared_at IS NULL`;
const SEEN = 'CASE WHEN n.user_id IS NOT NULL THEN n.read ELSE s.read_at IS NOT NULL END';

export function notificationService(sendMail = async () => {}) {
  const handlers = Object.fromEntries(Object.entries(MESSAGES).map(([type, build]) => [type, async (data, query) => {
    const mails = [];
    for (const [target, kind, link, title, message] of await build(data, query)) {
      if (!target.to && !target.role) continue;
      await query('INSERT INTO notifications (id, user_id, role, kind, link, title, message) VALUES ($1, $2, $3, $4, $5, $6, $7)',
        [randomUUID(), target.to ?? null, target.role ?? null, kind, link, title, message]);
      if (target.email) mails.push([target.email, title, message]);
    }
    // Après le commit : un serveur SMTP en panne ne fait pas rejouer l'événement.
    return mails.length ? async () => { for (const mail of mails) await sendMail(...mail); } : undefined;
  }]));

  function routes(app, db) {
    const who = (req) => [req.user.id, req.user.roles];
    // Marque lues (ou efface) des notifications visibles : celles d'une personne directement, celles d'un rôle via leur état.
    async function mark(req, column, ids) {
      const [userId, roles] = who(req);
      await db.tx(async (query) => {
        const rows = await query(`SELECT n.id, n.user_id ${VISIBLE} AND ($3::uuid[] IS NULL OR n.id = ANY($3::uuid[]))`,
          [userId, roles, ids]);
        const own = rows.filter((r) => r.user_id).map((r) => r.id);
        const shared = rows.filter((r) => !r.user_id).map((r) => r.id);
        if (own.length) {
          await query(column === 'read_at' ? 'UPDATE notifications SET read = true WHERE id = ANY($1::uuid[])'
            : 'DELETE FROM notifications WHERE id = ANY($1::uuid[])', [own]);
        }
        for (const id of shared) {
          await query(`INSERT INTO notification_states (notification_id, user_id, ${column}) VALUES ($1, $2, now())
                       ON CONFLICT (notification_id, user_id) DO UPDATE SET ${column} = now()`, [id, userId]);
        }
      });
    }

    app.get('/api/notifications/mine', auth(), async (req, res) => {
      const unread = req.query.unread === 'true';
      const rows = await db.query(
        `SELECT n.*, ${SEEN} AS seen ${VISIBLE} ${unread ? `AND NOT (${SEEN})` : ''} ORDER BY n.created_at DESC LIMIT 200`, who(req));
      res.json(rows.map(view));
    });

    app.get('/api/notifications/mine/unread', auth(), async (req, res) => {
      const [{ count }] = await db.query(`SELECT count(*)::int AS count ${VISIBLE} AND NOT (${SEEN})`, who(req));
      res.json({ count });
    });

    app.post('/api/notifications/read-all', auth(), async (req, res) => {
      await mark(req, 'read_at', null);
      res.status(204).end();
    });

    app.post('/api/notifications/:id/read', auth(), async (req, res) => {
      const [found] = await db.query(`SELECT n.id ${VISIBLE} AND n.id = $3`, [...who(req), req.params.id]);
      if (!found) throw new HttpError(404, 'NOTIFICATION_NOT_FOUND', 'Notification not found');
      await mark(req, 'read_at', [req.params.id]);
      res.status(204).end();
    });

    app.delete('/api/notifications/:id', auth(), async (req, res) => {
      const [found] = await db.query(`SELECT n.id ${VISIBLE} AND n.id = $3`, [...who(req), req.params.id]);
      if (!found) throw new HttpError(404, 'NOTIFICATION_NOT_FOUND', 'Notification not found');
      await mark(req, 'cleared_at', [req.params.id]);
      res.status(204).end();
    });

    // Vider : toutes les notifications, ou seulement celles déjà lues (?read=true).
    app.delete('/api/notifications', auth(), async (req, res) => {
      const [userId, roles] = who(req);
      const onlyRead = req.query.read === 'true';
      const ids = (await db.query(`SELECT n.id ${VISIBLE} ${onlyRead ? `AND ${SEEN}` : ''}`, [userId, roles])).map((r) => r.id);
      if (ids.length) await mark(req, 'cleared_at', ids);
      res.status(204).end();
    });
  }

  return { name: 'notification-service', port: 8086, schema, routes, handlers };
}
