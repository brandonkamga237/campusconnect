import { CheckCircle2, ClipboardCheck, Users } from 'lucide-react';
import { Link } from 'react-router';
import { attendanceApi, coursesApi, timetableApi } from '../../api/campus';
import { Code, ErrorAlert, Loading } from '../../ui';
import { addDays, formatShortDay, isoDay } from '../../ui/format';
import { useQuery } from '../../ui/hooks';
import { NextSession, nextSession } from './NextSession';

export function LecturerHome() {
  const { data, error, reload } = useQuery('home-lecturer', async () => {
    const [courses, coming, recent] = await Promise.all([
      coursesApi.list({ mine: true }),
      timetableApi.sessions(isoDay(), addDays(isoDay(), 21)),
      attendanceApi.meetings(addDays(isoDay(), -14), isoDay()),
    ]);
    return { courses, coming, recent };
  });
  if (!data) return error ? <ErrorAlert error={error} onRetry={reload} /> : <Loading />;

  const today = data.recent.filter((m) => m.day === isoDay());
  const missing = data.recent.filter((m) => !m.called && m.day < isoDay()).reverse();
  return (
    <>
      <div className="home-top">
        <section className="panel">
          <header><h2>Aujourd’hui</h2><Link to="/rollcall">Toutes mes séances</Link></header>
          {today.length === 0 && <p className="muted">Pas de cours aujourd’hui.</p>}
          <ul className="rows">
            {today.map((m) => (
              <li key={m.sessionId}>
                <span><strong>{m.startsAt}</strong>{m.courseTitle}<small>{m.fieldName} {m.levelCode} · {m.room}</small></span>
                {m.called
                  ? <Link to={`/rollcall?seance=${m.sessionId}`} className="done"><CheckCircle2 aria-hidden="true" />Appel fait</Link>
                  : <Link to={`/rollcall?seance=${m.sessionId}`} className="btn btn-primary"><ClipboardCheck aria-hidden="true" />Faire l’appel</Link>}
              </li>
            ))}
          </ul>
        </section>
        <NextSession session={nextSession(data.coming)} />
      </div>
      <div className="columns">
        <section className="panel">
          <header><h2>Mes classes</h2><Link to="/teaching">Notes et suivi</Link></header>
          {data.courses.length === 0 && <p className="muted">Aucune matière ne vous est encore confiée.</p>}
          <ul className="rows">
            {data.courses.map((c) => (
              <li key={c.id}>
                <span><Code>{c.code}</Code><Link to={`/teaching?matiere=${c.id}`}>{c.title}</Link></span>
                <small><Users aria-hidden="true" />{c.fieldName} {c.levelCode}</small>
              </li>
            ))}
          </ul>
        </section>
        <section className="panel">
          <header><h2>Appels à rattraper</h2></header>
          {missing.length === 0 && <p className="all-good"><CheckCircle2 aria-hidden="true" />Tous vos appels sont faits.</p>}
          <ul className="rows">
            {missing.slice(0, 5).map((m) => (
              <li key={m.sessionId}>
                <span>{m.courseTitle}<small>{formatShortDay(m.day)}</small></span>
                <Link to={`/rollcall?seance=${m.sessionId}`}>Faire l’appel</Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
