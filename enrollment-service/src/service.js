// enrollment-service : l'inscription annuelle. Une personne qui a un compte dépose un dossier (identité, diplôme
// et son justificatif, filière souhaitée) ; payer les frais d'étude le transmet à l'administration, qui le valide ;
// les frais d'inscription ouvrent ensuite l'espace étudiant. Règles : docs/candidature.md.
// Publie enrollment.created / submitted / approved / rejected / confirmed / cancelled ; consomme payment.succeeded.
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
    status            TEXT NOT NULL,
    reason            TEXT,
    registration_paid BOOLEAN NOT NULL DEFAULT false,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
  );
  -- Un seul dossier en cours par personne et par année.
  CREATE UNIQUE INDEX IF NOT EXISTS ux_open_application
    ON applications (student_id, academic_year) WHERE status NOT IN ('REJECTED', 'CANCELLED');
  -- Le matricule naît avec la première inscription et suit l'étudiant d'année en année.
  ALTER TABLE applications ADD COLUMN IF NOT EXISTS matricule TEXT;
  CREATE SEQUENCE IF NOT EXISTS matricule_seq;

  -- Candidature : identité séparée, CNI, diplôme dans une liste fermée. Nuls pour les dossiers plus anciens.
  ALTER TABLE applications ADD COLUMN IF NOT EXISTS first_name TEXT;
  ALTER TABLE applications ADD COLUMN IF NOT EXISTS last_name TEXT;
  ALTER TABLE applications ADD COLUMN IF NOT EXISTS national_id TEXT;
  ALTER TABLE applications ADD COLUMN IF NOT EXISTS diploma TEXT;
  ALTER TABLE applications ADD COLUMN IF NOT EXISTS diploma_series TEXT;
  ALTER TABLE applications DROP COLUMN IF EXISTS tranche1_paid;
  ALTER TABLE applications ALTER COLUMN status DROP DEFAULT;
  ALTER TABLE applications DROP CONSTRAINT IF EXISTS applications_status_check;
  ALTER TABLE applications ADD CONSTRAINT applications_status_check
    CHECK (status IN ('DRAFT', 'SUBMITTED', 'APPROVED', 'ENROLLED', 'REJECTED', 'CANCELLED'));
  -- Une CNI ne sert qu'à un dossier en cours par année, quel que soit le compte.
  CREATE UNIQUE INDEX IF NOT EXISTS ux_open_national_id
    ON applications (national_id, academic_year) WHERE status NOT IN ('REJECTED', 'CANCELLED');

  -- Le justificatif du diplôme, à part pour que les listes ne le chargent pas.
  CREATE TABLE IF NOT EXISTS application_documents (
    application_id UUID PRIMARY KEY REFERENCES applications (id),
    file_name      TEXT  NOT NULL,
    content_type   TEXT  NOT NULL,
    content        BYTEA NOT NULL,
    uploaded_at    TIMESTAMPTZ NOT NULL DEFAULT now()
  );
