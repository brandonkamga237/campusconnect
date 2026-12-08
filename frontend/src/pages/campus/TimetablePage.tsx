import { MapPin, Plus, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { coursesApi, timetableApi, type Session } from '../../api/campus';
import { useAuth } from '../../auth/useAuth';
import { Button, EmptyState, ErrorAlert, IconButton, Loading, Modal, PageHeader, SelectField, TextField } from '../../ui';
import { DAYS, todayIndex } from '../../ui/format';
import { useAction, useQuery, useTitle } from '../../ui/hooks';

export function TimetablePage() {
  useTitle('Emploi du temps');
  const { isAdmin } = useAuth();
  const [adding, setAdding] = useState(false);
  const action = useAction();
  const { data, error, reload } = useQuery('timetable', isAdmin ? timetableApi.all : timetableApi.mine);

  return (
    <>
      <PageHeader title="Emploi du temps" actions={isAdmin && <Button icon={<Plus />} onClick={() => setAdding(true)}>Planifier une séance</Button>}>
        {isAdmin ? 'La semaine type du campus.' : 'Votre semaine type.'}
      </PageHeader>
      <ErrorAlert error={error ?? action.error} onRetry={reload} />
      {!data && !error && <Loading />}
      {data?.length === 0 && <EmptyState title="Aucune séance planifiée" />}
      {data && data.length > 0 && (
        <Week sessions={data} onRemove={isAdmin ? (id) => void action.run(async () => { await timetableApi.remove(id); reload(); }) : undefined} />
      )}
      {adding && <SessionForm onClose={() => setAdding(false)} onSaved={reload} />}
    </>
  );
}

/** La semaine en colonnes : une journée par colonne, les séances dans l'ordre. */
function Week({ sessions, onRemove }: { sessions: Session[]; onRemove?: (id: string) => void }) {
  const last = Math.max(4, ...sessions.map((s) => s.weekday));
  return (
    <div className="week" style={{ gridTemplateColumns: `repeat(${last + 1}, minmax(0, 1fr))` }}>
      {DAYS.slice(0, last + 1).map((day, i) => {
        const own = sessions.filter((s) => s.weekday === i).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
        return (
          <section key={day} className={i === todayIndex() ? 'is-today' : undefined}>
            <h2>{day}</h2>
            {own.length === 0 && <p className="week-free">Libre</p>}
            {own.map((s) => (
              <article key={s.id}>
                <p className="week-time">{s.startsAt} – {s.endsAt}</p>
                <h3>{s.courseTitle}</h3>
                <p className="week-room"><MapPin aria-hidden="true" />{s.room}</p>
                {onRemove && <IconButton label={`Supprimer la séance ${s.courseCode} du ${day.toLowerCase()}`} onClick={() => onRemove(s.id)}><Trash2 /></IconButton>}
              </article>
            ))}
          </section>
        );
      })}
    </div>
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
