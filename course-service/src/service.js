// course-service : les matières. Chacune appartient à une classe (filière + niveau), pèse un nombre de crédits,
// se donne au semestre 1 ou 2 et a un enseignant. Publie course.created / course.updated ; consomme grade.published.
import { auth, emit, HttpError, isText, isUuid, randomUUID, required } from 'campus-kit';

const schema = `
  CREATE TABLE IF NOT EXISTS subjects (
    id            UUID PRIMARY KEY,
    code          TEXT NOT NULL UNIQUE,
    title         TEXT NOT NULL,
    description   TEXT NOT NULL DEFAULT '',
    credits       INT  NOT NULL CHECK (credits BETWEEN 1 AND 30),
    semester      INT  NOT NULL CHECK (semester IN (1, 2)),
    field_id      UUID NOT NULL,
    field_name    TEXT NOT NULL,
    level_id      UUID NOT NULL,
    level_code    TEXT NOT NULL,
    teacher_id    UUID,
    teacher_email TEXT,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
  );
  CREATE TABLE IF NOT EXISTS subject_results (
    course_id  UUID NOT NULL,
    student_id UUID NOT NULL,
    score      REAL NOT NULL,
    PRIMARY KEY (course_id, student_id)
  );
`;

const view = (c) => ({
  id: c.id, code: c.code, title: c.title, description: c.description, credits: c.credits, semester: c.semester,
  fieldId: c.field_id, fieldName: c.field_name, levelId: c.level_id, levelCode: c.level_code,
  teacherId: c.teacher_id, teacherEmail: c.teacher_email,
});

const event = (c) => {
  const { id, description, ...rest } = view(c);
  return { courseId: id, ...rest };
};

function input(body) {
  const teacherId = body.teacherId || null;
  if (teacherId && !isUuid(teacherId)) throw new HttpError(400, 'VALIDATION_ERROR', 'teacherId: a UUID');
  const text = (field) => required(body, field, isText, 'a non-empty string').trim();
  return [
    text('code').toUpperCase(),
    text('title'),
    String(body.description ?? '').slice(0, 1000),
    required(body, 'credits', (v) => Number.isInteger(v) && v >= 1 && v <= 30, 'an integer from 1 to 30'),
    required(body, 'semester', (v) => v === 1 || v === 2, '1 or 2'),
    required(body, 'fieldId', isUuid, 'a UUID'),
    text('fieldName'),
    required(body, 'levelId', isUuid, 'a UUID'),
    text('levelCode'),
    teacherId,
    teacherId ? (body.teacherEmail ?? null) : null,
  ];
}

const COLUMNS = 'code, title, description, credits, semester, field_id, field_name, level_id, level_code, teacher_id, teacher_email';

async function find(db, id) {
  const [course] = await db.query('SELECT * FROM subjects WHERE id = $1', [id]);
  if (!course) throw new HttpError(404, 'COURSE_NOT_FOUND', 'Subject not found');
  return course;
}

function routes(app, db) {
  app.get('/api/courses', auth(), async (req, res) => {
    const { fieldId, levelId } = req.query;
    const teacher = req.query.mine === 'true' ? req.user.id : null;
    const rows = await db.query(
      `SELECT * FROM subjects WHERE ($1::uuid IS NULL OR teacher_id = $1) AND ($2::uuid IS NULL OR field_id = $2)
       AND ($3::uuid IS NULL OR level_id = $3) ORDER BY field_name, level_code, semester, code`,
      [teacher, fieldId || null, levelId || null]);
    res.json(rows.map(view));
  });

  app.get('/api/courses/:id', auth(), async (req, res) => res.json(view(await find(db, req.params.id))));

  app.post('/api/courses', auth('ADMIN'), async (req, res) => {
    const values = input(req.body);
    const course = await db.tx(async (query) => {
      const [created] = await query(
        `INSERT INTO subjects (${COLUMNS}, id) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) RETURNING *`,
        [...values, randomUUID()]);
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
        `UPDATE subjects SET (${COLUMNS}) = ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) WHERE id = $12 RETURNING *`,
        [...values, req.params.id]);
      await emit(query, 'course.updated', event(updated));
      return updated;
    });
    res.json(view(course));
  });

  app.get('/api/courses/:id/performance', auth('ADMIN', 'LECTURER'), async (req, res) => {
    const course = await find(db, req.params.id);
    if (!req.user.roles.includes('ADMIN') && course.teacher_id !== req.user.id) {
      throw new HttpError(403, 'FORBIDDEN', 'You do not teach this subject');
    }
    const [stats] = await db.query(
      `SELECT count(*)::int AS graded, avg(score)::float AS average,
              count(*) FILTER (WHERE score >= 10)::int AS passed
       FROM subject_results WHERE course_id = $1`, [course.id]);
    res.json({
      courseId: course.id,
      graded: stats.graded,
      average: stats.average === null ? null : Math.round(stats.average * 100) / 100,
      successRate: stats.graded ? Math.round((stats.passed / stats.graded) * 100) : null,
    });
  });
}

const handlers = {
  // La performance porte sur la note finale : elle n'existe qu'une fois le contrôle continu et l'examen saisis.
  'grade.published': async (data, query) => {
    if (data.final === null) return;
    await query(
      `INSERT INTO subject_results (course_id, student_id, score) VALUES ($1, $2, $3)
       ON CONFLICT (course_id, student_id) DO UPDATE SET score = EXCLUDED.score`,
      [data.courseId, data.studentId, data.final]);
  },
};

export const course = { name: 'course-service', port: 8082, schema, routes, handlers };
