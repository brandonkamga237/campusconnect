import { AlertTriangle, CheckCircle2, ClipboardCheck, PenLine, TrendingUp, Users } from 'lucide-react';
import { Link } from 'react-router';
import { attendanceApi, coursesApi, gradesApi, timetableApi, type Meeting } from '../../api/campus';
import { chooseClass, useTeacherClasses, type TeacherClass } from '../../lecturer/classes';
import { RollTag } from '../../lecturer/roll';
import { Code, EmptyState, ErrorAlert, Loading } from '../../ui';
import { addDays, formatShortDay, isoDay } from '../../ui/format';
import { useQuery } from '../../ui/hooks';
import { useRefresh } from '../campus/shared';
import { NextSession, nextSession } from './NextSession';

const pct = (part: number, total: number) => (total ? Math.round((100 * part) / total) : null);
const avg = (values: number[]) => (values.length ? Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 100) / 100 : null);
const number = (value: number | null, unit = '') => (value === null ? '—' : `${value.toLocaleString('fr-FR')}${unit}`);

/** Le tableau de bord de l'enseignant : tout ce qui concerne la classe choisie, à partir des vraies données. */
export function LecturerHome() {
  const { classes, current, error, reload } = useTeacherClasses();
  if (error) return <ErrorAlert error={error} onRetry={reload} />;
  if (!classes) return <Loading />;
  if (!current) return <EmptyState title="Aucune matière ne vous est encore confiée">L’administration vous affecte vos matières ; elles apparaîtront ici avec leurs classes.</EmptyState>;
  return (
    <>
      {classes.length > 1 && (
        <div className="segmented segmented-wrap class-tabs" role="group" aria-label="Ma classe">
          {classes.map((c) => (
            <button key={c.key} type="button" aria-pressed={c.key === current.key} onClick={() => chooseClass(c.key)}>{c.label}</button>
          ))}
        </div>
      )}
      <ClassBoard key={current.key} classroom={current} />
    </>
  );
}

