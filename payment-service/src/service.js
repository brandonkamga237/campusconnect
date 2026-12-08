// payment-service : les frais d'étude de dossier, d'inscription et la pension en deux tranches. La facture des frais
// d'étude naît avec le dossier (enrollment.created), les autres quand l'administration le valide (enrollment.approved).
// Chaque paiement (simulé) publie payment.succeeded ; une tranche impayée après son échéance publie payment.overdue.
// Délai de grâce : une tranche n'est due qu'à son échéance ET au moins 30 jours après l'inscription confirmée.
import { randomBytes } from 'node:crypto';

import { auth, emit, HttpError, isCount, required } from 'campus-kit';

const schema = `
  CREATE TABLE IF NOT EXISTS fee_settings (
    kind     TEXT PRIMARY KEY,
    label    TEXT NOT NULL,
    amount   INT  NOT NULL CHECK (amount > 0),
    position INT  NOT NULL
  );
  INSERT INTO fee_settings (kind, label, amount, position) VALUES
    ('DOSSIER', 'Frais d''étude de dossier', 2000, 0),
    ('REGISTRATION', 'Frais d''inscription', 50000, 1),
    ('TRANCHE_1', '1re tranche de la pension', 100000, 2),
    ('TRANCHE_2', '2e tranche de la pension', 100000, 3)
  ON CONFLICT (kind) DO NOTHING;
  -- Échéance des tranches, fixée par l'administration pour l'année en cours.
  ALTER TABLE fee_settings ADD COLUMN IF NOT EXISTS due_date DATE;
  CREATE TABLE IF NOT EXISTS bills (
    id            UUID PRIMARY KEY,
    enrollment_id UUID NOT NULL,
    student_id    UUID NOT NULL,
    student_email TEXT NOT NULL,
    student_name  TEXT NOT NULL,
    kind          TEXT NOT NULL,
    label         TEXT NOT NULL,
    amount        INT  NOT NULL,
    position      INT  NOT NULL,
    status        TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'PAID', 'CANCELLED', 'REFUND_DUE')),
    method        TEXT,
    reference     TEXT,
    paid_at       TIMESTAMPTZ,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (enrollment_id, kind)
  );
  ALTER TABLE bills ADD COLUMN IF NOT EXISTS due_date DATE;
  -- Rappel de retard déjà envoyé : un seul par échéance.
  ALTER TABLE bills ADD COLUMN IF NOT EXISTS reminded_at TIMESTAMPTZ;
  -- Fin du délai de grâce, fixée quand l'inscription est confirmée (nulle avant).
  ALTER TABLE bills ADD COLUMN IF NOT EXISTS grace_until DATE;
`;

const ONLINE = ['MOBILE_MONEY', 'CARD'];
const KINDS = ['DOSSIER', 'REGISTRATION', 'TRANCHE_1', 'TRANCHE_2'];
/** Seules les tranches ont une échéance : les autres frais conditionnent une étape et se paient quand on veut. */
const WITH_DUE_DATE = ['TRANCHE_1', 'TRANCHE_2'];

export const GRACE_DAYS = 30;
/**
 * Échéance réelle d'une facture : celle fixée par l'administration, repoussée à la fin du délai de grâce.
 * Tant que l'inscription n'est pas confirmée, le délai court encore à partir d'aujourd'hui : jamais de retard.
 */
// (GREATEST ignore les NULL : sans échéance fixée, il n'y a pas d'échéance du tout.)
const DUE = `CASE WHEN due_date IS NOT NULL THEN GREATEST(due_date, COALESCE(grace_until, CURRENT_DATE + ${GRACE_DAYS})) END`;
// Les dates en texte (AAAA-MM-JJ) : un DATE converti en Date JavaScript dépendrait du fuseau horaire.
const BILL = `*, to_char(${DUE}, 'YYYY-MM-DD') AS due_day, COALESCE(status = 'PENDING' AND ${DUE} < CURRENT_DATE, false) AS overdue`;
// Les factures d'un même dossier ensemble, le dossier le plus récent d'abord, puis dans l'ordre des versements.
const BY_FILE = 'min(created_at) OVER (PARTITION BY enrollment_id) DESC, enrollment_id, position';

