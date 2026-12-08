import { AlertTriangle, CalendarPlus, CheckCircle2, Library, UserPlus } from 'lucide-react';
import { Link } from 'react-router';
import { authApi } from '../../api/auth';
import { coursesApi, enrollmentsApi, reportsApi, timetableApi } from '../../api/campus';
import { Code, ErrorAlert, Loading } from '../../ui';
import { displayName, initials } from '../../ui/format';
import { useQuery } from '../../ui/hooks';
import { SeatMap } from '../../ui/SeatMap';
import { ActivityList } from '../campus/activity';
import { useRefresh } from '../campus/shared';

/** La surveillance globale du campus : les chiffres, ce qui demande une action, ce qui vient de se passer. */
export function AdminHome() {
  const { data, error, reload } = useQuery('home-admin', async () => {
    const [report, courses, seats, sessions, events, lecturers] = await Promise.all([
      reportsApi.summary(), coursesApi.list(), enrollmentsApi.seats(), timetableApi.all(), reportsApi.events(),
      authApi.users({ role: 'LECTURER', size: 50 }),
    ]);
    return { report, courses, taken: new Map(seats.map((s) => [s.courseId, s.taken])), sessions, events, lecturers: lecturers.content };
  });
  useRefresh(reload, 10000);
  if (!data) return error ? <ErrorAlert error={error} onRetry={reload} /> : <Loading />;

  const { report, courses, taken, sessions, lecturers } = data;
  const scheduled = new Set(sessions.map((s) => s.courseId));
  const pending = report.enrollments.PENDING_PAYMENT;
  const nearlyFull = courses.filter((c) => (taken.get(c.id) ?? 0) >= c.capacity * 0.9).length;
  const alerts = [
    { count: pending, text: pending > 1 ? 'inscriptions en attente de paiement' : 'inscription en attente de paiement', to: '/enrollments' },
    { count: courses.filter((c) => !c.teacherId).length, text: 'cours sans enseignant', to: '/courses' },
    { count: courses.filter((c) => !scheduled.has(c.id)).length, text: 'cours sans séance planifiée', to: '/timetable' },
    { count: nearlyFull, text: nearlyFull > 1 ? 'cours presque complets' : 'cours presque complet', to: '/courses' },
  ].filter((a) => a.count > 0);

  return (
    <>
      <nav className="quick" aria-label="Actions rapides">
        <Link to="/users?nouveau=enseignant"><UserPlus aria-hidden="true" />Ajouter un enseignant</Link>
        <Link to="/courses"><Library aria-hidden="true" />Gérer les cours</Link>
        <Link to="/timetable"><CalendarPlus aria-hidden="true" />Planifier les séances</Link>
      </nav>
      <dl className="figures">
        <div><dt>Étudiants</dt><dd>{report.students}</dd></div>
        <div><dt>Enseignants</dt><dd>{lecturers.length}</dd></div>
        <div><dt>Inscriptions confirmées</dt><dd>{report.enrollments.CONFIRMED}</dd></div>
        <div className="figure-strong"><dt>Encaissé</dt><dd>{report.revenue.toLocaleString('fr-FR')}<small>FCFA</small></dd></div>
      </dl>
      <div className="home-top">
        <section className="panel">
          <header><h2>Remplissage des cours</h2><Link to="/reports">Rapports</Link></header>
          {courses.length === 0 && <p className="muted">Créez un premier cours pour ouvrir les inscriptions.</p>}
          <div className="fill-list">
            {courses.map((c) => (
              <div key={c.id}><span><Code>{c.code}</Code><strong>{c.title}</strong></span><SeatMap taken={taken.get(c.id) ?? 0} capacity={c.capacity} /></div>
            ))}
          </div>
        </section>
        <div className="stack-lg">
          <section className="panel">
            <header><h2>À surveiller</h2></header>
            {alerts.length === 0 && <p className="all-good"><CheckCircle2 aria-hidden="true" />Tout est en ordre.</p>}
            <ul className="alerts">
              {alerts.map((a) => <li key={a.text}><Link to={a.to}><AlertTriangle aria-hidden="true" /><strong>{a.count}</strong>{a.text}</Link></li>)}
            </ul>
          </section>
          <section className="panel">
            <header><h2>Corps enseignant</h2><Link to="/users">Comptes</Link></header>
            {lecturers.length === 0 && <p className="muted">Aucun enseignant. Les comptes enseignants sont créés ici.</p>}
            <ul className="rows">
              {lecturers.slice(0, 5).map((l) => (
                <li key={l.id}>
                  <span><span className="avatar avatar-sm">{initials(l.email)}</span>{displayName(l.email)}</span>
                  <small>{courses.filter((c) => c.teacherId === l.id).length} cours</small>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
      <section className="panel">
        <header><h2>Activité du campus</h2></header>
        <ActivityList events={data.events.slice(0, 8)} />
      </section>
    </>
  );
}
