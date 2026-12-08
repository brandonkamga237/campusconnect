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

const classe = (d) => `${d.fieldName} ${d.levelCode}`;
const fcfa = (amount) => `${amount.toLocaleString('fr-FR')} FCFA`;
const ASSESSMENTS = { CC: 'Contrôle continu', EXAM: 'Session normale' };
const day = (iso) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });

// type d'événement -> [titre, message, envoyer aussi un email]
const MESSAGES = {
  'user.registered': () => ['Bienvenue sur CampusConnect', 'Votre compte a été créé.', false],
  // Un nouveau candidat doit encore payer les frais d'étude ; un étudiant qui se réinscrit est déjà transmis.
  'enrollment.created': (d) => (d.status === 'DRAFT'
    ? ['Dossier enregistré', `Réglez les frais d’étude de dossier pour transmettre votre demande en ${classe(d)}.`, false]
    : ['Dossier reçu', `Votre demande d’inscription en ${classe(d)} est à l’étude.`, false]),
  'enrollment.submitted': (d) => ['Dossier transmis', `Votre demande d’inscription en ${classe(d)} est à l’étude.`, true],
  'enrollment.approved': (d) => ['Dossier validé',
    `Réglez les frais d’inscription pour entrer en ${classe(d)}. La pension se règle ensuite en deux tranches.`, true],
  'enrollment.rejected': (d) => ['Dossier refusé', `Votre demande en ${classe(d)} n’est pas retenue : ${d.reason}.`, true],
  'enrollment.confirmed': (d) => ['Inscription confirmée', `Vous êtes inscrit en ${classe(d)} pour ${d.academicYear}. Votre matricule : ${d.matricule}.`, true],
  'enrollment.cancelled': (d) => ['Inscription annulée', `Votre inscription en ${classe(d)} est annulée.`, true],
  'payment.succeeded': (d) => ['Paiement reçu', `${d.label} : ${fcfa(d.amount)}. Référence ${d.reference}.`, true],
  'payment.overdue': (d) => ['Échéance dépassée', `${d.label} (${fcfa(d.amount)}) était à régler avant le ${day(d.dueDate)}.`, true],
  'grade.published': (d) => ['Nouvelle note', `${ASSESSMENTS[d.assessment]} : ${d.score}/20 en « ${d.courseTitle} ».`, true],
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
