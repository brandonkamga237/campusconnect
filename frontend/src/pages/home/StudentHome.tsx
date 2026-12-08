import { ArrowRight, CreditCard, ScanFace, Trophy } from 'lucide-react';
import { Link } from 'react-router';
import { authApi } from '../../api/auth';
import { coursesApi, enrollmentsApi, gradesApi, money, paymentsApi, timetableApi } from '../../api/campus';
import { Code, ErrorAlert, Loading } from '../../ui';
import { addDays, displayName, isoDay } from '../../ui/format';
import { useQuery } from '../../ui/hooks';
import { NextSession, nextSession } from './NextSession';

export function StudentHome() {
  const { data, error, reload } = useQuery('home-student', async () => {
    const [applications, sessions, invoices, marks, me] = await Promise.all([
      enrollmentsApi.mine(), timetableApi.sessions(isoDay(), addDays(isoDay(), 21)), paymentsApi.mine(), gradesApi.mine(), authApi.me(),
    ]);
    const mine = applications.find((a) => a.status === 'ENROLLED')!;
    const courses = await coursesApi.list({ fieldId: mine.fieldId, levelId: mine.levelId });
    return { mine, courses, sessions, due: invoices.filter((i) => i.status === 'PENDING'), marks, me };
  });
  if (!data) return error ? <ErrorAlert error={error} onRetry={reload} /> : <Loading />;

  const amount = data.due.reduce((sum, i) => sum + i.amount, 0);
  const graded = data.marks.filter((m) => m.ca !== null || m.exam !== null);
  return (
    <>
      <p className="classroom">{data.mine.fieldName} · {data.mine.levelCode} · {data.mine.academicYear}</p>
      <div className="home-top">
        <NextSession session={nextSession(data.sessions)} />
        <section className={`due ${amount ? 'due-open' : ''}`}>
          <p className="ticket-label"><CreditCard aria-hidden="true" />Pension</p>
          <strong>{amount ? money(amount) : 'Tout est réglé'}</strong>
          <p>{amount ? `Reste à payer : ${data.due.map((i) => i.label.toLowerCase()).join(', ')}.` : 'Aucune facture en attente.'}</p>
          <Link to="/payments" className={amount ? 'btn btn-primary' : undefined}>{amount ? 'Payer' : 'Mes reçus'}</Link>
        </section>
      </div>
      <div className="columns">
        <section className="panel">
          <header><h2>Mes matières</h2><Link to="/courses">Tout voir</Link></header>
          {data.courses.length === 0 && <p className="muted">Les matières de votre classe ne sont pas encore publiées.</p>}
          <ul className="rows">
            {data.courses.slice(0, 5).map((c) => (
              <li key={c.id}><span><Code>{c.code}</Code>{c.title}</span><small>{c.teacherEmail ? displayName(c.teacherEmail) : ''}</small></li>
            ))}
          </ul>
        </section>
        <section className="panel">
          <header><h2>Dernières notes</h2><Link to="/results">Mon relevé</Link></header>
          {graded.length === 0 && <p className="muted">Les notes apparaîtront dès leur publication.</p>}
          <ul className="rows">
            {graded.slice(0, 5).map((m) => (
              <li key={m.courseId}>
                <span><Trophy aria-hidden="true" />{m.title}</span>
                <strong>{m.final !== null ? `${m.final.toLocaleString('fr-FR')} / 20` : m.exam !== null ? `Examen ${m.exam}` : `CC ${m.ca}`}</strong>
              </li>
            ))}
          </ul>
        </section>
      </div>
      {!data.me.faceEnrolled && (
        <Link to="/account" className="nudge">
          <ScanFace aria-hidden="true" />
          <span><strong>Connectez-vous d’un regard</strong>Enregistrez votre visage pour ne plus taper votre mot de passe.</span>
          <ArrowRight aria-hidden="true" />
        </Link>
      )}
    </>
  );
}
