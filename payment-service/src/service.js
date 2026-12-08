// payment-service : les frais de scolarité. Une facture naît d'enrollment.created ; son paiement (simulé)
// publie payment.succeeded, ce qui confirme l'inscription : une saga sans appel direct entre services.
import { randomBytes } from 'node:crypto';

import { auth, emit, HttpError, randomUUID, required } from 'campus-kit';

const schema = `
  CREATE TABLE IF NOT EXISTS invoices (
    id            UUID PRIMARY KEY,
    enrollment_id UUID NOT NULL UNIQUE,
    student_id    UUID NOT NULL,
    student_email TEXT NOT NULL,
    course_id     UUID NOT NULL,
    course_title  TEXT NOT NULL,
    amount        INT  NOT NULL,
    status        TEXT NOT NULL DEFAULT 'PENDING'
                  CHECK (status IN ('PENDING', 'PAID', 'CANCELLED', 'REFUND_DUE')),
    method        TEXT,
    reference     TEXT,
    paid_at       TIMESTAMPTZ,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
  );
`;

const METHODS = ['MOBILE_MONEY', 'CARD'];

const view = (i) => ({
  id: i.id, enrollmentId: i.enrollment_id, studentEmail: i.student_email, courseTitle: i.course_title,
  amount: i.amount, status: i.status, method: i.method, reference: i.reference, paidAt: i.paid_at,
  createdAt: i.created_at,
});

function routes(app, db) {
  app.get('/api/payments/mine', auth(), async (req, res) => {
    const rows = await db.query('SELECT * FROM invoices WHERE student_id = $1 ORDER BY created_at DESC', [req.user.id]);
    res.json(rows.map(view));
  });

  app.get('/api/payments', auth('ADMIN'), async (_req, res) => {
    res.json((await db.query('SELECT * FROM invoices ORDER BY created_at DESC LIMIT 500')).map(view));
  });

  app.post('/api/payments/:id/pay', auth(), async (req, res) => {
    const method = required(req.body, 'method', (v) => METHODS.includes(v), METHODS.join(' or '));
    const paid = await db.tx(async (query) => {
      const [invoice] = await query('SELECT * FROM invoices WHERE id = $1 FOR UPDATE', [req.params.id]);
      if (!invoice || invoice.student_id !== req.user.id) {
        throw new HttpError(404, 'INVOICE_NOT_FOUND', 'Invoice not found');
      }
      if (invoice.status !== 'PENDING') throw new HttpError(409, 'INVOICE_NOT_PAYABLE', 'This invoice cannot be paid');
      // Passerelle de paiement simulée : aucune somme n'est débitée.
      const [updated] = await query(
        `UPDATE invoices SET status = 'PAID', method = $2, reference = $3, paid_at = now() WHERE id = $1 RETURNING *`,
        [invoice.id, method, `PAY-${randomBytes(4).toString('hex').toUpperCase()}`]);
      await emit(query, 'payment.succeeded', {
        paymentId: updated.id, enrollmentId: updated.enrollment_id, studentId: updated.student_id,
        studentEmail: updated.student_email, courseId: updated.course_id, courseTitle: updated.course_title,
        amount: updated.amount, method, reference: updated.reference,
      });
      return updated;
    });
    res.json(view(paid));
  });
}

const handlers = {
  'enrollment.created': async (data, query) => {
    if (data.fee <= 0) return;
    await query(
      `INSERT INTO invoices (id, enrollment_id, student_id, student_email, course_id, course_title, amount)
       VALUES ($1, $2, $3, $4, $5, $6, $7) ON CONFLICT (enrollment_id) DO NOTHING`,
      [randomUUID(), data.enrollmentId, data.studentId, data.studentEmail, data.courseId, data.courseTitle, data.fee]);
  },
  'enrollment.cancelled': async (data, query) => {
    await query(
      `UPDATE invoices SET status = CASE WHEN status = 'PAID' THEN 'REFUND_DUE' ELSE 'CANCELLED' END
       WHERE enrollment_id = $1 AND status IN ('PENDING', 'PAID')`, [data.enrollmentId]);
  },
};

export const payment = { name: 'payment-service', port: 8085, schema, routes, handlers };
