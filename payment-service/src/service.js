// payment-service : les frais d'inscription et la pension en deux tranches. Les factures naissent quand
// l'administration valide un dossier (enrollment.approved) ; chaque paiement (simulé) publie payment.succeeded.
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
    ('REGISTRATION', 'Frais d''inscription', 50000, 1),
    ('TRANCHE_1', '1re tranche de la pension', 100000, 2),
    ('TRANCHE_2', '2e tranche de la pension', 100000, 3)
  ON CONFLICT (kind) DO NOTHING;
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
`;

const ONLINE = ['MOBILE_MONEY', 'CARD'];

const view = (b) => ({
  id: b.id, enrollmentId: b.enrollment_id, studentId: b.student_id, studentEmail: b.student_email,
  studentName: b.student_name, kind: b.kind, label: b.label, amount: b.amount, status: b.status,
  method: b.method, reference: b.reference, paidAt: b.paid_at,
});

const settings = (db) => db.query('SELECT kind, label, amount FROM fee_settings ORDER BY position');

function routes(app, db) {
  app.get('/api/payments/fees', auth(), async (_req, res) => res.json(await settings(db)));

  // Les nouveaux montants s'appliquent aux dossiers validés ensuite, pas aux factures déjà émises.
  app.put('/api/payments/fees', auth('ADMIN'), async (req, res) => {
    const amounts = ['REGISTRATION', 'TRANCHE_1', 'TRANCHE_2']
      .map((kind) => [kind, required(req.body, kind, (v) => isCount(v) && v > 0, 'a positive amount')]);
    await db.tx(async (query) => {
      for (const [kind, amount] of amounts) await query('UPDATE fee_settings SET amount = $2 WHERE kind = $1', [kind, amount]);
    });
    res.json(await settings(db));
  });

  app.get('/api/payments/mine', auth(), async (req, res) => {
    const rows = await db.query('SELECT * FROM bills WHERE student_id = $1 ORDER BY created_at DESC, position', [req.user.id]);
    res.json(rows.map(view));
  });

  app.get('/api/payments', auth('ADMIN'), async (_req, res) => {
    res.json((await db.query('SELECT * FROM bills ORDER BY created_at DESC, student_name, position LIMIT 1000')).map(view));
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
        `UPDATE bills SET status = 'PAID', method = $2, reference = $3, paid_at = now() WHERE id = $1 RETURNING *`,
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

const handlers = {
  'enrollment.approved': async (data, query) => {
    await query(
      `INSERT INTO bills (id, enrollment_id, student_id, student_email, student_name, kind, label, amount, position)
       SELECT gen_random_uuid(), $1, $2, $3, $4, kind, label, amount, position FROM fee_settings
       ON CONFLICT (enrollment_id, kind) DO NOTHING`,
      [data.enrollmentId, data.studentId, data.studentEmail, data.studentName]);
  },
  'enrollment.cancelled': async (data, query) => {
    await query(
      `UPDATE bills SET status = CASE WHEN status = 'PAID' THEN 'REFUND_DUE' ELSE 'CANCELLED' END
       WHERE enrollment_id = $1 AND status IN ('PENDING', 'PAID')`, [data.enrollmentId]);
  },
};

export const payment = { name: 'payment-service', port: 8085, schema, routes, handlers };