const view = (b) => ({
  id: b.id, enrollmentId: b.enrollment_id, studentId: b.student_id, studentEmail: b.student_email,
  studentName: b.student_name, kind: b.kind, label: b.label, amount: b.amount, status: b.status,
  method: b.method, reference: b.reference, paidAt: b.paid_at, dueDate: b.due_day, overdue: b.overdue,
});

const settings = (db) => db.query(
  `SELECT kind, label, amount, to_char(due_date, 'YYYY-MM-DD') AS "dueDate" FROM fee_settings ORDER BY position`);

const isDay = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

function routes(app, db) {
  app.get('/api/payments/fees', auth(), async (_req, res) => res.json(await settings(db)));

  // Les nouveaux montants s'appliquent aux factures émises ensuite ; une nouvelle échéance, aussi aux tranches impayées.
  app.put('/api/payments/fees', auth('ADMIN'), async (req, res) => {
    const amounts = KINDS.map((kind) => [kind, required(req.body, kind, (v) => isCount(v) && v > 0, 'a positive amount')]);
    const given = req.body.dueDates ?? {};
    const dueDates = WITH_DUE_DATE.map((kind) => {
      const day = given[kind] ?? null;
      if (day !== null && !isDay(day)) throw new HttpError(400, 'VALIDATION_ERROR', `dueDates.${kind}: a date (YYYY-MM-DD)`);
      return [kind, day];
    });
    const [first, second] = dueDates.map(([, day]) => day);
    if (first && second && second < first) {
      throw new HttpError(400, 'DUE_DATES_ORDER', 'The second instalment cannot fall due before the first');
    }
    await db.tx(async (query) => {
      for (const [kind, amount] of amounts) await query('UPDATE fee_settings SET amount = $2 WHERE kind = $1', [kind, amount]);
      for (const [kind, day] of dueDates) {
        const [old] = await query(`SELECT to_char(due_date, 'YYYY-MM-DD') AS day FROM fee_settings WHERE kind = $1`, [kind]);
        if (old.day === day) continue;
        await query('UPDATE fee_settings SET due_date = $2 WHERE kind = $1', [kind, day]);
        // Nouvelle échéance : nouveau rappel possible si elle est dépassée à son tour.
        await query(`UPDATE bills SET due_date = $2, reminded_at = NULL WHERE kind = $1 AND status = 'PENDING'`, [kind, day]);
      }
    });
    res.json(await settings(db));
  });

  app.get('/api/payments/mine', auth(), async (req, res) => {
    const rows = await db.query(`SELECT ${BILL} FROM bills WHERE student_id = $1 ORDER BY ${BY_FILE}`, [req.user.id]);
    res.json(rows.map(view));
  });

  app.get('/api/payments', auth('ADMIN'), async (_req, res) => {
    res.json((await db.query(`SELECT ${BILL} FROM bills ORDER BY ${BY_FILE} LIMIT 1000`)).map(view));
  });

  // L'étudiant paie en ligne ; l'administration enregistre un paiement reçu au guichet.
  app.post('/api/payments/:id/pay', auth(), async (req, res) => {
    const admin = req.user.roles.includes('ADMIN');
    const methods = admin ? ['CASH', ...ONLINE] : ONLINE;
    const method = required(req.body, 'method', (v) => methods.includes(v), methods.join(' or '));
    const paid = await db.tx(async (query) => {
      const [bill] = await query('SELECT * FROM bills WHERE id = $1 FOR UPDATE', [req.params.id]);
      if (!bill || (bill.student_id !== req.user.id && !admin)) {
        throw new HttpError(404, 'INVOICE_NOT_FOUND', 'Invoice not found');
      }
      if (bill.status !== 'PENDING') throw new HttpError(409, 'INVOICE_NOT_PAYABLE', 'This invoice cannot be paid');
      if (bill.kind === 'TRANCHE_2') {
        const [first] = await query(
          `SELECT status FROM bills WHERE enrollment_id = $1 AND kind = 'TRANCHE_1'`, [bill.enrollment_id]);
        if (first?.status !== 'PAID') throw new HttpError(409, 'PREVIOUS_TRANCHE_UNPAID', 'Pay the first instalment first');
      }
      // Passerelle de paiement simulée : aucune somme n'est débitée.
      const [updated] = await query(
        `UPDATE bills SET status = 'PAID', method = $2, reference = $3, paid_at = now() WHERE id = $1 RETURNING ${BILL}`,
        [bill.id, method, `PAY-${randomBytes(4).toString('hex').toUpperCase()}`]);
      await emit(query, 'payment.succeeded', {
        paymentId: updated.id, enrollmentId: updated.enrollment_id, studentId: updated.student_id,
        studentEmail: updated.student_email, kind: updated.kind, label: updated.label, amount: updated.amount,
        method, reference: updated.reference,
      });
      return updated;
    });
    res.json(view(paid));
  });
}

