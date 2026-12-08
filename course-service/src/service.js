// course-service : le catalogue des cours, leur enseignant et leur performance.
// Publie course.created / course.updated ; consomme grade.published.
import { auth, emit, HttpError, isCount, isText, isUuid, randomUUID, required } from 'campus-kit';

const schema = `
  CREATE TABLE IF NOT EXISTS courses (
    id            UUID PRIMARY KEY,
    code          TEXT NOT NULL UNIQUE,
    title         TEXT NOT NULL,
    description   TEXT NOT NULL DEFAULT '',
    capacity      INT  NOT NULL CHECK (capacity > 0),
    fee           INT  NOT NULL CHECK (fee >= 0),
    teacher_id    UUID,
    teacher_email TEXT,
    status        TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'CLOSED')),
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
  );
  CREATE TABLE IF NOT EXISTS course_grades (
    course_id  UUID NOT NULL,
    student_id UUID NOT NULL,
    score      REAL NOT NULL,
    PRIMARY KEY (course_id, student_id)
  );
`;

const view = (c) => ({
  id: c.id, code: c.code, title: c.title, description: c.description, capacity: c.capacity, fee: c.fee,
  teacherId: c.teacher_id, teacherEmail: c.teacher_email, status: c.status,
});

const event = (c) => ({
  courseId: c.id, code: c.code, title: c.title, capacity: c.capacity, fee: c.fee,
  teacherId: c.teacher_id, teacherEmail: c.teacher_email, status: c.status,
});

function input(body) {
  const capacity = required(body, 'capacity', (v) => isCount(v) && v > 0, 'a positive integer');
  const teacherId = body.teacherId || null;
  if (teacherId && !isUuid(teacherId)) throw new HttpError(400, 'VALIDATION_ERROR', 'teacherId: a UUID');
  const status = body.status ?? 'OPEN';
  if (!['OPEN', 'CLOSED'].includes(status)) throw new HttpError(400, 'VALIDATION_ERROR', 'status: OPEN or CLOSED');
  return [
    required(body, 'code', isText, 'a non-empty string').trim().toUpperCase(),
    required(body, 'title', isText, 'a non-empty string').trim(),
    String(body.description ?? '').slice(0, 1000),
    capacity,
    required(body, 'fee', isCount, 'a positive integer or zero'),
    teacherId,
    teacherId ? (body.teacherEmail ?? null) : null,
    status,
  ];
}

async function find(db, id) {
  const [course] = await db.query('SELECT * FROM courses WHERE id = $1', [id]);
  if (!course) throw new HttpError(404, 'COURSE_NOT_FOUND', 'Course not found');
  return course;
}

function routes(app, db) {
  app.get('/api/courses', auth(), async (req, res) => {
    const mine = req.query.mine === 'true';
    const rows = await db.query(
      `SELECT * FROM courses ${mine ? 'WHERE teacher_id = $1' : ''} ORDER BY code`, mine ? [req.user.id] : []);
    res.json(rows.map(view));
  });

  app.get('/api/courses/:id', auth(), async (req, res) => res.json(view(await find(db, req.params.id))));

  app.post('/api/courses', auth('ADMIN'), async (req, res) => {
    const values = input(req.body);
    const course = await db.tx(async (query) => {
      const [created] = await query(
        `INSERT INTO courses (code, title, description, capacity, fee, teacher_id, teacher_email, status, id)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING *`, [...values, randomUUID()]);
      await emit(query, 'course.created', event(created));
      return created;
    });
    res.status(201).json(view(course));
  });

  app.put('/api/courses/:id', auth('ADMIN'), async (req, res) => {
    const values = input(req.body);
    await find(db, req.params.id);
    const course = await db.tx(async (query) => {
      const [updated] = await query(
        `UPDATE courses SET code = $1, title = $2, description = $3, capacity = $4, fee = $5,
         teacher_id = $6, teacher_email = $7, status = $8 WHERE id = $9 RETURNING *`, [...values, req.params.id]);
      await emit(query, 'course.updated', event(updated));
      return updated;
    });
    res.json(view(course));
  });

  app.get('/api/courses/:id/performance', auth('ADMIN', 'LECTURER'), async (req, res) => {
    const course = await find(db, req.params.id);
    if (!req.user.roles.includes('ADMIN') && course.teacher_id !== req.user.id) {
      throw new HttpError(403, 'FORBIDDEN', 'You do not teach this course');
    }
    const [stats] = await db.query(
      `SELECT count(*)::int AS graded, avg(score)::float AS average,
              count(*) FILTER (WHERE score >= 10)::int AS passed
       FROM course_grades WHERE course_id = $1`, [course.id]);
    res.json({
      courseId: course.id,
      graded: stats.graded,
      average: stats.average === null ? null : Math.round(stats.average * 100) / 100,
      successRate: stats.graded ? Math.round((stats.passed / stats.graded) * 100) : null,
    });
  });
}

const handlers = {
  'grade.published': async (data, query) => {
    await query(
      `INSERT INTO course_grades (course_id, student_id, score) VALUES ($1, $2, $3)
       ON CONFLICT (course_id, student_id) DO UPDATE SET score = EXCLUDED.score`,
      [data.courseId, data.studentId, data.score]);
  },
};

export const course = { name: 'course-service', port: 8082, schema, routes, handlers };
