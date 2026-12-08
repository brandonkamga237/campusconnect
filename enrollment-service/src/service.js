// enrollment-service : l'inscription annuelle. Une personne qui a un compte dépose un dossier (filière et niveau),
// l'administration le valide, puis le paiement des frais d'inscription et de la 1re tranche l'inscrit.
// Publie enrollment.created / approved / rejected / confirmed / cancelled ; consomme payment.succeeded.
import { auth, emit, HttpError, isText, isUuid, randomUUID, required } from 'campus-kit';

const schema = `
  CREATE TABLE IF NOT EXISTS applications (
    id                UUID PRIMARY KEY,
    student_id        UUID NOT NULL,
    student_email     TEXT NOT NULL,
    full_name         TEXT NOT NULL,
    phone             TEXT NOT NULL,
    last_diploma      TEXT NOT NULL,
    field_id          UUID NOT NULL,
    field_name        TEXT NOT NULL,
    level_id          UUID NOT NULL,
    level_code        TEXT NOT NULL,
    academic_year     TEXT NOT NULL,
    status            TEXT NOT NULL DEFAULT 'SUBMITTED'
                      CHECK (status IN ('SUBMITTED', 'APPROVED', 'ENROLLED', 'REJECTED', 'CANCELLED')),
    reason            TEXT,
    registration_paid BOOLEAN NOT NULL DEFAULT false,
    tranche1_paid     BOOLEAN NOT NULL DEFAULT false,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
  );
  -- Un seul dossier en cours par personne et par année.
  CREATE UNIQUE INDEX IF NOT EXISTS ux_open_application
    ON applications (student_id, academic_year) WHERE status NOT IN ('REJECTED', 'CANCELLED');
  -- Le matricule naît avec la première inscription et suit l'étudiant d'année en année.
  ALTER TABLE applications ADD COLUMN IF NOT EXISTS matricule TEXT;
  CREATE SEQUENCE IF NOT EXISTS matricule_seq;
`;

/** L'année universitaire commence en août. */
export function academicYear(now = new Date()) {
  const start = now.getMonth() >= 7 ? now.getFullYear() : now.getFullYear() - 1;
  return `${start}-${start + 1}`;
}

const view = (a) => ({
  id: a.id, studentId: a.student_id, studentEmail: a.student_email, fullName: a.full_name, phone: a.phone,
  lastDiploma: a.last_diploma, fieldId: a.field_id, fieldName: a.field_name, levelId: a.level_id,
  levelCode: a.level_code, academicYear: a.academic_year, status: a.status, matricule: a.matricule, reason: a.reason,
  createdAt: a.created_at,
});

async function publish(query, type, a) {
  await emit(query, type, {
    enrollmentId: a.id, studentId: a.student_id, studentEmail: a.student_email, studentName: a.full_name,
    fieldId: a.field_id, fieldName: a.field_name, levelId: a.level_id, levelCode: a.level_code,
    academicYear: a.academic_year, status: a.status, matricule: a.matricule, reason: a.reason,
  });
}

/** Le matricule de l'étudiant : le sien s'il en a déjà un, sinon le suivant (« 2026-0001 »). */
async function matriculeFor(query, a) {
  const [known] = await query('SELECT matricule FROM applications WHERE student_id = $1 AND matricule IS NOT NULL LIMIT 1',
    [a.student_id]);
  if (known) return known.matricule;
  const [{ n }] = await query(`SELECT nextval('matricule_seq') AS n`);
  return `${a.academic_year.slice(0, 4)}-${String(n).padStart(4, '0')}`;
}

/** Décision de l'administration sur un dossier en attente. */
async function decide(db, id, work) {
  return db.tx(async (query) => {
    const [a] = await query('SELECT * FROM applications WHERE id = $1 FOR UPDATE', [id]);
    if (!a) throw new HttpError(404, 'ENROLLMENT_NOT_FOUND', 'Application not found');
    if (a.status !== 'SUBMITTED') throw new HttpError(409, 'ALREADY_DECIDED', 'This application was already processed');
    return work(query, a);
  });
}

