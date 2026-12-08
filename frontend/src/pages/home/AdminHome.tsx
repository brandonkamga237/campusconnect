import { AlertTriangle, CalendarPlus, CheckCircle2, ClipboardList, Library, UserPlus } from 'lucide-react';
import { Link } from 'react-router';
import { authApi } from '../../api/auth';
import { coursesApi, money, reportsApi, timetableApi } from '../../api/campus';
import { ErrorAlert, Loading } from '../../ui';
import { displayName, initials, plural } from '../../ui/format';
import { useQuery } from '../../ui/hooks';
import { ActivityList } from '../campus/activity';
import { Table, useRefresh } from '../campus/shared';

/** La surveillance globale du campus : les chiffres, ce qui demande une action, ce qui vient de se passer. */
export function AdminHome() {
  const { data, error, reload } = useQuery('home-admin', async () => {
    const [report, courses, slots, events, lecturers] = await Promise.all([
      reportsApi.summary(), coursesApi.list(), timetableApi.slots(), reportsApi.events(),
      authApi.users({ role: 'LECTURER', size: 50 }),
    ]);
    return { report, courses, slots, events, lecturers: lecturers.content };
  });
  useRefresh(reload, 10000);
  if (!data) return error ? <ErrorAlert error={error} onRetry={reload} /> : <Loading />;

  const { report, courses, slots, lecturers } = data;
  const scheduled = new Set(slots.map((s) => s.courseId));
  const { SUBMITTED: toReview, APPROVED: toPay } = report.enrollments;
  const noTeacher = courses.filter((c) => !c.teacherId).length;
  const noSlot = courses.filter((c) => !scheduled.has(c.id)).length;
  const alerts = [
    { count: toReview, text: toReview > 1 ? 'dossiers à valider' : 'dossier à valider', to: '/enrollments' },
    { count: toPay, text: toPay > 1 ? 'dossiers validés en attente de paiement' : 'dossier validé en attente de paiement', to: '/enrollments' },
    { count: noTeacher, text: noTeacher > 1 ? 'matières sans enseignant' : 'matière sans enseignant', to: '/courses' },
    { count: noSlot, text: noSlot > 1 ? 'matières sans horaire' : 'matière sans horaire', to: '/timetable' },
  ].filter((a) => a.count > 0);

  return (
    <>
      <nav className="quick" aria-label="Actions rapides">
        <Link to="/enrollments"><ClipboardList aria-hidden="true" />Examiner les dossiers</Link>
        <Link to="/users?nouveau=enseignant"><UserPlus aria-hidden="true" />Ajouter un enseignant</Link>
        <Link to="/courses"><Library aria-hidden="true" />Gérer les matières</Link>
        <Link to="/timetable"><CalendarPlus aria-hidden="true" />Planifier les cours</Link>
      </nav>
      <dl className="figures">
        <div><dt>Étudiants inscrits</dt><dd>{report.students}</dd></div>
        <div><dt>Enseignants</dt><dd>{lecturers.length}</dd></div>
        <div><dt>Dossiers à valider</dt><dd>{toReview}</dd></div>
        <div className="figure-strong"><dt>Encaissé</dt><dd>{report.revenue.toLocaleString('fr-FR')}<small>FCFA</small></dd></div>
      </dl>
      <div className="home-top">
        <section className="stack-lg">
          <h2>Les classes</h2>
          <Table head={['Classe', 'Inscrits', 'Matières', 'Encaissé']}>
            {report.byClass.map((c) => (
              <tr key={c.name}><td><strong>{c.name}</strong></td><td>{c.students}</td><td>{c.subjects}</td><td className="nowrap">{money(c.revenue)}</td></tr>
            ))}
          </Table>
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
                  <small>{plural(courses.filter((c) => c.teacherId === l.id).length, 'matière', true)}</small>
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
