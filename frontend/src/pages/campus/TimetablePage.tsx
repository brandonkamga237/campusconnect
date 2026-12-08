import { Plus, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { coursesApi, timetableApi } from '../../api/campus';
import { useAuth } from '../../auth/useAuth';
import { Button, Code, EmptyState, ErrorAlert, IconButton, Loading, Modal, PageHeader, SelectField, TextField } from '../../ui';
import { useAction, useQuery, useTitle } from '../../ui/hooks';
import { Table } from './shared';

const DAYS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];

export function TimetablePage() {
  useTitle('Emploi du temps');
  const { isAdmin } = useAuth();
  const [adding, setAdding] = useState(false);
  const action = useAction();
  const { data, error, reload } = useQuery('timetable', isAdmin ? timetableApi.all : timetableApi.mine);

  return (
    <>
      <PageHeader title="Emploi du temps" actions={isAdmin && <Button icon={<Plus />} onClick={() => setAdding(true)}>Planifier une séance</Button>}>
        {isAdmin ? 'Les conflits de salle et d’enseignant sont refusés.' : 'Les séances de vos cours.'}
      </PageHeader>
      <ErrorAlert error={error ?? action.error} onRetry={reload} />
      {!data && !error && <Loading />}
      {data?.length === 0 && <EmptyState title="Aucune séance planifiée" />}
      {data && data.length > 0 && (
        <Table head={['Jour', 'Horaire', 'Cours', 'Salle', '']}>
          {data.map((s) => (
            <tr key={s.id}>
              <td>{DAYS[s.weekday]}</td>
              <td className="nowrap">{s.startsAt} – {s.endsAt}</td>
              <td><Code>{s.courseCode}</Code> {s.courseTitle}</td>
              <td>{s.room}</td>
              <td className="row-actions">
                {isAdmin && <IconButton label={`Supprimer la séance ${s.courseCode}`} onClick={() => void action.run(async () => { await timetableApi.remove(s.id); reload(); })}><Trash2 /></IconButton>}
              </td>
            </tr>
          ))}
        </Table>
      )}
      {adding && <SessionForm onClose={() => setAdding(false)} onSaved={reload} />}
    </>
  );
}

function SessionForm({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const courses = useQuery('courses-for-session', () => coursesApi.list());
  const [form, setForm] = useState({ courseId: '', weekday: '0', startsAt: '08:00', endsAt: '10:00', room: '' });
  const action = useAction();
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value });

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (await action.run(async () => { await timetableApi.create({ ...form, weekday: Number(form.weekday) }); })) {
      onSaved();
      onClose();
    }
  }

  return (
    <Modal title="Planifier une séance" onClose={onClose}>
      <form onSubmit={submit}>
        <div className="modal-body">
          <SelectField label="Cours" required value={form.courseId} onChange={set('courseId')}>
            <option value="">Choisir…</option>
            {courses.data?.map((c) => <option key={c.id} value={c.id}>{c.code} · {c.title}</option>)}
          </SelectField>
          <SelectField label="Jour" value={form.weekday} onChange={set('weekday')}>
            {DAYS.map((day, i) => <option key={day} value={i}>{day}</option>)}
          </SelectField>
          <TextField label="Début" type="time" required value={form.startsAt} onChange={set('startsAt')} />
          <TextField label="Fin" type="time" required value={form.endsAt} onChange={set('endsAt')} />
          <TextField label="Salle" required maxLength={40} value={form.room} onChange={set('room')} />
          <ErrorAlert error={action.error} />
        </div>
        <footer>
          <Button variant="secondary" onClick={onClose}>Annuler</Button>
          <Button type="submit" busy={action.busy}>Planifier</Button>
        </footer>
      </form>
    </Modal>
  );
}