`;

/** Diplômes acceptés et niveau d'entrée qu'ils ouvrent. Pas d'entrée en doctorat. */
export const DIPLOMAS = {
  BAC: { label: 'Baccalauréat', level: 'L1' },
  GCE_AL: { label: 'GCE A-Level', level: 'L1' },
  BTS_HND_DUT: { label: 'BTS / HND / DUT', level: 'L3' },
  LICENCE: { label: 'Licence', level: 'M1' },
  MASTER: { label: 'Master', level: 'M2' },
};
/** Séries du Baccalauréat ; toutes sont acceptées dans toutes les filières. */
export const BAC_SERIES = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'TI'];

const MAX_DOCUMENT = 2 * 1024 * 1024;
/** Type annoncé -> premiers octets attendus : on ne se fie pas qu'à ce que dit le navigateur. */
const SIGNATURES = {
  'application/pdf': [0x25, 0x50, 0x44, 0x46],
  'image/jpeg': [0xff, 0xd8, 0xff],
  'image/png': [0x89, 0x50, 0x4e, 0x47],
};

/** L'année universitaire commence en août. */
export function academicYear(now = new Date()) {
  const start = now.getMonth() >= 7 ? now.getFullYear() : now.getFullYear() - 1;
  return `${start}-${start + 1}`;
}

const COLUMNS = `a.*, d.file_name AS document_name, d.content_type AS document_type`;
const FROM = `applications a LEFT JOIN application_documents d ON d.application_id = a.id`;

const view = (a) => ({
  id: a.id, studentId: a.student_id, studentEmail: a.student_email, fullName: a.full_name,
  firstName: a.first_name, lastName: a.last_name, nationalId: a.national_id, phone: a.phone,
  diploma: a.diploma, diplomaSeries: a.diploma_series, lastDiploma: a.last_diploma,
  document: a.document_name ? { fileName: a.document_name, contentType: a.document_type } : null,
  fieldId: a.field_id, fieldName: a.field_name, levelId: a.level_id, levelCode: a.level_code,
  academicYear: a.academic_year, status: a.status, matricule: a.matricule, reason: a.reason, createdAt: a.created_at,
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

/** Décision de l'administration sur un dossier transmis. */
async function decide(db, id, work) {
  return db.tx(async (query) => {
    const [a] = await query('SELECT * FROM applications WHERE id = $1 FOR UPDATE', [id]);
    if (!a) throw new HttpError(404, 'ENROLLMENT_NOT_FOUND', 'Application not found');
    if (a.status !== 'SUBMITTED') throw new HttpError(409, 'ALREADY_DECIDED', 'This application was already processed');
    return work(query, a);
  });
}

const isKeyOf = (table) => (v) => typeof v === 'string' && Object.hasOwn(table, v);
const invalid = (field, expected) => new HttpError(400, 'VALIDATION_ERROR', `${field}: ${expected}`);

/** Le justificatif envoyé en base64 : type autorisé, taille, et contenu conforme au type annoncé. */
function readDocument(document) {
  if (!document || typeof document !== 'object') throw invalid('document', 'the diploma certificate is required');
  const contentType = required(document, 'contentType', isKeyOf(SIGNATURES), Object.keys(SIGNATURES).join(' or '));
  const fileName = required(document, 'fileName', isText, 'a non-empty string').trim();
  const data = required(document, 'data', (v) => typeof v === 'string' && v.length > 0, 'base64 content');
  const content = Buffer.from(data, 'base64');
  if (content.length > MAX_DOCUMENT) throw new HttpError(413, 'DOCUMENT_TOO_LARGE', 'The certificate must not exceed 2 MB');
  if (!SIGNATURES[contentType].every((byte, i) => content[i] === byte)) {
    throw invalid('document', `the file is not a valid ${contentType}`);
  }
  return { fileName, contentType, content };
}

/** Le dossier envoyé par le candidat, vérifié. `returning` : réinscription d'un étudiant qui a déjà un matricule. */
function readApplication(body, returning) {
  const text = (field) => required(body, field, isText, 'a non-empty string').trim();
  const diploma = required(body, 'diploma', isKeyOf(DIPLOMAS), Object.keys(DIPLOMAS).join(', '));
  const series = body.diplomaSeries ?? null;
  if (diploma === 'BAC' ? !BAC_SERIES.includes(series) : series !== null) {
    throw invalid('diplomaSeries', diploma === 'BAC' ? BAC_SERIES.join(', ') : 'only for the Baccalauréat');
  }
  const nationalId = required(body, 'nationalId', (v) => typeof v === 'string' && /^[A-Za-z0-9]{6,20}$/.test(v.replace(/[\s-]/g, '')),
    '6 to 20 letters or digits').replace(/[\s-]/g, '').toUpperCase();
  const levelCode = text('levelCode');
  // Une première inscription entre au niveau que donne le diplôme ; un étudiant qui revient choisit le sien.
  if (!returning && levelCode !== DIPLOMAS[diploma].level) {
    throw new HttpError(409, 'LEVEL_NOT_ALLOWED', `A ${DIPLOMAS[diploma].label} gives access to ${DIPLOMAS[diploma].level}`);
  }
  const [firstName, lastName] = [text('firstName'), text('lastName')];
  return {
    firstName, lastName, fullName: `${firstName} ${lastName}`, nationalId, phone: text('phone'), diploma,
    diplomaSeries: series, lastDiploma: series ? `${DIPLOMAS[diploma].label} ${series}` : DIPLOMAS[diploma].label,
    fieldId: required(body, 'fieldId', isUuid, 'a UUID'), fieldName: text('fieldName'),
    levelId: required(body, 'levelId', isUuid, 'a UUID'), levelCode,
    document: returning && !body.document ? null : readDocument(body.document),
  };
}

function routes(app, db) {
  app.post('/api/enrollments', auth('STUDENT'), async (req, res) => {
    const created = await db.tx(async (query) => {
      const open = await query(
        `SELECT 1 FROM applications WHERE student_id = $1 AND academic_year = $2 AND status NOT IN ('REJECTED', 'CANCELLED')`,
        [req.user.id, academicYear()]);
      if (open.length) throw new HttpError(409, 'ALREADY_APPLIED', 'You already have an application for this year');
      const [known] = await query(
        'SELECT 1 FROM applications WHERE student_id = $1 AND matricule IS NOT NULL LIMIT 1', [req.user.id]);
      const d = readApplication(req.body ?? {}, !!known);
      const taken = await query(
        `SELECT 1 FROM applications WHERE national_id = $1 AND academic_year = $2 AND status NOT IN ('REJECTED', 'CANCELLED')`,
        [d.nationalId, academicYear()]);
      if (taken.length) throw new HttpError(409, 'NATIONAL_ID_TAKEN', 'An application already uses this national ID');
      // Un nouveau candidat attend ses frais d'étude de dossier ; un étudiant qui se réinscrit est transmis tout de suite.
      const [a] = await query(
        `INSERT INTO applications (id, student_id, student_email, academic_year, status, full_name, first_name, last_name,
                                   national_id, phone, diploma, diploma_series, last_diploma,
                                   field_id, field_name, level_id, level_code)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17) RETURNING *`,
        [randomUUID(), req.user.id, req.user.email, academicYear(), known ? 'SUBMITTED' : 'DRAFT', d.fullName, d.firstName,
          d.lastName, d.nationalId, d.phone, d.diploma, d.diplomaSeries, d.lastDiploma, d.fieldId, d.fieldName, d.levelId,
          d.levelCode]);
      if (d.document) {
        await query('INSERT INTO application_documents (application_id, file_name, content_type, content) VALUES ($1, $2, $3, $4)',
          [a.id, d.document.fileName, d.document.contentType, d.document.content]);
      }
      await publish(query, 'enrollment.created', a);
      return { ...a, document_name: d.document?.fileName, document_type: d.document?.contentType };
    });
    res.status(201).json(view(created));
  });

  app.get('/api/enrollments/mine', auth(), async (req, res) => {
    const rows = await db.query(`SELECT ${COLUMNS} FROM ${FROM} WHERE a.student_id = $1 ORDER BY a.created_at DESC`, [req.user.id]);
    res.json(rows.map(view));
  });

  // Les brouillons (frais d'étude non payés) ne concernent pas encore l'administration.
  app.get('/api/enrollments', auth('ADMIN'), async (req, res) => {
    const rows = await db.query(
      `SELECT ${COLUMNS} FROM ${FROM}
       WHERE ($1::text IS NULL AND a.status <> 'DRAFT') OR a.status = $1 ORDER BY a.created_at DESC LIMIT 500`,
      [req.query.status || null]);
    res.json(rows.map(view));
  });

  app.get('/api/enrollments/:id/document', auth(), async (req, res) => {
    const [row] = await db.query(
      `SELECT d.*, a.student_id FROM application_documents d JOIN applications a ON a.id = d.application_id
       WHERE d.application_id = $1`, [req.params.id]);
    if (!row || (row.student_id !== req.user.id && !req.user.roles.includes('ADMIN'))) {
      throw new HttpError(404, 'DOCUMENT_NOT_FOUND', 'Document not found');
    }
    res.set('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(row.file_name)}`);
    res.set('Cache-Control', 'private, no-store');
    res.type(row.content_type).send(Buffer.from(row.content));
  });

  app.post('/api/enrollments/:id/approve', auth('ADMIN'), async (req, res) => {
    // L'administration peut accorder un autre niveau que celui du diplôme : admission par équivalence (transfert…).
    const levelId = req.body?.levelId ?? null;
    if (levelId !== null && !isUuid(levelId)) throw new HttpError(400, 'VALIDATION_ERROR', 'levelId: a UUID');
    if (levelId !== null && !isText(req.body?.levelCode)) throw new HttpError(400, 'VALIDATION_ERROR', 'levelCode: required with levelId');
    const approved = await decide(db, req.params.id, async (query, a) => {
      // Les libellés de la classe viennent du référentiel consulté par l'administration, pas du candidat.
      const [updated] = await query(
        `UPDATE applications SET status = 'APPROVED', field_name = $2, level_code = $3, level_id = COALESCE($4, level_id)
         WHERE id = $1 RETURNING *`,
        [a.id, req.body?.fieldName || a.field_name, req.body?.levelCode || a.level_code, levelId]);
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

const handlers = {
  'payment.succeeded': async (data, query) => {
    if (data.kind === 'DOSSIER') {
      // Les frais d'étude transmettent le dossier à l'administration.
      const [submitted] = await query(
        `UPDATE applications SET status = 'SUBMITTED' WHERE id = $1 AND status = 'DRAFT' RETURNING *`, [data.enrollmentId]);
      if (submitted) await publish(query, 'enrollment.submitted', submitted);
      return;
    }
    if (data.kind !== 'REGISTRATION') return; // les tranches ne changent rien à l'accès
    // Les frais d'inscription suffisent pour entrer. Un dossier annulé entre-temps reste annulé.
    const [ready] = await query(
      `UPDATE applications SET registration_paid = true WHERE id = $1 AND status = 'APPROVED' RETURNING *`, [data.enrollmentId]);
    if (!ready) return;
    const [enrolled] = await query(`UPDATE applications SET status = 'ENROLLED', matricule = $2 WHERE id = $1 RETURNING *`,
      [ready.id, await matriculeFor(query, ready)]);
    await publish(query, 'enrollment.confirmed', enrolled);
  },
};

// 2 Mo de justificatif font environ 2,7 Mo en base64.
export const enrollment = { name: 'enrollment-service', port: 8084, schema, routes, handlers, bodyLimit: '3mb' };