/** Émet un rappel pour chaque tranche échue et impayée, une seule fois par échéance. */
export function remindOverdue(db) {
  return db.tx(async (query) => {
    // Le verrou de la ligne départage deux instances : la seconde ne retrouve plus reminded_at nul.
    const late = await query(
      `UPDATE bills SET reminded_at = now()
       WHERE status = 'PENDING' AND ${DUE} < CURRENT_DATE AND reminded_at IS NULL RETURNING ${BILL}`);
    for (const b of late) {
      await emit(query, 'payment.overdue', {
        invoiceId: b.id, enrollmentId: b.enrollment_id, studentId: b.student_id, studentEmail: b.student_email,
        studentName: b.student_name, kind: b.kind, label: b.label, amount: b.amount, dueDate: b.due_day,
      });
    }
    return late.length;
  });
}

/** Crée les factures d'un dossier pour les frais choisis, au tarif et à l'échéance du moment. */
const billFor = (query, data, kinds) => query(
  `INSERT INTO bills (id, enrollment_id, student_id, student_email, student_name, kind, label, amount, position, due_date)
   SELECT gen_random_uuid(), $1, $2, $3, $4, kind, label, amount, position, due_date FROM fee_settings
   WHERE kind = ANY($5)
   ON CONFLICT (enrollment_id, kind) DO NOTHING`,
  [data.enrollmentId, data.studentId, data.studentEmail, data.studentName, kinds]);

const handlers = {
  // Un brouillon attend ses frais d'étude ; un étudiant qui se réinscrit ne les paie pas.
  'enrollment.created': async (data, query) => {
    if (data.status === 'DRAFT') await billFor(query, data, ['DOSSIER']);
  },
  'enrollment.approved': async (data, query) => {
    await billFor(query, data, ['REGISTRATION', 'TRANCHE_1', 'TRANCHE_2']);
  },
  // Le délai de grâce part du jour où l'étudiant entre sur le campus.
  'enrollment.confirmed': async (data, query) => {
    await query(`UPDATE bills SET grace_until = CURRENT_DATE + ${GRACE_DAYS} WHERE enrollment_id = $1 AND grace_until IS NULL`,
      [data.enrollmentId]);
  },
  // Les frais d'étude de dossier ne sont jamais remboursés : le dossier a bien été étudié.
  'enrollment.cancelled': async (data, query) => {
    await query(
      `UPDATE bills SET status = CASE WHEN status = 'PAID' THEN 'REFUND_DUE' ELSE 'CANCELLED' END
       WHERE enrollment_id = $1 AND (status = 'PENDING' OR (status = 'PAID' AND kind <> 'DOSSIER'))`, [data.enrollmentId]);
  },
};

export const payment = {
  name: 'payment-service', port: 8085, schema, routes, handlers,
  tasks: [{ every: 60 * 1000, run: remindOverdue }], // requête légère : un retard est signalé dans la minute
};
