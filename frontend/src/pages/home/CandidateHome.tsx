import { ArrowRight, CalendarDays, Check, Lock, Trophy, Bell } from 'lucide-react';
import { Link } from 'react-router';
import { coursesApi, enrollmentsApi, money, paymentsApi } from '../../api/campus';
import { ErrorAlert, Loading } from '../../ui';
import { displayName } from '../../ui/format';
import { useQuery } from '../../ui/hooks';
import { useRefresh } from '../campus/shared';

/** Le compte existe mais l'inscription n'est pas faite : on guide, on ne montre rien de vide. */
export function CandidateHome() {
  const { data, error, reload } = useQuery('candidate', async () => {
    const [courses, enrollments, invoices] = await Promise.all([coursesApi.list(), enrollmentsApi.mine(), paymentsApi.mine()]);
    return {
      open: courses.filter((c) => c.status === 'OPEN'),
      pending: enrollments.filter((e) => e.status === 'PENDING_PAYMENT'),
      due: invoices.filter((i) => i.status === 'PENDING').reduce((sum, i) => sum + i.amount, 0),
    };
  });
  useRefresh(reload, 5000);
  if (error) return <ErrorAlert error={error} onRetry={reload} />;
  if (!data) return <Loading />;

  const chosen = data.pending.length > 0;
  const steps = [
    { title: 'Créer votre compte', text: 'C’est fait.', done: true },
    { title: 'Choisir un cours', text: chosen ? data.pending.map((e) => e.courseTitle).join(', ') : 'Réservez votre place dans le catalogue.', done: chosen },
    { title: 'Régler les frais', text: chosen ? `${money(data.due)} à régler.` : 'Mobile Money ou carte.', done: false },
    { title: 'Accéder au campus', text: 'Emploi du temps, notes et suivi s’ouvrent.', done: false },
  ];
  const current = steps.findIndex((s) => !s.done);

  return (
    <>
      <section className="enrol">
        <header>
          <h2>Votre inscription</h2>
          <p>Encore {chosen ? 'une étape' : 'deux étapes'} avant d’entrer sur le campus.</p>
        </header>
        <ol className="enrol-steps">
          {steps.map((step, i) => (
            <li key={step.title} className={step.done ? 'is-done' : i === current ? 'is-current' : undefined} aria-current={i === current ? 'step' : undefined}>
              <span className="enrol-mark">{step.done ? <Check aria-label="Terminé" /> : i + 1}</span>
              <strong>{step.title}</strong>
              <small>{step.text}</small>
            </li>
          ))}
        </ol>
        <Link to={chosen ? '/enrollments' : '/courses'} className="btn btn-primary btn-lg">
          {chosen ? 'Régler mes frais' : 'Choisir mon cours'}<ArrowRight aria-hidden="true" />
        </Link>
      </section>

      {!chosen && data.open.length > 0 && (
        <section className="panel">
          <header><h2>Inscriptions ouvertes</h2><Link to="/courses">Tout le catalogue</Link></header>
          <ul className="rows">
            {data.open.slice(0, 4).map((c) => (
              <li key={c.id}>
                <span><strong>{c.title}</strong><small>{c.teacherEmail ? displayName(c.teacherEmail) : ''}</small></span>
                <strong>{money(c.fee)}</strong>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="locked">
        <h2><Lock aria-hidden="true" />Après votre inscription</h2>
        <ul>
          <li><CalendarDays aria-hidden="true" /><strong>Emploi du temps</strong><span>Vos séances, vos salles.</span></li>
          <li><Trophy aria-hidden="true" /><strong>Résultats</strong><span>Notes et assiduité.</span></li>
          <li><Bell aria-hidden="true" /><strong>Suivi</strong><span>Absences et annonces de notes.</span></li>
        </ul>
      </section>
    </>
  );
}
