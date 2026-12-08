import { ArrowRight, CreditCard, GraduationCap, ScanFace, TriangleAlert, Trophy } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { authApi } from '../../api/auth';
import { coursesApi, enrollmentsApi, gradesApi, money, paymentsApi, timetableApi, type Application } from '../../api/campus';
import { Button, Code, ErrorAlert, Loading } from '../../ui';
import { academicYear, addDays, displayName, formatDay, isoDay } from '../../ui/format';
import { useQuery } from '../../ui/hooks';
import { ApplicationForm } from './CandidateHome';
import { NextSession, nextSession } from './NextSession';

export function StudentHome() {
  const { data, error, reload } = useQuery('home-student', async () => {
    const [applications, sessions, invoices, marks, me] = await Promise.all([
      enrollmentsApi.mine(), timetableApi.sessions(isoDay(), addDays(isoDay(), 21)), paymentsApi.mine(), gradesApi.mine(), authApi.me(),
    ]);
    const mine = applications.find((a) => a.status === 'ENROLLED')!;
    const courses = await coursesApi.list({ fieldId: mine.fieldId, levelId: mine.levelId });
    return { applications, mine, courses, sessions, due: invoices.filter((i) => i.status === 'PENDING'), marks, me };
  });
  if (!data) return error ? <ErrorAlert error={error} onRetry={reload} /> : <Loading />;

  const amount = data.due.reduce((sum, i) => sum + i.amount, 0);
  // Après une réinscription, des versements de deux années peuvent attendre : on précise alors l'année.
  const severalYears = new Set(data.due.map((i) => i.enrollmentId)).size > 1;
  const dueLabels = data.due.map((i) => i.label.toLowerCase()
    + (severalYears ? ` (${data.applications.find((a) => a.id === i.enrollmentId)?.academicYear})` : '')
    + (i.dueDate ? ` avant le ${formatDay(i.dueDate)}` : ''));
  const late = data.due.filter((i) => i.overdue);
  const graded = data.marks.filter((m) => m.ca !== null || m.exam !== null);
  return (
    <>
      <p className="classroom">Matricule {data.mine.matricule} · {data.mine.fieldName} · {data.mine.levelCode} · {data.mine.academicYear}</p>
      <Reenrolment applications={data.applications} previous={data.mine} onSent={reload} />
      <div className="home-top">
        <NextSession session={nextSession(data.sessions)} />
        <section className={`due ${amount ? 'due-open' : ''}`}>
          <p className="ticket-label"><CreditCard aria-hidden="true" />Pension</p>
          <strong>{amount ? money(amount) : 'Tout est réglé'}</strong>
          <p>{amount ? `Reste à payer : ${dueLabels.join(', ')}.` : 'Aucune facture en attente.'}</p>
          {late.length > 0 && (
            <p className="late"><TriangleAlert aria-hidden="true" />Échéance dépassée : {late.map((i) => i.label.toLowerCase()).join(', ')}.</p>
          )}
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
                <strong>{m.final !== null ? `${m.final.toLocaleString('fr-FR')} / 20` : m.exam !== null ? `SN ${m.exam}` : `CC ${m.ca}`}</strong>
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

/** Quand une nouvelle année commence, l'étudiant dépose un nouveau dossier ; son matricule ne change pas. */
function Reenrolment({ applications, previous, onSent }: { applications: Application[]; previous: Application; onSent: () => void }) {
  const [applying, setApplying] = useState(false);
  const year = academicYear();
  if (previous.academicYear >= year) return null;
  const current = applications.find((a) => a.academicYear === year && a.status !== 'CANCELLED');
  const waiting = current?.status === 'SUBMITTED';
  const accepted = current?.status === 'APPROVED';
  return (
    <section className="nudge">
      <GraduationCap aria-hidden="true" />
      <span>
        <strong>Réinscription {year}</strong>
        {waiting ? 'Votre dossier est à l’étude.'
          : accepted ? 'Votre dossier est accepté : réglez les frais d’inscription.'
          : current?.status === 'REJECTED' ? `Dossier non retenu : ${current.reason}. Vous pouvez en déposer un nouveau.`
          : 'La nouvelle année est ouverte. Déposez votre dossier pour continuer.'}
      </span>
      {accepted && <Link to="/payments" className="btn btn-primary">Payer</Link>}
      {!waiting && !accepted && <Button onClick={() => setApplying(true)}>Me réinscrire</Button>}
      {applying && <ApplicationForm previous={previous} onClose={() => setApplying(false)} onSent={onSent} />}
    </section>
  );
}
