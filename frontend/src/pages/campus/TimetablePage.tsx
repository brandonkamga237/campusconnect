import { CalendarX, ChevronLeft, ChevronRight, MapPin, Plus, Repeat, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { coursesApi, timetableApi, type Session } from '../../api/campus';
import { useAuth } from '../../auth/useAuth';
import { useTeacherClasses } from '../../lecturer/classes';
import { Button, ConfirmModal, EmptyState, ErrorAlert, IconButton, Loading, Modal, PageHeader, SelectField, TextField, useToast } from '../../ui';
import { addDays, DAYS, formatShortDay, isoDay, mondayOf, semesterDates } from '../../ui/format';
import { useAction, useQuery, useTitle } from '../../ui/hooks';
import { Table } from './shared';

/** Le calendrier, semaine par semaine, avec des séances à des dates précises. */
export function TimetablePage() {
  useTitle('Emploi du temps');
  const { isAdmin, hasRole } = useAuth();
  const lecturer = !isAdmin && hasRole('LECTURER');
  const { current } = useTeacherClasses();
  const [monday, setMonday] = useState(mondayOf(isoDay()));
  const [classroom, setClassroom] = useState('');
  const [adding, setAdding] = useState(false);
  const [managing, setManaging] = useState(false);
  const [cancelling, setCancelling] = useState<Session | null>(null);
  const sunday = addDays(monday, 6);
  const { data, error, reload } = useQuery(`calendar:${monday}`, () => timetableApi.sessions(monday, sunday));
  const classes = [...new Set(data?.map((s) => `${s.fieldName} · ${s.levelCode}`))].sort();
  const mine = new Set(current?.courses.map((c) => c.id));
  const sessions = data?.filter((s) => (lecturer ? mine.has(s.courseId) : !classroom || `${s.fieldName} · ${s.levelCode}` === classroom)) ?? [];

  return (
    <>
      <PageHeader title="Emploi du temps" actions={isAdmin && (
        <>
          <Button variant="secondary" icon={<Repeat />} onClick={() => setManaging(true)}>Créneaux</Button>
          <Button icon={<Plus />} onClick={() => setAdding(true)}>Planifier un cours</Button>
        </>
      )}>
        {isAdmin ? 'Le calendrier du campus.' : lecturer ? `Vos séances en ${current?.label ?? ''}, semaine par semaine.` : 'Vos séances, semaine par semaine.'}
      </PageHeader>
      <div className="toolbar week-nav">
        <IconButton label="Semaine précédente" onClick={() => setMonday(addDays(monday, -7))}><ChevronLeft /></IconButton>
        <strong>Du {formatShortDay(monday)} au {formatShortDay(sunday)}</strong>
        <IconButton label="Semaine suivante" onClick={() => setMonday(addDays(monday, 7))}><ChevronRight /></IconButton>
        {monday !== mondayOf(isoDay()) && <Button variant="ghost" onClick={() => setMonday(mondayOf(isoDay()))}>Cette semaine</Button>}
        {isAdmin && (
          <select aria-label="Classe" value={classroom} onChange={(e) => setClassroom(e.target.value)}>
            <option value="">Toutes les classes</option>
            {classes.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        )}
      </div>
      <ErrorAlert error={error} onRetry={reload} />
      {!data && !error && <Loading />}
      {data && sessions.length === 0 && <EmptyState title="Aucune séance cette semaine" />}
      {sessions.length > 0 && <Week monday={monday} sessions={sessions} showClass={isAdmin} onCancel={isAdmin ? setCancelling : undefined} />}
      {adding && <SlotForm onClose={() => setAdding(false)} onSaved={reload} />}
      {managing && <Slots onClose={() => setManaging(false)} onChanged={reload} />}
      {cancelling && (
        <ConfirmModal title="Annuler la séance" confirmLabel="Annuler la séance" onClose={() => setCancelling(null)}
          onConfirm={async () => { await timetableApi.cancelSession(cancelling.id); reload(); }}>
          La séance de « {cancelling.courseTitle} » du {formatShortDay(cancelling.day)} sera annulée. Les autres restent.
        </ConfirmModal>
      )}
    </>
  );
}

/** La semaine en colonnes : une journée par colonne, les séances dans l'ordre. */
function Week({ monday, sessions, showClass, onCancel }: { monday: string; sessions: Session[]; showClass: boolean; onCancel?: (s: Session) => void }) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const count = sessions.some((s) => s.day > days[4]) ? 7 : 5;
  return (
    <div className="week" style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}>
      {days.slice(0, count).map((day, i) => {
        const own = sessions.filter((s) => s.day === day);
        return (
          <section key={day} className={day === isoDay() ? 'is-today' : undefined}>
            <h2>{DAYS[i]} <small>{formatShortDay(day)}</small></h2>
            {own.length === 0 && <p className="week-free">Libre</p>}
            {own.map((s) => (
              <article key={s.id} className={s.cancelled ? 'is-cancelled' : undefined}>
                <p className="week-time">{s.startsAt} – {s.endsAt}</p>
                <h3>{s.courseTitle}</h3>
                {showClass && <p className="week-room">{s.fieldName} · {s.levelCode}</p>}
                <p className="week-room"><MapPin aria-hidden="true" />{s.room}</p>
                {s.cancelled && <p className="week-flag">Annulée</p>}
                {onCancel && !s.cancelled && <IconButton label={`Annuler la séance de ${s.courseCode}`} onClick={() => onCancel(s)}><CalendarX /></IconButton>}
              </article>
            ))}
          </section>
        );
      })}
    </div>
  );
}

