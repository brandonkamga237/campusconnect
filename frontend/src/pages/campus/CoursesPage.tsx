import { BarChart3, Pencil, Plus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { authApi } from '../../api/auth';
import { coursesApi, enrollmentsApi, money, type Course } from '../../api/campus';
import { useAuth } from '../../auth/useAuth';
import { Button, Code, EmptyState, ErrorAlert, IconButton, Loading, Modal, PageHeader, SelectField, TextArea, TextField, useToast } from '../../ui';
import { useAction, useQuery, useTitle } from '../../ui/hooks';
import { Table, Tag } from './shared';
import { displayName } from '../../ui/format';
import { SeatMap } from '../../ui/SeatMap';

export function CoursesPage() {
  const { isAdmin, hasRole, user } = useAuth();
  const lecturer = !isAdmin && hasRole('LECTURER');
  useTitle(lecturer ? 'Mes cours' : 'Cours');
  const toast = useToast();
  const action = useAction();
  const [editing, setEditing] = useState<Course | 'new' | null>(null);
  const [viewing, setViewing] = useState<Course | null>(null);
  const isStudent = !isAdmin && !lecturer;

  const { data, error, reload } = useQuery('courses', async () => {
    const [courses, seats, mine] = await Promise.all([
      coursesApi.list(lecturer), enrollmentsApi.seats(), isStudent ? enrollmentsApi.mine() : Promise.resolve([]),
    ]);
    return {
      courses,
      taken: new Map(seats.map((s) => [s.courseId, s.taken])),
      enrolled: new Set(mine.filter((e) => e.status !== 'CANCELLED').map((e) => e.courseId)),
    };
  });

  const enroll = (course: Course) => action.run(async () => {
    await enrollmentsApi.enroll(course.id);
    toast(course.fee > 0 ? 'Inscription enregistrée : réglez les frais dans « Mes inscriptions ».' : 'Inscription confirmée.');
    reload();
  });

  return (
    <>
      <PageHeader title={lecturer ? 'Mes cours' : 'Cours'} actions={isAdmin && <Button icon={<Plus />} onClick={() => setEditing('new')}>Créer un cours</Button>}>
        {isStudent ? 'Réservez votre place : elle est confirmée dès le paiement.' : lecturer ? 'Les cours que l’administration vous a confiés.' : 'Les cours, leurs enseignants et leurs places.'}
      </PageHeader>
      <ErrorAlert error={error ?? action.error} onRetry={reload} />
      {!data && !error && <Loading />}
      {data?.courses.length === 0 && <EmptyState title="Aucun cours pour le moment" />}
      {isStudent && data && data.courses.length > 0 && (
        <ul className="catalog">
          {data.courses.map((course) => {
            const taken = data.taken.get(course.id) ?? 0;
            const mine = data.enrolled.has(course.id);
            const closed = course.status === 'CLOSED';
            return (
              <li key={course.id} className={mine ? 'is-mine' : undefined}>
                <p className="catalog-code">{course.code}</p>
                <h2>{course.title}</h2>
                <p className="catalog-teacher">{course.teacherEmail ? displayName(course.teacherEmail) : 'Enseignant à confirmer'}</p>
                {course.description && <p className="catalog-text">{course.description}</p>}
                <SeatMap taken={taken} capacity={course.capacity} mine={mine} />
                <footer>
                  <strong>{money(course.fee)}</strong>
                  {mine ? <Tag tone="good">Inscrit</Tag>
                    : <Button disabled={closed || taken >= course.capacity} busy={action.busy} onClick={() => void enroll(course)}>{closed ? 'Fermé' : taken >= course.capacity ? 'Complet' : 'S’inscrire'}</Button>}
                </footer>
              </li>
            );
          })}
        </ul>
      )}
      {!isStudent && data && data.courses.length > 0 && (
        <Table head={['Code', 'Intitulé', 'Enseignant', 'Frais', 'Places', 'État', '']}>
          {data.courses.map((course) => {
            const taken = data.taken.get(course.id) ?? 0;
            const full = taken >= course.capacity;
            const teaches = course.teacherId === user?.id;
            return (
              <tr key={course.id}>
                <td><Code>{course.code}</Code></td>
                <td><strong>{course.title}</strong></td>
                <td>{course.teacherEmail ? displayName(course.teacherEmail) : '—'}</td>
                <td className="nowrap">{money(course.fee)}</td>
                <td className="nowrap">{taken} / {course.capacity}</td>
                <td>{course.status === 'CLOSED' ? <Tag tone="off">Fermé</Tag> : full ? <Tag tone="wait">Complet</Tag> : <Tag tone="good">Ouvert</Tag>}</td>
                <td className="row-actions">
                  {(isAdmin || teaches) && <IconButton label={`Performance de ${course.code}`} onClick={() => setViewing(course)}><BarChart3 /></IconButton>}
                  {isAdmin && <IconButton label={`Modifier ${course.code}`} onClick={() => setEditing(course)}><Pencil /></IconButton>}
                </td>
              </tr>
            );
          })}
        </Table>
      )}
      {editing && <CourseForm course={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={reload} />}
      {viewing && <PerformanceModal course={viewing} onClose={() => setViewing(null)} />}
    </>
  );
}

function CourseForm({ course, onClose, onSaved }: { course: Course | null; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({
    code: course?.code ?? '', title: course?.title ?? '', description: course?.description ?? '',
    capacity: String(course?.capacity ?? 30), fee: String(course?.fee ?? 25000),
    teacherId: course?.teacherId ?? '', status: course?.status ?? 'OPEN',
  });
  const lecturers = useQuery('lecturers', async () => (await authApi.users({ role: 'LECTURER', size: 100 })).content);
  const action = useAction();
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value });

  async function submit(event: FormEvent) {
    event.preventDefault();
    const body = {
      ...form, capacity: Number(form.capacity), fee: Number(form.fee), status: form.status as Course['status'],
      teacherId: form.teacherId || null,
      teacherEmail: lecturers.data?.find((l) => l.id === form.teacherId)?.email ?? null,
    };
    if (await action.run(async () => { await (course ? coursesApi.update(course.id, body) : coursesApi.create(body)); })) {
      onSaved();
      onClose();
    }
  }

  return (
    <Modal title={course ? `Modifier ${course.code}` : 'Créer un cours'} onClose={onClose}>
      <form onSubmit={submit}>
        <div className="modal-body">
          <TextField label="Code" required value={form.code} onChange={set('code')} placeholder="INF301" />
          <TextField label="Intitulé" required value={form.title} onChange={set('title')} />
          <TextArea label="Description" value={form.description} maxLength={1000} onChange={(description) => setForm({ ...form, description })} />
          <TextField label="Capacité" type="number" min={1} required value={form.capacity} onChange={set('capacity')} />
          <TextField label="Frais (FCFA)" type="number" min={0} required value={form.fee} onChange={set('fee')} hint="0 : inscription confirmée sans paiement" />
          <SelectField label="Enseignant" value={form.teacherId} onChange={set('teacherId')} hint="Les comptes enseignants du campus">
            <option value="">Non assigné</option>
            {lecturers.data?.map((l) => <option key={l.id} value={l.id}>{displayName(l.email)} ({l.email})</option>)}
          </SelectField>
          <SelectField label="Inscriptions" value={form.status} onChange={set('status')}>
            <option value="OPEN">Ouvertes</option>
            <option value="CLOSED">Fermées</option>
          </SelectField>
          <ErrorAlert error={action.error} />
        </div>
        <footer>
          <Button variant="secondary" onClick={onClose}>Annuler</Button>
          <Button type="submit" busy={action.busy}>Enregistrer</Button>
        </footer>
      </form>
    </Modal>
  );
}

function PerformanceModal({ course, onClose }: { course: Course; onClose: () => void }) {
  const { data, error } = useQuery(course.id, () => coursesApi.performance(course.id));
  return (
    <Modal title={`Performance · ${course.code}`} onClose={onClose}>
      <div className="modal-body">
        <ErrorAlert error={error} />
        {!data && !error && <Loading />}
        {data && (
          <dl className="role-counts">
            <div><dt>Notes</dt><dd>{data.graded}</dd></div>
            <div><dt>Moyenne</dt><dd>{data.average ?? '—'}</dd></div>
            <div><dt>Réussite</dt><dd>{data.successRate === null ? '—' : `${data.successRate} %`}</dd></div>
          </dl>
        )}
      </div>
    </Modal>
  );
}
