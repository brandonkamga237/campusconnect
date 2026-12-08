import { ArrowLeft, CheckCircle2, ChevronLeft, ChevronRight, MapPin } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { attendanceApi, type Meeting } from '../../api/campus';
import { Button, EmptyState, ErrorAlert, IconButton, Loading, PageHeader, useToast } from '../../ui';
import { addDays, formatLongDay, formatShortDay, isoDay, mondayOf } from '../../ui/format';
import { useAction, useQuery, useTitle } from '../../ui/hooks';
import { Table, Tag } from './shared';

/** L'appel se fait sur une séance du calendrier : on choisit la séance, puis on décoche les absents. */
export function RollCallPage() {
  useTitle('Appel');
  const [params, setParams] = useSearchParams();
  const sessionId = params.get('seance');
  return sessionId
    ? <Sheet key={sessionId} sessionId={sessionId} onBack={() => setParams({})} />
    : <Week onOpen={(id) => setParams({ seance: id })} />;
}

function Week({ onOpen }: { onOpen: (sessionId: string) => void }) {
  const [monday, setMonday] = useState(mondayOf(isoDay()));
  const sunday = addDays(monday, 6);
  const { data, error, reload } = useQuery(`rollcall:${monday}`, () => attendanceApi.meetings(monday, sunday));
  const today = isoDay();
  const state = (m: Meeting) => (m.called ? <Tag tone="good">Appel fait</Tag>
    : m.day > today ? <Tag tone="off">À venir</Tag> : <Tag tone="wait">À faire</Tag>);

  return (
    <>
      <PageHeader title="Appel">Les séances prévues au calendrier. L’appel s’ouvre le jour du cours.</PageHeader>
      <div className="toolbar week-nav">
        <IconButton label="Semaine précédente" onClick={() => setMonday(addDays(monday, -7))}><ChevronLeft /></IconButton>
        <strong>Du {formatShortDay(monday)} au {formatShortDay(sunday)}</strong>
        <IconButton label="Semaine suivante" onClick={() => setMonday(addDays(monday, 7))}><ChevronRight /></IconButton>
        {monday !== mondayOf(today) && <Button variant="ghost" onClick={() => setMonday(mondayOf(today))}>Cette semaine</Button>}
      </div>
      <ErrorAlert error={error} onRetry={reload} />
      {!data && !error && <Loading />}
      {data?.length === 0 && <EmptyState title="Aucune séance cette semaine" />}
      {data && data.length > 0 && (
        <Table head={['Séance', 'Matière', 'Classe', 'Salle', 'État', '']}>
          {data.map((m) => (
            <tr key={m.sessionId} className={m.day === today ? 'is-today' : undefined}>
              <td className="nowrap"><strong>{formatLongDay(m.day)}</strong><br /><small className="muted">{m.startsAt} – {m.endsAt}</small></td>
              <td>{m.courseTitle}</td>
              <td className="nowrap">{m.fieldName} · {m.levelCode}</td>
              <td>{m.room}</td>
              <td>{state(m)}</td>
              <td className="row-actions">
                {m.day <= today && <Button variant={m.called ? 'ghost' : 'primary'} onClick={() => onOpen(m.sessionId)}>{m.called ? 'Corriger' : 'Faire l’appel'}</Button>}
              </td>
            </tr>
          ))}
        </Table>
      )}
    </>
  );
}

function Sheet({ sessionId, onBack }: { sessionId: string; onBack: () => void }) {
  const { data, error, reload } = useQuery(`sheet:${sessionId}`, () => attendanceApi.sheet(sessionId));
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
      {data?.students.length === 0 && <EmptyState title="Aucun étudiant inscrit dans cette classe" />}
      {data && data.students.length > 0 && (
        <>
          <ul className="roll">
            {data.students.map((s) => (
              <li key={s.studentId}>
                <label className={present(s) ? 'is-present' : 'is-absent'}>
                  <input type="checkbox" checked={present(s)} onChange={(e) => setChanges({ ...changes, [s.studentId]: e.target.checked })} />
                  <strong>{s.studentName}</strong>
                  <span>{present(s) ? 'Présent' : 'Absent'}</span>
                </label>
              </li>
            ))}
          </ul>
          <div className="roll-bar">
            <p><strong>{count}</strong> présents sur {data.students.length}</p>
            {data.called && Object.keys(changes).length === 0 && <p className="done"><CheckCircle2 aria-hidden="true" />Appel enregistré</p>}
            <Button busy={action.busy} onClick={() => void save()}>Enregistrer l’appel</Button>
          </div>
        </>
      )}
    </>
  );
}
