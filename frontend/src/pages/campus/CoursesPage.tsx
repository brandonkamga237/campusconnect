import { BarChart3, Pencil, Plus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { fieldsApi, levelsApi } from '../../api/academic';
import { authApi } from '../../api/auth';
import { coursesApi, enrollmentsApi, type Course } from '../../api/campus';
import { useAuth } from '../../auth/useAuth';
import { Button, Code, EmptyState, ErrorAlert, IconButton, Loading, Modal, PageHeader, SelectField, TextArea, TextField } from '../../ui';
import { displayName, plural } from '../../ui/format';
import { useAction, useQuery, useTitle } from '../../ui/hooks';
import { Table } from './shared';

export function CoursesPage() {
  const { isAdmin } = useAuth();
  return isAdmin ? <SubjectAdmin /> : <MySubjects />;
}

/** L'étudiant ne choisit rien : il retrouve toutes les matières de sa classe, semestre par semestre. */
function MySubjects() {
  useTitle('Mes matières');
  const { data, error, reload } = useQuery('my-subjects', async () => {
    const mine = (await enrollmentsApi.mine()).find((a) => a.status === 'ENROLLED');
    if (!mine) return { mine, courses: [] };
    return { mine, courses: await coursesApi.list({ fieldId: mine.fieldId, levelId: mine.levelId }) };
  });
  return (
    <>
      <PageHeader title="Mes matières">{data?.mine && `${data.mine.fieldName} · ${data.mine.levelCode} · ${data.mine.academicYear}`}</PageHeader>
      <ErrorAlert error={error} onRetry={reload} />
      {!data && !error && <Loading />}
      {data && data.courses.length === 0 && <EmptyState title="Les matières de votre classe ne sont pas encore publiées" />}
      {([1, 2] as const).map((semester) => {
        const list = data?.courses.filter((c) => c.semester === semester) ?? [];
        if (!list.length) return null;
        return (
          <section key={semester} className="semester">
            <header><h2>Semestre {semester}</h2><p>{list.reduce((sum, c) => sum + c.credits, 0)} crédits</p></header>
            <ul className="subjects">
              {list.map((c) => (
                <li key={c.id}>
                  <p className="subject-code">{c.code}<span>{c.credits} crédits</span></p>
                  <h3>{c.title}</h3>
                  <p className="subject-teacher">{c.teacherEmail ? displayName(c.teacherEmail) : 'Enseignant à confirmer'}</p>
                  {c.description && <p className="subject-text">{c.description}</p>}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </>
  );
}

function SubjectAdmin() {
  useTitle('Matières');
  const [editing, setEditing] = useState<Course | 'new' | null>(null);
  const [viewing, setViewing] = useState<Course | null>(null);
  const [classroom, setClassroom] = useState('');
  const { data, error, reload } = useQuery('subjects', () => coursesApi.list());
  const classes = [...new Set(data?.map((c) => `${c.fieldName} · ${c.levelCode}`))];
  const rows = data?.filter((c) => !classroom || `${c.fieldName} · ${c.levelCode}` === classroom) ?? [];

  return (
    <>
      <PageHeader title="Matières" actions={<Button icon={<Plus />} onClick={() => setEditing('new')}>Ajouter une matière</Button>}>
        Les matières de chaque classe, leurs crédits et leurs enseignants.
      </PageHeader>
      <div className="toolbar">
        <select aria-label="Classe" value={classroom} onChange={(e) => setClassroom(e.target.value)}>
          <option value="">Toutes les classes</option>
          {classes.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <p className="muted">{plural(rows.length, 'matière', true)}</p>
      </div>
      <ErrorAlert error={error} onRetry={reload} />
      {!data && !error && <Loading />}
      {data && rows.length === 0 && <EmptyState title="Aucune matière" />}
      {rows.length > 0 && (
        <Table head={['Code', 'Matière', 'Classe', 'Semestre', 'Crédits', 'Enseignant', '']}>
          {rows.map((c) => (
            <tr key={c.id}>
              <td><Code>{c.code}</Code></td>
              <td><strong>{c.title}</strong></td>
              <td className="nowrap">{c.fieldName} · {c.levelCode}</td>
              <td>{c.semester}</td>
              <td>{c.credits}</td>
              <td>{c.teacherEmail ? displayName(c.teacherEmail) : '—'}</td>
              <td className="row-actions">
                <IconButton label={`Résultats de ${c.code}`} onClick={() => setViewing(c)}><BarChart3 /></IconButton>
                <IconButton label={`Modifier ${c.code}`} onClick={() => setEditing(c)}><Pencil /></IconButton>
              </td>
            </tr>
          ))}
        </Table>
      )}
      {editing && <SubjectForm course={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={reload} />}
      {viewing && <PerformanceModal course={viewing} onClose={() => setViewing(null)} />}
    </>
  );
}

function SubjectForm({ course, onClose, onSaved }: { course: Course | null; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({
    code: course?.code ?? '', title: course?.title ?? '', description: course?.description ?? '',
    fieldId: course?.fieldId ?? '', levelId: course?.levelId ?? '', semester: String(course?.semester ?? 1),
    credits: String(course?.credits ?? 4), teacherId: course?.teacherId ?? '',
  });
  const refs = useQuery('subject-refs', async () => {
    const [fields, levels, lecturers] = await Promise.all([fieldsApi.all(), levelsApi.list(), authApi.users({ role: 'LECTURER', size: 100 })]);
    return { fields, levels, lecturers: lecturers.content };
  });
  const action = useAction();
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value });

  async function submit(event: FormEvent) {
    event.preventDefault();
    const { fields, levels, lecturers } = refs.data!;
    const body = {
      ...form,
      semester: Number(form.semester) as 1 | 2,
      credits: Number(form.credits),
      fieldName: fields.find((f) => f.id === form.fieldId)!.name,
      levelCode: levels.find((l) => l.id === form.levelId)!.code,
      teacherId: form.teacherId || null,
      teacherEmail: lecturers.find((l) => l.id === form.teacherId)?.email ?? null,
    };
    if (await action.run(async () => { await (course ? coursesApi.update(course.id, body) : coursesApi.create(body)); })) {
      onSaved();
      onClose();
    }
  }

  return (
    <Modal title={course ? `Modifier ${course.code}` : 'Ajouter une matière'} onClose={onClose}>
      <form onSubmit={submit}>
        <div className="modal-body">
          <TextField label="Code" required value={form.code} onChange={set('code')} placeholder="INF301" />
          <TextField label="Intitulé" required value={form.title} onChange={set('title')} />
          <SelectField label="Filière" required value={form.fieldId} onChange={set('fieldId')}>
            <option value="">Choisir…</option>
            {refs.data?.fields.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
          </SelectField>
          <SelectField label="Niveau" required value={form.levelId} onChange={set('levelId')}>
            <option value="">Choisir…</option>
            {refs.data?.levels.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </SelectField>
          <SelectField label="Semestre" value={form.semester} onChange={set('semester')}>
            <option value="1">Semestre 1</option>
            <option value="2">Semestre 2</option>
          </SelectField>
          <TextField label="Crédits" type="number" min={1} max={30} required value={form.credits} onChange={set('credits')} />
          <SelectField label="Enseignant" value={form.teacherId} onChange={set('teacherId')} hint="Un enseignant peut recevoir des matières de plusieurs classes">
            <option value="">Non assigné</option>
            {refs.data?.lecturers.map((l) => <option key={l.id} value={l.id}>{displayName(l.email)} ({l.email})</option>)}
          </SelectField>
          <TextArea label="Description" value={form.description} maxLength={1000} onChange={(description) => setForm({ ...form, description })} />
          <ErrorAlert error={refs.error ?? action.error} />
        </div>
        <footer>
          <Button variant="secondary" onClick={onClose}>Annuler</Button>
          <Button type="submit" busy={action.busy} disabled={!refs.data}>Enregistrer</Button>
        </footer>
      </form>
    </Modal>
  );
}

function PerformanceModal({ course, onClose }: { course: Course; onClose: () => void }) {
  const { data, error } = useQuery(course.id, () => coursesApi.performance(course.id));
  return (
    <Modal title={`Résultats · ${course.code}`} onClose={onClose}>
      <div className="modal-body">
        <ErrorAlert error={error} />
        {!data && !error && <Loading />}
        {data && (
          <dl className="role-counts">
            <div><dt>Notes finales</dt><dd>{data.graded}</dd></div>
            <div><dt>Moyenne</dt><dd>{data.average ?? '—'}</dd></div>
            <div><dt>Réussite</dt><dd>{data.successRate === null ? '—' : `${data.successRate} %`}</dd></div>
          </dl>
        )}
      </div>
    </Modal>
  );
}
