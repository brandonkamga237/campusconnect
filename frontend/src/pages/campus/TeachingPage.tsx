import { useState } from 'react';
import { attendanceApi, coursesApi, gradesApi } from '../../api/campus';
import { useAuth } from '../../auth/useAuth';
import { Button, EmptyState, ErrorAlert, Loading, PageHeader, useToast } from '../../ui';
import { displayName } from '../../ui/format';
import { useAction, useQuery, useTitle } from '../../ui/hooks';
import { Table } from './shared';

const today = () => new Date().toISOString().slice(0, 10);

export function TeachingPage() {
  useTitle('Notes et présences');
  const { isAdmin } = useAuth();
  const courses = useQuery('taught', () => coursesApi.list(!isAdmin));
  const [courseId, setCourseId] = useState('');
  const [tab, setTab] = useState<'grades' | 'attendance'>('grades');
  const selected = courseId || courses.data?.[0]?.id || '';

  return (
    <>
      <PageHeader title="Notes et présences">Choisissez un cours, puis saisissez les notes ou faites l’appel.</PageHeader>
      <ErrorAlert error={courses.error} onRetry={courses.reload} />
      {courses.data?.length === 0 && <EmptyState title="Aucun cours ne vous est assigné" />}
      {selected && (
        <>
          <div className="toolbar">
            <select aria-label="Cours" value={selected} onChange={(e) => setCourseId(e.target.value)}>
              {courses.data?.map((c) => <option key={c.id} value={c.id}>{c.code} · {c.title}</option>)}
            </select>
            <div className="segmented">
              <button type="button" aria-pressed={tab === 'grades'} onClick={() => setTab('grades')}>Notes</button>
              <button type="button" aria-pressed={tab === 'attendance'} onClick={() => setTab('attendance')}>Appel</button>
            </div>
          </div>
          {tab === 'grades' ? <Grades key={selected} courseId={selected} /> : <RollCall key={selected} courseId={selected} />}
        </>
      )}
    </>
  );
}

const nobody = <EmptyState title="Aucun étudiant confirmé">Les étudiants apparaissent dès que leur inscription est confirmée.</EmptyState>;

function Grades({ courseId }: { courseId: string }) {
  const { data, error, reload } = useQuery(courseId, () => gradesApi.ofCourse(courseId));
  const [scores, setScores] = useState<Record<string, string>>({});
  const action = useAction();
  const toast = useToast();
  const publish = (studentId: string) => action.run(async () => {
    await gradesApi.publish(courseId, studentId, Number(scores[studentId]));
    toast('Note publiée.');
    reload();
  });
  return (
    <>
      <ErrorAlert error={error ?? action.error} onRetry={reload} />
      {!data && !error && <Loading />}
      {data?.length === 0 && nobody}
      {data && data.length > 0 && (
        <Table head={['Étudiant', 'Note sur 20', '']}>
          {data.map((s) => (
            <tr key={s.studentId}>
              <td><strong>{displayName(s.studentEmail)}</strong><br /><small className="muted">{s.studentEmail}</small></td>
              <td><input type="number" min={0} max={20} step={0.25} aria-label={`Note de ${s.studentEmail}`}
                value={scores[s.studentId] ?? s.score ?? ''} onChange={(e) => setScores({ ...scores, [s.studentId]: e.target.value })} /></td>
              <td className="row-actions"><Button variant="secondary" disabled={!scores[s.studentId]} busy={action.busy} onClick={() => void publish(s.studentId)}>Publier</Button></td>
            </tr>
          ))}
        </Table>
      )}
    </>
  );
}

function RollCall({ courseId }: { courseId: string }) {
  const [day, setDay] = useState(today());
  const { data, error, reload } = useQuery(`${courseId}:${day}`, () => attendanceApi.sheet(courseId, day));
  const [absent, setAbsent] = useState<Record<string, boolean>>({});
  const action = useAction();
  const toast = useToast();
  const isAbsent = (s: { studentId: string; present: boolean | null }) => absent[s.studentId] ?? s.present === false;
  const save = () => action.run(async () => {
    await attendanceApi.save(courseId, day, data!.map((s) => ({ studentId: s.studentId, present: !isAbsent(s) })));
    toast('Appel enregistré.');
    reload();
  });
  return (
    <>
      <div className="toolbar">
        <input type="date" aria-label="Date de l’appel" value={day} max={today()} onChange={(e) => { setDay(e.target.value); setAbsent({}); }} />
        <Button disabled={!data?.length} busy={action.busy} onClick={() => void save()}>Enregistrer l’appel</Button>
      </div>
      <ErrorAlert error={error ?? action.error} onRetry={reload} />
      {!data && !error && <Loading />}
      {data?.length === 0 && nobody}
      {data && data.length > 0 && (
        <Table head={['Étudiant', 'Absent']}>
          {data.map((s) => (
            <tr key={s.studentId}>
              <td><strong>{displayName(s.studentEmail)}</strong><br /><small className="muted">{s.studentEmail}</small></td>
              <td><input type="checkbox" aria-label={`${s.studentEmail} absent`} checked={isAbsent(s)} onChange={(e) => setAbsent({ ...absent, [s.studentId]: e.target.checked })} /></td>
            </tr>
          ))}
        </Table>
      )}
    </>
  );
}
