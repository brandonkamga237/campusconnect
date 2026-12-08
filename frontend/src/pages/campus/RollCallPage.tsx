import { ArrowLeft, CheckCircle2, ChevronLeft, ChevronRight, Lock, MapPin } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { attendanceApi } from '../../api/campus';
import { useAuth } from '../../auth/useAuth';
import { useTeacherClasses } from '../../lecturer/classes';
import { canCall, RollTag } from '../../lecturer/roll';
import { Alert, Button, EmptyState, ErrorAlert, IconButton, Loading, PageHeader, useToast } from '../../ui';
import { addDays, formatLongDay, formatShortDay, isoDay, mondayOf } from '../../ui/format';
import { useAction, useQuery, useTitle } from '../../ui/hooks';

/**
 * L'appel se fait sur une séance du calendrier : on choisit la séance, puis on décoche les absents.
 * Il s'ouvre 15 minutes avant le début de la séance et se ferme à la fin de sa journée (règle d'attendance-service).
 */
export function RollCallPage() {
  useTitle('Appel');
  const [params, setParams] = useSearchParams();
  const sessionId = params.get('seance');
  return sessionId
    ? <Sheet key={sessionId} sessionId={sessionId} onBack={() => setParams({})} />
    : <Week onOpen={(id) => setParams({ seance: id })} />;
}

function Week({ onOpen }: { onOpen: (sessionId: string) => void }) {
  const { isAdmin } = useAuth();
  const { current } = useTeacherClasses();
  const [monday, setMonday] = useState(mondayOf(isoDay()));
  const sunday = addDays(monday, 6);
  const { data, error, reload } = useQuery(`rollcall:${monday}`, () => attendanceApi.meetings(monday, sunday));
  const today = isoDay();
  // L'enseignant voit les séances de la classe choisie ; l'administration, tout le campus.
  const shown = data?.filter((m) => isAdmin || (current && m.fieldId === current.fieldId && m.levelId === current.levelId));

  return (
    <>
      <PageHeader title={isAdmin ? 'Appel' : `Appel · ${current?.label ?? ''}`}>
        Les séances prévues au calendrier. L’appel s’ouvre 15 minutes avant le début du cours et se ferme à la fin de sa journée.
      </PageHeader>
      <div className="toolbar week-nav">
        <IconButton label="Semaine précédente" onClick={() => setMonday(addDays(monday, -7))}><ChevronLeft /></IconButton>
        <strong>Du {formatShortDay(monday)} au {formatShortDay(sunday)}</strong>
        <IconButton label="Semaine suivante" onClick={() => setMonday(addDays(monday, 7))}><ChevronRight /></IconButton>
        {monday !== mondayOf(today) && <Button variant="ghost" onClick={() => setMonday(mondayOf(today))}>Cette semaine</Button>}
      </div>
      <ErrorAlert error={error} onRetry={reload} />
      {!data && !error && <Loading />}
      {shown?.length === 0 && <EmptyState title="Aucune séance cette semaine" />}
      {shown && shown.length > 0 && (
        <ul className="meetings">
          {shown.map((m) => (
            <li key={m.sessionId} className={m.day === today ? 'is-today' : undefined}>
              <p className="meeting-when"><strong>{formatLongDay(m.day)}</strong>{m.startsAt} – {m.endsAt}</p>
              <p className="meeting-what"><strong>{m.courseTitle}</strong>{m.fieldName} · {m.levelCode} · {m.room}</p>
              <RollTag meeting={m} />
              {canCall(m, isAdmin)
                ? <Button variant={m.called ? 'ghost' : 'primary'} onClick={() => onOpen(m.sessionId)}>{m.called ? 'Corriger' : 'Faire l’appel'}</Button>
                : m.called ? <Button variant="ghost" onClick={() => onOpen(m.sessionId)}>Consulter</Button> : <span />}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function Sheet({ sessionId, onBack }: { sessionId: string; onBack: () => void }) {
  const { isAdmin } = useAuth();
  const { data, error, reload } = useQuery(`sheet:${sessionId}`, () => attendanceApi.sheet(sessionId));
  const editable = !!data && canCall(data, isAdmin);
  const [changes, setChanges] = useState<Record<string, boolean>>({});
  const action = useAction();
  const toast = useToast();
  // Tout le monde est présent par défaut : on ne coche que les exceptions.
  const present = (s: { studentId: string; present: boolean | null }) => changes[s.studentId] ?? s.present ?? true;
  const count = data?.students.filter(present).length ?? 0;
  const save = () => action.run(async () => {
    await attendanceApi.save(sessionId, data!.students.map((s) => ({ studentId: s.studentId, present: present(s) })));
    toast('Appel enregistré.');
    reload();
    setChanges({});
  });

  return (
    <>
      <Button variant="ghost" className="back" icon={<ArrowLeft />} onClick={onBack}>Toutes les séances</Button>
      <PageHeader title={data?.courseTitle ?? 'Appel'}>
        {data && <>{formatLongDay(data.day)}, {data.startsAt} – {data.endsAt} · {data.fieldName} {data.levelCode} · <MapPin aria-hidden="true" className="inline-icon" />{data.room}</>}
      </PageHeader>
      <ErrorAlert error={error ?? action.error} onRetry={reload} />
      {!data && !error && <Loading />}
      {data && !editable && (
        <Alert tone="info"><Lock aria-hidden="true" className="inline-icon" />{data.state === 'UPCOMING'
          ? 'L’appel de cette séance n’est pas encore ouvert : il s’ouvre 15 minutes avant le début du cours.'
          : 'L’appel de cette séance est clos. Pour une correction, adressez-vous à l’administration.'}</Alert>
      )}
      {data?.students.length === 0 && <EmptyState title="Aucun étudiant inscrit dans cette classe" />}
      {data && data.students.length > 0 && (
        <>
          <ul className="roll">
            {data.students.map((s) => (
              <li key={s.studentId}>
                <label className={present(s) ? 'is-present' : 'is-absent'}>
                  <input type="checkbox" checked={present(s)} disabled={!editable} onChange={(e) => setChanges({ ...changes, [s.studentId]: e.target.checked })} />
                  <strong>{s.studentName}</strong>
                  <span>{present(s) ? 'Présent' : 'Absent'}</span>
                </label>
              </li>
            ))}
          </ul>
          <div className="roll-bar">
            <p><strong>{count}</strong> présents sur {data.students.length}</p>
            {data.called && Object.keys(changes).length === 0 && <p className="done"><CheckCircle2 aria-hidden="true" />Appel enregistré</p>}
            {editable && <Button busy={action.busy} onClick={() => void save()}>Enregistrer l’appel</Button>}
          </div>
        </>
      )}
    </>
  );
}
