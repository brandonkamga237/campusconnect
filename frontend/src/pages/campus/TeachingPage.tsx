import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { attendanceApi, coursesApi, gradesApi, type History, type Person, type Scores } from '../../api/campus';
import { useAuth } from '../../auth/useAuth';
import { useTeacherClasses } from '../../lecturer/classes';
import { Button, EmptyState, ErrorAlert, Loading, Modal, PageHeader, useToast } from '../../ui';
import { formatLongDay } from '../../ui/format';
import { useAction, useQuery, useTitle } from '../../ui/hooks';
import { Table } from './shared';

type Row = Person & Scores & History;

/** Une matière, sa classe, et le suivi de chaque étudiant : notes et assiduité. */
export function TeachingPage() {
  const { isAdmin } = useAuth();
  const { current } = useTeacherClasses();
  const title = isAdmin ? 'Classes et notes' : `Notes et suivi · ${current?.label ?? ''}`;
  useTitle(isAdmin ? title : 'Notes et suivi');
  const [params, setParams] = useSearchParams();
  const all = useQuery('taught', () => coursesApi.list({ mine: !isAdmin }));
  // L'enseignant travaille sur la classe choisie dans la barre latérale.
  const courses = { ...all, data: isAdmin ? all.data : all.data?.filter((c) => current && `${c.fieldId}:${c.levelId}` === current.key) };
  const selected = courses.data?.find((c) => c.id === params.get('matiere')) ?? courses.data?.[0];

  return (
    <>
      <PageHeader title={title}>Contrôle continu (CC) sur 30 %, session normale (SN) sur 70 %. La note finale se calcule seule.</PageHeader>
      <ErrorAlert error={courses.error} onRetry={courses.reload} />
      {!courses.data && !courses.error && <Loading />}
      {courses.data?.length === 0 && <EmptyState title="Aucune matière ne vous est confiée" />}
      {selected && (
        <>
          <div className="toolbar">
            <select aria-label="Matière" value={selected.id} onChange={(e) => setParams({ matiere: e.target.value })}>
              {courses.data?.map((c) => <option key={c.id} value={c.id}>{isAdmin ? `${c.fieldName} ${c.levelCode} · ` : ''}{c.code} · {c.title}</option>)}
            </select>
            <p className="muted">Semestre {selected.semester} · {selected.credits} crédits</p>
          </div>
          <ClassList key={selected.id} courseId={selected.id} />
        </>
      )}
    </>
  );
}

function ClassList({ courseId }: { courseId: string }) {
  const { data, error, reload } = useQuery(`class:${courseId}`, async () => {
    const [marks, attendance] = await Promise.all([gradesApi.ofCourse(courseId), attendanceApi.ofCourse(courseId)]);
    const history = new Map(attendance.map((a) => [a.studentId, a]));
    return marks.map((m): Row => ({ sessions: 0, present: 0, absences: [], ...history.get(m.studentId), ...m }));
  });
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [viewing, setViewing] = useState<Row | null>(null);
  const action = useAction();
  const toast = useToast();

  const field = (row: Row, key: 'ca' | 'exam') => drafts[`${row.studentId}:${key}`] ?? String(row[key] ?? '');
  const changed = Object.keys(drafts).length > 0;
  const save = () => action.run(async () => {
    for (const row of data!) {
      const marks: { ca?: number; exam?: number } = {};
      for (const key of ['ca', 'exam'] as const) {
        const draft = drafts[`${row.studentId}:${key}`];
        if (draft !== undefined && draft !== '') marks[key] = Number(draft);
      }
      if (Object.keys(marks).length) await gradesApi.publish(courseId, row.studentId, marks);
    }
    toast('Notes publiées aux étudiants.');
    setDrafts({});
    reload();
  });
  const input = (row: Row, key: 'ca' | 'exam', label: string) => (
    <input type="number" className="mark" min={0} max={20} step={0.25} aria-label={`${label} de ${row.studentName}`}
      value={field(row, key)} onChange={(e) => setDrafts({ ...drafts, [`${row.studentId}:${key}`]: e.target.value })} />
  );

  return (
    <>
      <ErrorAlert error={error ?? action.error} onRetry={reload} />
      {!data && !error && <Loading />}
      {data?.length === 0 && <EmptyState title="Aucun étudiant inscrit">Les étudiants apparaissent dès que leur inscription est confirmée.</EmptyState>}
      {data && data.length > 0 && (
        <>
          <Table head={['Étudiant', 'CC', 'SN', 'Note finale', 'Présences', '']}>
            {data.map((row) => (
              <tr key={row.studentId}>
                <td><strong>{row.studentName}</strong><br /><small className="muted">{row.studentEmail}</small></td>
                <td>{input(row, 'ca', 'Contrôle continu')}</td>
                <td>{input(row, 'exam', 'Session normale')}</td>
                <td className={row.final !== null && row.final < 10 ? 'fail' : undefined}><strong>{row.final?.toLocaleString('fr-FR') ?? '—'}</strong></td>
                <td className="nowrap">{row.sessions ? `${row.present} / ${row.sessions}` : '—'}</td>
                <td className="row-actions"><Button variant="ghost" onClick={() => setViewing(row)}>Suivi</Button></td>
              </tr>
            ))}
          </Table>
          <div className="roll-bar">
            <p>{data.length} étudiants</p>
            <Button disabled={!changed} busy={action.busy} onClick={() => void save()}>Publier les notes saisies</Button>
          </div>
        </>
      )}
      {viewing && <StudentModal student={viewing} onClose={() => setViewing(null)} />}
    </>
  );
}

function StudentModal({ student, onClose }: { student: Row; onClose: () => void }) {
  return (
    <Modal title={student.studentName} onClose={onClose}>
      <div className="modal-body">
        <p className="muted">{student.studentEmail}</p>
        <dl className="role-counts">
          <div><dt>Contrôle continu</dt><dd>{student.ca ?? '—'}</dd></div>
          <div><dt>Session normale</dt><dd>{student.exam ?? '—'}</dd></div>
          <div><dt>Note finale</dt><dd>{student.final ?? '—'}</dd></div>
        </dl>
        <h3>Assiduité</h3>
        <p>{student.sessions ? `Présent à ${student.present} séances sur ${student.sessions}.` : 'Aucun appel enregistré.'}</p>
        {student.absences.length > 0 && <ul>{student.absences.map((day) => <li key={day}>Absent le {formatLongDay(day)}</li>)}</ul>}
      </div>
    </Modal>
  );
}
