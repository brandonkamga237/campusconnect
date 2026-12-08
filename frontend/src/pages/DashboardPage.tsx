import { ArrowRight, CalendarDays, CreditCard, MapPin, PenLine, ScanFace, Trophy } from 'lucide-react';
import { Link } from 'react-router';
import { authApi } from '../api/auth';
import {
  coursesApi, enrollmentsApi, gradesApi, money, paymentsApi, timetableApi, type Session,
} from '../api/campus';
import { useSpace } from '../auth/space';
import { useAuth } from '../auth/useAuth';
import { Code, ErrorAlert, Loading } from '../ui';
import { DAYS, displayName, formatDate, todayIndex } from '../ui/format';
import { useQuery, useTitle } from '../ui/hooks';
import { SeatMap } from '../ui/SeatMap';
import { Seats } from '../ui/Seats';
import { AdminHome } from './home/AdminHome';
import { CandidateHome } from './home/CandidateHome';

const today = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());

export function DashboardPage() {
  useTitle('Accueil');
  const { user } = useAuth();
  const space = useSpace();
  if (!user) return null;
  const first = displayName(user.email).split(' ')[0];
  return (
    <>
      <header className="welcome">
        <div>
          <p className="welcome-date">{today}</p>
          <h1>{space === 'admin' ? 'Le campus aujourd’hui' : space === 'candidate' ? `Bienvenue ${first}` : `Bonjour ${first}`}</h1>
        </div>
        <Seats rows={7} lit={6} className="welcome-seats" />
      </header>
      {space === 'loading' && <Loading />}
      {space === 'admin' && <AdminHome />}
      {space === 'lecturer' && <LecturerHome />}
      {space === 'candidate' && <CandidateHome />}
      {space === 'student' && <StudentHome />}
    </>
  );
}

/** La prochaine séance à partir d'aujourd'hui, en faisant le tour de la semaine. */
function nextSession(sessions: Session[]): Session | undefined {
  const now = new Date().toTimeString().slice(0, 5);
  const distance = (s: Session) => {
    const days = (s.weekday - todayIndex() + 7) % 7;
    return (days === 0 && s.endsAt < now ? 7 : days) * 10000 + Number(s.startsAt.replace(':', ''));
  };
  return [...sessions].sort((a, b) => distance(a) - distance(b))[0];
}

function NextSession({ session }: { session: Session | undefined }) {
  return (
    <section className="ticket">
      <p className="ticket-label"><CalendarDays aria-hidden="true" />Prochaine séance</p>
      {session ? (
        <>
          <h2>{session.courseTitle}</h2>
          <p className="ticket-when">{session.weekday === todayIndex() ? 'Aujourd’hui' : DAYS[session.weekday]} · {session.startsAt} – {session.endsAt}</p>
          <p className="ticket-room"><MapPin aria-hidden="true" />{session.room}</p>
        </>
      ) : <h2>Rien de planifié pour l’instant</h2>}
      <Link to="/timetable">Voir la semaine<ArrowRight aria-hidden="true" /></Link>
    </section>
  );
}

function StudentHome() {
  const { data, error, reload } = useQuery('home-student', async () => {
    const [sessions, invoices, grades, enrollments, me] = await Promise.all([
      timetableApi.mine(), paymentsApi.mine(), gradesApi.mine(), enrollmentsApi.mine(), authApi.me(),
    ]);
    return { sessions, due: invoices.filter((i) => i.status === 'PENDING'), grades, enrollments, me };
  });
  if (error) return <ErrorAlert error={error} onRetry={reload} />;
  if (!data) return <Loading />;
  const courses = data.enrollments.filter((e) => e.status === 'CONFIRMED');
  const amount = data.due.reduce((sum, i) => sum + i.amount, 0);
  return (
    <>
      <div className="home-top">
        <NextSession session={nextSession(data.sessions)} />
        <section className={`due ${amount ? 'due-open' : ''}`}>
          <p className="ticket-label"><CreditCard aria-hidden="true" />Frais</p>
          <strong>{amount ? money(amount) : 'Tout est réglé'}</strong>
          <p>{amount ? 'à régler pour confirmer votre place' : 'Aucune facture en attente.'}</p>
          <Link to="/enrollments" className={amount ? 'btn btn-primary' : undefined}>{amount ? 'Régler maintenant' : 'Mes inscriptions'}</Link>
        </section>
      </div>
      <div className="columns">
        <section className="panel">
          <header><h2>Mes cours</h2><Link to="/courses">Catalogue</Link></header>
          {courses.length === 0 && <p className="muted">Aucun cours confirmé. Parcourez le catalogue pour réserver votre place.</p>}
          <ul className="rows">
            {courses.map((e) => <li key={e.id}><span><Code>{e.courseCode}</Code>{e.courseTitle}</span><small>depuis le {formatDate(e.createdAt)}</small></li>)}
          </ul>
        </section>
        <section className="panel">
          <header><h2>Dernières notes</h2><Link to="/results">Tout voir</Link></header>
          {data.grades.length === 0 && <p className="muted">Les notes apparaîtront dès leur publication.</p>}
          <ul className="rows">
            {data.grades.slice(0, 4).map((g) => <li key={g.courseId}><span><Trophy aria-hidden="true" />{g.courseTitle}</span><strong>{g.score} / 20</strong></li>)}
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

function LecturerHome() {
  const { data, error, reload } = useQuery('home-lecturer', async () => {
    const [courses, seats, sessions] = await Promise.all([coursesApi.list(true), enrollmentsApi.seats(), timetableApi.mine()]);
    return { courses, taken: new Map(seats.map((s) => [s.courseId, s.taken])), sessions };
  });
  if (error) return <ErrorAlert error={error} onRetry={reload} />;
  if (!data) return <Loading />;
  return (
    <>
      <div className="home-top">
        <NextSession session={nextSession(data.sessions)} />
        <section className="due">
          <p className="ticket-label"><PenLine aria-hidden="true" />Suivi des classes</p>
          <strong>{data.courses.length} cours</strong>
          <p>Faites l’appel et publiez les notes de vos étudiants.</p>
          <Link to="/teaching" className="btn btn-primary">Ouvrir mes classes</Link>
        </section>
      </div>
      <section className="panel">
        <header><h2>Mes cours</h2></header>
        {data.courses.length === 0 && <p className="muted">Aucun cours ne vous est encore confié.</p>}
        <div className="fill-list">
          {data.courses.map((c) => (
            <div key={c.id}><span><Code>{c.code}</Code><strong>{c.title}</strong></span><SeatMap taken={data.taken.get(c.id) ?? 0} capacity={c.capacity} /></div>
          ))}
        </div>
      </section>
    </>
  );
}