function SlotForm({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const courses = useQuery('courses-for-slot', () => coursesApi.list());
  const [form, setForm] = useState({ courseId: '', weekday: '0', startsAt: '08:00', endsAt: '10:00', room: '', ...semesterDates(1) });
  const action = useAction();
  const toast = useToast();
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value });
  // La période suit le semestre de la matière choisie.
  const choose = (courseId: string) => {
    const course = courses.data?.find((c) => c.id === courseId);
    setForm({ ...form, courseId, ...(course ? semesterDates(course.semester) : {}) });
  };

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (await action.run(async () => {
      const created = await timetableApi.create({ ...form, weekday: Number(form.weekday) });
      toast(`${created.sessions} séances ajoutées au calendrier.`);
    })) {
      onSaved();
      onClose();
    }
  }

  return (
    <Modal title="Planifier un cours" onClose={onClose}>
      <form onSubmit={submit}>
        <div className="modal-body">
          <SelectField label="Matière" required value={form.courseId} onChange={(e) => choose(e.target.value)}>
            <option value="">Choisir…</option>
            {courses.data?.map((c) => <option key={c.id} value={c.id}>{c.fieldName} {c.levelCode} · {c.title}</option>)}
          </SelectField>
          <SelectField label="Chaque" value={form.weekday} onChange={set('weekday')}>
            {DAYS.map((day, i) => <option key={day} value={i}>{day}</option>)}
          </SelectField>
          <TextField label="Début" type="time" required value={form.startsAt} onChange={set('startsAt')} />
          <TextField label="Fin" type="time" required value={form.endsAt} onChange={set('endsAt')} />
          <TextField label="Salle" required maxLength={40} value={form.room} onChange={set('room')} />
          <TextField label="Du" type="date" required value={form.startsOn} onChange={set('startsOn')} />
          <TextField label="Au" type="date" required value={form.endsOn} onChange={set('endsOn')} hint="Toutes les séances de la période sont créées d’un coup" />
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

function Slots({ onClose, onChanged }: { onClose: () => void; onChanged: () => void }) {
  const { data, error, reload } = useQuery('slots', timetableApi.slots);
  const action = useAction();
  const remove = (id: string) => action.run(async () => {
    await timetableApi.removeSlot(id);
    reload();
    onChanged();
  });
  return (
    <Modal title="Créneaux hebdomadaires" onClose={onClose} wide>
      <div className="modal-body">
        <p className="muted">Retirer un créneau annule ses séances à venir. Les séances passées restent.</p>
        <ErrorAlert error={error ?? action.error} />
        {!data && !error && <Loading />}
        {data && (
          <Table head={['Matière', 'Classe', 'Horaire', 'Salle', '']}>
            {data.map((s) => (
              <tr key={s.id}>
                <td><strong>{s.courseTitle}</strong></td>
                <td className="nowrap">{s.fieldName} · {s.levelCode}</td>
                <td className="nowrap">{DAYS[s.weekday]} {s.startsAt} – {s.endsAt}</td>
                <td>{s.room}</td>
                <td className="row-actions"><IconButton label={`Retirer le créneau de ${s.courseCode}`} onClick={() => void remove(s.id)}><Trash2 /></IconButton></td>
              </tr>
            ))}
          </Table>
        )}
      </div>
    </Modal>
  );
}
