import { useSpace } from '../auth/space';
import { useAuth } from '../auth/useAuth';
import { Loading } from '../ui';
import { displayName } from '../ui/format';
import { useTitle } from '../ui/hooks';
import { Seats } from '../ui/Seats';
import { AdminHome } from './home/AdminHome';
import { CandidateHome } from './home/CandidateHome';
import { LecturerHome } from './home/LecturerHome';
import { StudentHome } from './home/StudentHome';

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