function ClassBoard({ classroom }: { classroom: TeacherClass }) {
  const ids = classroom.courses.map((c) => c.id);
  const { data, error, reload } = useQuery(`lecturer-board:${classroom.key}`, async () => {
    const today = isoDay();
    const [meetings, coming, marks, presence, performance] = await Promise.all([
      attendanceApi.meetings(addDays(today, -28), addDays(today, 7)),
      timetableApi.sessions(today, addDays(today, 14)),
      Promise.all(ids.map((id) => gradesApi.ofCourse(id))),
      Promise.all(ids.map((id) => attendanceApi.ofCourse(id))),
      Promise.all(ids.map((id) => coursesApi.performance(id))),
    ]);
    const mineHere = (courseId: string) => ids.includes(courseId);
    return { meetings: meetings.filter((m) => mineHere(m.courseId)), coming: coming.filter((s) => mineHere(s.courseId)), marks, presence, performance };
  });
  useRefresh(reload, 30000);
  if (!data) return error ? <ErrorAlert error={error} onRetry={reload} /> : <Loading />;

  const today = isoDay();
  const students = new Map(data.marks.flat().map((m) => [m.studentId, m.studentName]));
  const allPresence = data.presence.flat();
  const sessionsHeld = allPresence.reduce((n, p) => n + p.sessions, 0);
  const presentCount = allPresence.reduce((n, p) => n + p.present, 0);
  const finals = data.marks.flat().map((m) => m.final).filter((f): f is number => f !== null);
  // Seulement le semestre en cours (le 1er d'août à janvier) : les matières du suivant n'ont pas encore de notes.
  const month = new Date().getMonth();
  const semester = month >= 7 || month === 0 ? 1 : 2;
  const missingMarks = data.marks.filter((_marks, i) => classroom.courses[i].semester === semester).flat()
    .filter((m) => m.ca === null || m.exam === null).length;
  const todays = data.meetings.filter((m) => m.day === today);
  const missed = data.meetings.filter((m) => !m.called && m.state === 'CLOSED').reverse();
  const toCall = data.meetings.filter((m) => !m.called && m.state === 'OPEN');

  // Étudiants à suivre : absences répétées ou matière sous la moyenne, dans les matières de l'enseignant.
  const watch = [...students].map(([id, name]) => {
    const absences = allPresence.filter((p) => p.studentId === id).reduce((n, p) => n + p.absences.length, 0);
    const failing = classroom.courses.filter((_course, i) => {
      const mark = data.marks[i].find((m) => m.studentId === id);
      return mark?.final !== null && mark?.final !== undefined && mark.final < 10;
    });
    return { id, name, absences, failing };
  }).filter((s) => s.absences >= 2 || s.failing.length > 0)
    .sort((a, b) => b.failing.length - a.failing.length || b.absences - a.absences);

  return (
    <>
      <section className="class-head">
        <div>
          <h2>{classroom.label}</h2>
          <p>{students.size} étudiant{students.size > 1 ? 's' : ''} · {classroom.courses.length} matière{classroom.courses.length > 1 ? 's' : ''} que vous y enseignez</p>
        </div>
        <nav className="quick" aria-label="Actions sur la classe">
          <Link to="/rollcall"><ClipboardCheck aria-hidden="true" />Appel</Link>
          <Link to="/teaching"><PenLine aria-hidden="true" />Saisir des notes</Link>
        </nav>
      </section>

      <dl className="figures">
        <div><dt>Étudiants</dt><dd>{students.size}</dd></div>
        <div><dt>Présence</dt><dd>{number(pct(presentCount, sessionsHeld))}<small>{sessionsHeld ? '%' : ''}</small></dd></div>
        <div><dt>Moyenne de la classe</dt><dd>{number(avg(finals))}<small>{finals.length ? '/ 20' : ''}</small></dd></div>
        <div className={missingMarks ? 'figure-strong' : undefined}><dt>Notes à saisir (semestre {semester})</dt><dd>{missingMarks}</dd></div>
        <div className={missed.length + toCall.length ? 'figure-strong' : undefined}><dt>Appels à faire</dt><dd>{toCall.length + missed.length}</dd></div>
      </dl>

      <div className="home-top">
        <section className="panel">
          <header><h2>Aujourd’hui</h2><Link to="/rollcall">Toutes les séances</Link></header>
          {todays.length === 0 && <p className="muted">Pas de cours dans cette classe aujourd’hui.</p>}
          <ul className="rows">
            {todays.map((m) => <MeetingRow key={m.sessionId} meeting={m} />)}
          </ul>
        </section>
        <NextSession session={nextSession(data.coming)} />
      </div>

      <div className="columns">
        <section className="panel">
          <header><h2>Mes matières dans cette classe</h2><Link to="/teaching">Notes et suivi</Link></header>
          <ul className="rows course-stats">
            {classroom.courses.map((c, i) => {
              const marks = data.marks[i];
              const graded = marks.filter((m) => m.final !== null).length;
              const perf = data.performance[i];
              return (
                <li key={c.id}>
                  <span><Code>{c.code}</Code><Link to={`/teaching?matiere=${c.id}`}>{c.title}</Link>
                    <small>Semestre {c.semester} · {c.credits} crédits</small></span>
                  <span className="course-figures">
                    <small>{graded}/{marks.length} notés</small>
                    <small><TrendingUp aria-hidden="true" />{perf.average === null ? '—' : `${perf.average.toLocaleString('fr-FR')}/20`}</small>
                    <small>{perf.successRate === null ? '' : `${perf.successRate} % de réussite`}</small>
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
        <section className="panel">
          <header><h2>Étudiants à suivre</h2></header>
          {watch.length === 0 && <p className="all-good"><CheckCircle2 aria-hidden="true" />Personne en difficulté pour l’instant.</p>}
          <ul className="rows">
            {watch.slice(0, 8).map((s) => (
              <li key={s.id}>
                <span><Users aria-hidden="true" />{s.name}</span>
                <small className="watch">
                  {s.absences >= 2 && <span className="late"><AlertTriangle aria-hidden="true" />{s.absences} absences</span>}
                  {s.failing.map((c) => <span key={c.id} className="late">{c.code} &lt; 10</span>)}
                </small>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {missed.length > 0 && (
        <section className="panel">
          <header><h2>Appels manqués</h2></header>
          <p className="muted">L’appel se ferme à la fin de la journée du cours : demandez une correction à l’administration.</p>
          <ul className="rows">
            {missed.slice(0, 6).map((m) => (
              <li key={m.sessionId}><span>{m.courseTitle}<small>{formatShortDay(m.day)} · {m.startsAt} – {m.endsAt}</small></span><RollTag meeting={m} /></li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

function MeetingRow({ meeting: m }: { meeting: Meeting }) {
  return (
    <li>
      <span><strong>{m.startsAt}</strong>{m.courseTitle}<small>{m.room} · jusqu’à {m.endsAt}</small></span>
      {m.state === 'OPEN'
        ? <Link to={`/rollcall?seance=${m.sessionId}`} className={m.called ? 'done' : 'btn btn-primary'}>
            {m.called ? <><CheckCircle2 aria-hidden="true" />Appel fait</> : <><ClipboardCheck aria-hidden="true" />Faire l’appel</>}
          </Link>
        : <RollTag meeting={m} />}
    </li>
  );
}
