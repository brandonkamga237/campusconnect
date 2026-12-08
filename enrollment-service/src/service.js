// enrollment-service : inscrire un étudiant à un cours en respectant la capacité.
// Consomme course.* (copie locale des cours) et payment.succeeded ; publie enrollment.created / confirmed / cancelled.
// Il n'appelle jamais course-service : si celui-ci tombe, les inscriptions continuent.
import { auth, emit, HttpError, isUuid, randomUUID, required } from 'campus-kit';

const schema = `
  CREATE TABLE IF NOT EXISTS courses (
    id         UUID PRIMARY KEY,
    code       TEXT NOT NULL,
    title      TEXT NOT NULL,
    capacity   INT  NOT NULL,
    fee        INT  NOT NULL,
    teacher_id UUID,
    status     TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS enrollments (
    id            UUID PRIMARY KEY,
    student_id    UUID NOT NULL,
    student_email TEXT NOT NULL,
    course_id     UUID NOT NULL REFERENCES courses (id),
    status        TEXT NOT NULL CHECK (status IN ('PENDING_PAYMENT', 'CONFIRMED', 'CANCELLED')),
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
  );
  CREATE UNIQUE INDEX IF NOT EXISTS ux_active_enrollment
    ON enrollments (student_id, course_id) WHERE status <> 'CANCELLED';
`;

const SELECT = `SELECT e.*, c.code, c.title, c.fee, c.teacher_id FROM enrollments e JOIN courses c ON c.id = e.course_id`;

const view = (e) => ({
  id: e.id, studentId: e.student_id, studentEmail: e.student_email, courseId: e.course_id,
  courseCode: e.code, courseTitle: e.title, fee: e.fee, status: e.status, createdAt: e.created_at,
});

async function publish(query, type, id) {
  const [e] = await query(`${SELECT} WHERE e.id = $1`, [id]);
  await emit(query, type, {
    enrollmentId: e.id, studentId: e.student_id, studentEmail: e.student_email, courseId: e.course_id,
    courseCode: e.code, courseTitle: e.title, teacherId: e.teacher_id, fee: e.fee, status: e.status,
  });
  return e;
}

function routes(app, db) {
  app.post('/api/enrollments', auth('STUDENT'), async (req, res) => {
    const courseId = required(req.body, 'courseId', isUuid, 'a UUID');
    const enrollment = await db.tx(async (query) => {
      // FOR UPDATE : deux étudiants ne peuvent pas prendre la dernière place en même temps.
      const [course] = await query('SELECT * FROM courses WHERE id = $1 FOR UPDATE', [courseId]);
      if (!course) throw new HttpError(404, 'COURSE_NOT_FOUND', 'Course not found');
      if (course.status !== 'OPEN') throw new HttpError(409, 'COURSE_CLOSED', 'Enrollment is closed for this course');
      const [{ taken, already }] = await query(
        `SELECT count(*)::int AS taken, count(*) FILTER (WHERE student_id = $2)::int AS already
         FROM enrollments WHERE course_id = $1 AND status <> 'CANCELLED'`, [courseId, req.user.id]);
      if (already) throw new HttpError(409, 'ALREADY_ENROLLED', 'You are already enrolled in this course');
      if (taken >= course.capacity) throw new HttpError(409, 'COURSE_FULL', 'No seat left in this course');

      const id = randomUUID();
      await query('INSERT INTO enrollments (id, student_id, student_email, course_id, status) VALUES ($1, $2, $3, $4, $5)',
        [id, req.user.id, req.user.email, courseId, course.fee > 0 ? 'PENDING_PAYMENT' : 'CONFIRMED']);
      const created = await publish(query, 'enrollment.created', id);
      if (course.fee === 0) await publish(query, 'enrollment.confirmed', id); // cours gratuit : rien à payer
      return created;
    });
    res.status(201).json(view(enrollment));
  });

  app.get('/api/enrollments/mine', auth(), async (req, res) => {
    const rows = await db.query(`${SELECT} WHERE e.student_id = $1 ORDER BY e.created_at DESC`, [req.user.id]);
    res.json(rows.map(view));
  });

  app.get('/api/enrollments/seats', auth(), async (_req, res) => {
    const rows = await db.query(
      `SELECT course_id, count(*)::int AS taken FROM enrollments WHERE status <> 'CANCELLED' GROUP BY course_id`);
    res.json(rows.map((r) => ({ courseId: r.course_id, taken: r.taken })));
  });

  app.get('/api/enrollments', auth('ADMIN', 'LECTURER'), async (req, res) => {
    const courseId = req.query.courseId;
    const own = req.user.roles.includes('ADMIN') ? null : req.user.id;
    const rows = await db.query(
      `${SELECT} WHERE ($1::uuid IS NULL OR e.course_id = $1) AND ($2::uuid IS NULL OR c.teacher_id = $2)
       ORDER BY e.created_at DESC LIMIT 500`, [courseId || null, own]);
    res.json(rows.map(view));
  });

  app.delete('/api/enrollments/:id', auth(), async (req, res) => {
    await db.tx(async (query) => {
      const [e] = await query('SELECT * FROM enrollments WHERE id = $1 FOR UPDATE', [req.params.id]);
      const allowed = e && (e.student_id === req.user.id || req.user.roles.includes('ADMIN'));
      if (!allowed) throw new HttpError(404, 'ENROLLMENT_NOT_FOUND', 'Enrollment not found');
      if (e.status === 'CANCELLED') return;
      await query(`UPDATE enrollments SET status = 'CANCELLED' WHERE id = $1`, [e.id]);
      await publish(query, 'enrollment.cancelled', e.id);
    });
    res.status(204).end();
  });
}

async function saveCourse(data, query) {
  await query(
    `INSERT INTO courses (id, code, title, capacity, fee, teacher_id, status) VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT (id) DO UPDATE SET code = $2, title = $3, capacity = $4, fee = $5, teacher_id = $6, status = $7`,
    [data.courseId, data.code, data.title, data.capacity, data.fee, data.teacherId, data.status]);
}

const handlers = {
  'course.created': saveCourse,
  'course.updated': saveCourse,
  'payment.succeeded': async (data, query) => {
    // Une inscription annulée entre-temps reste annulée.
    const [confirmed] = await query(
      `UPDATE enrollments SET status = 'CONFIRMED' WHERE id = $1 AND status = 'PENDING_PAYMENT' RETURNING id`,
      [data.enrollmentId]);
    if (confirmed) await publish(query, 'enrollment.confirmed', confirmed.id);
  },
};

export const enrollment = { name: 'enrollment-service', port: 8084, schema, routes, handlers };
