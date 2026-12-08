// notification-service : prévient les étudiants. Aucun service ne l'appelle ; il écoute les événements,
// garde une notification consultable dans l'interface et envoie un email (Mailpit en développement).
// SMS et WhatsApp demanderaient un fournisseur payant : ils ne sont pas branchés.
import { auth, HttpError, randomUUID } from 'campus-kit';

const schema = `
  CREATE TABLE IF NOT EXISTS notifications (
    id         UUID PRIMARY KEY,
    user_id    UUID NOT NULL,
    title      TEXT NOT NULL,
    message    TEXT NOT NULL,
    read       BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  );
  CREATE INDEX IF NOT EXISTS ix_notifications_user ON notifications (user_id, created_at DESC);
`;

const view = (n) => ({ id: n.id, title: n.title, message: n.message, read: n.read, createdAt: n.created_at });

// type d'événement -> [titre, message, envoyer aussi un email]
const MESSAGES = {
  'user.registered': () => ['Bienvenue sur CampusConnect', 'Votre compte a été créé.', false],
  'enrollment.created': (d) => ['Inscription enregistrée', d.fee > 0
    ? `Réglez ${d.fee} FCFA pour confirmer votre inscription à « ${d.courseTitle} ».`
    : `Votre inscription à « ${d.courseTitle} » est enregistrée.`, false],
  'enrollment.confirmed': (d) => ['Inscription confirmée', `Vous suivez désormais « ${d.courseTitle} ».`, true],
  'enrollment.cancelled': (d) => ['Inscription annulée', `Votre inscription à « ${d.courseTitle} » est annulée.`, true],
  'payment.succeeded': (d) => ['Paiement reçu', `${d.amount} FCFA pour « ${d.courseTitle} ». Référence ${d.reference}.`, true],
  'grade.published': (d) => ['Nouvelle note', `${d.score}/20 en « ${d.courseTitle} ».`, true],
  'attendance.absence-recorded': (d) => ['Absence signalée', `Absence le ${d.day} en « ${d.courseTitle} ».`, true],
};

export function notificationService(sendMail = async () => {}) {
  const handlers = Object.fromEntries(Object.entries(MESSAGES).map(([type, build]) => [type, async (data, query) => {
    const [title, message, byEmail] = build(data);
    await query('INSERT INTO notifications (id, user_id, title, message) VALUES ($1, $2, $3, $4)',
      [randomUUID(), data.studentId ?? data.userId, title, message]);
    // Après le commit : un serveur SMTP en panne ne fait pas rejouer l'événement.
    return byEmail ? () => sendMail(data.studentEmail, title, message) : undefined;
  }]));

  function routes(app, db) {
    app.get('/api/notifications/mine', auth(), async (req, res) => {
      const rows = await db.query(
        'SELECT * FROM notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 100', [req.user.id]);
      res.json(rows.map(view));
    });

    app.post('/api/notifications/read-all', auth(), async (req, res) => {
      await db.query('UPDATE notifications SET read = true WHERE user_id = $1', [req.user.id]);
      res.status(204).end();
    });

    app.post('/api/notifications/:id/read', auth(), async (req, res) => {
      const [row] = await db.query(
        'UPDATE notifications SET read = true WHERE id = $1 AND user_id = $2 RETURNING id', [req.params.id, req.user.id]);
      if (!row) throw new HttpError(404, 'NOTIFICATION_NOT_FOUND', 'Notification not found');
      res.status(204).end();
    });
  }

  return { name: 'notification-service', port: 8086, schema, routes, handlers };
}