function routes(app, db) {
  app.post('/api/enrollments', auth('STUDENT'), async (req, res) => {
    const text = (field) => required(req.body, field, isText, 'a non-empty string').trim();
    const values = [
      text('fullName'), text('phone'), text('lastDiploma'),
      required(req.body, 'fieldId', isUuid, 'a UUID'), text('fieldName'),
      required(req.body, 'levelId', isUuid, 'a UUID'), text('levelCode'),
    ];
    const created = await db.tx(async (query) => {
      const open = await query(
        `SELECT 1 FROM applications WHERE student_id = $1 AND academic_year = $2 AND status NOT IN ('REJECTED', 'CANCELLED')`,
        [req.user.id, academicYear()]);
      if (open.length) throw new HttpError(409, 'ALREADY_APPLIED', 'You already have an application for this year');
      const [a] = await query(
        `INSERT INTO applications (full_name, phone, last_diploma, field_id, field_name, level_id, level_code,
                                   id, student_id, student_email, academic_year)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING *`,
        [...values, randomUUID(), req.user.id, req.user.email, academicYear()]);
      await publish(query, 'enrollment.created', a);
      return a;
    });
    res.status(201).json(view(created));
  });

  app.get('/api/enrollments/mine', auth(), async (req, res) => {
    const rows = await db.query('SELECT * FROM applications WHERE student_id = $1 ORDER BY created_at DESC', [req.user.id]);
    res.json(rows.map(view));
  });

  app.get('/api/enrollments', auth('ADMIN'), async (req, res) => {
    const rows = await db.query(
      `SELECT * FROM applications WHERE ($1::text IS NULL OR status = $1) ORDER BY created_at DESC LIMIT 500`,
      [req.query.status || null]);
    res.json(rows.map(view));
  });

  app.post('/api/enrollments/:id/approve', auth('ADMIN'), async (req, res) => {
    const approved = await decide(db, req.params.id, async (query, a) => {
      // Les libellés de la classe viennent du référentiel consulté par l'administration, pas du candidat.
      const [updated] = await query(
        `UPDATE applications SET status = 'APPROVED', field_name = $2, level_code = $3 WHERE id = $1 RETURNING *`,
        [a.id, req.body?.fieldName || a.field_name, req.body?.levelCode || a.level_code]);
      await publish(query, 'enrollment.approved', updated);
      return updated;
    });
    res.json(view(approved));
  });

  app.post('/api/enrollments/:id/reject', auth('ADMIN'), async (req, res) => {
    const reason = required(req.body, 'reason', isText, 'a non-empty string').trim();
    const rejected = await decide(db, req.params.id, async (query, a) => {
      const [updated] = await query(
        `UPDATE applications SET status = 'REJECTED', reason = $2 WHERE id = $1 RETURNING *`, [a.id, reason]);
      await publish(query, 'enrollment.rejected', updated);
      return updated;
    });
    res.json(view(rejected));
  });

  app.delete('/api/enrollments/:id', auth(), async (req, res) => {
    const admin = req.user.roles.includes('ADMIN');
    await db.tx(async (query) => {
      const [a] = await query('SELECT * FROM applications WHERE id = $1 FOR UPDATE', [req.params.id]);
      if (!a || (a.student_id !== req.user.id && !admin)) {
        throw new HttpError(404, 'ENROLLMENT_NOT_FOUND', 'Application not found');
      }
      if (a.status === 'CANCELLED' || a.status === 'REJECTED') return;
      if (a.status === 'ENROLLED' && !admin) {
        throw new HttpError(409, 'ENROLLED_CANNOT_WITHDRAW', 'Only the administration can cancel an enrollment');
      }
      const [updated] = await query(`UPDATE applications SET status = 'CANCELLED' WHERE id = $1 RETURNING *`, [a.id]);
      await publish(query, 'enrollment.cancelled', updated);
    });
    res.status(204).end();
  });
}

const PAID_COLUMN = { REGISTRATION: 'registration_paid', TRANCHE_1: 'tranche1_paid' };

const handlers = {
  'payment.succeeded': async (data, query) => {
    const column = PAID_COLUMN[data.kind];
    if (!column) return; // la 2e tranche ne change rien à l'accès
    await query(`UPDATE applications SET ${column} = true WHERE id = $1`, [data.enrollmentId]);
    // Inscrit dès que les deux sont réglés. Un dossier annulé entre-temps reste annulé.
    const [ready] = await query(
      `SELECT * FROM applications
       WHERE id = $1 AND status = 'APPROVED' AND registration_paid AND tranche1_paid FOR UPDATE`, [data.enrollmentId]);
    if (!ready) return;
    const [enrolled] = await query(`UPDATE applications SET status = 'ENROLLED', matricule = $2 WHERE id = $1 RETURNING *`,
      [ready.id, await matriculeFor(query, ready)]);
    await publish(query, 'enrollment.confirmed', enrolled);
  },
};

export const enrollment = { name: 'enrollment-service', port: 8084, schema, routes, handlers };
