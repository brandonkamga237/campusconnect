import {
  Bell, BookOpen, Building2, CalendarDays, ChartColumn, ClipboardCheck, ClipboardList, CreditCard, GraduationCap, House, Landmark,
  Library, LogOut, Map as MapIcon, Menu, PenLine, Trophy, Users, X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { enrollmentsApi } from '../api/campus';
import { SPACE_LABELS, SpaceContext, type Space } from '../auth/space';
import { logout, useAuth } from '../auth/useAuth';
import { IconButton } from '../ui';
import { displayName, initials } from '../ui/format';
import { useQuery } from '../ui/hooks';
import { Logo } from '../ui/Seats';

const link = (to: string, label: string, icon: typeof Bell) => ({ to, label, icon });
type Section = { title: string | null; links: ReturnType<typeof link>[] };

/** Un menu par espace ; les droits sont de toute façon vérifiés côté serveur. */
const MENUS: Record<Space, Section[]> = {
  loading: [{ title: null, links: [link('/', 'Accueil', House)] }],
  candidate: [{ title: null, links: [link('/', 'Mon inscription', House), link('/payments', 'Frais et paiements', CreditCard),
    link('/plan', 'Les formations', MapIcon), link('/notifications', 'Notifications', Bell)] }],
  student: [
    { title: null, links: [link('/', 'Accueil', House), link('/courses', 'Mes matières', Library),
      link('/timetable', 'Emploi du temps', CalendarDays), link('/results', 'Mes résultats', Trophy),
      link('/notifications', 'Notifications', Bell)] },
    { title: 'Mon dossier', links: [link('/payments', 'Frais et paiements', CreditCard), link('/plan', 'Les formations', MapIcon)] },
  ],
  lecturer: [{ title: null, links: [link('/', 'Accueil', House), link('/rollcall', 'Appel', ClipboardCheck),
    link('/teaching', 'Mes classes', Users), link('/timetable', 'Emploi du temps', CalendarDays),
    link('/notifications', 'Notifications', Bell)] }],
  admin: [
    { title: null, links: [link('/', 'Vue d’ensemble', House), link('/reports', 'Rapports', ChartColumn)] },
    { title: 'Scolarité', links: [link('/enrollments', 'Dossiers de candidature', ClipboardList), link('/payments', 'Paiements', CreditCard),
      link('/users', 'Comptes', Users)] },
    { title: 'Enseignement', links: [link('/courses', 'Matières', Library), link('/timetable', 'Emploi du temps', CalendarDays),
      link('/rollcall', 'Appel', ClipboardCheck), link('/teaching', 'Classes et notes', PenLine)] },
    { title: 'Organisation des études', links: [link('/plan', 'Plan académique', MapIcon), link('/faculties', 'Facultés', Landmark),
      link('/departments', 'Départements', Building2), link('/fields', 'Filières', BookOpen), link('/cycles', 'Cycles et niveaux', GraduationCap)] },
  ],
};

/** Détermine l'espace : on n'entre sur le campus qu'une fois inscrit. */
function useCurrentSpace(pathname: string): Space {
  const { user, hasRole } = useAuth();
  const staff: Space | null = hasRole('ADMIN') ? 'admin' : hasRole('LECTURER') ? 'lecturer' : null;
  const mine = useQuery(`space:${user?.id}:${pathname}`, () => (staff ? Promise.resolve([]) : enrollmentsApi.mine()));
  const confirmed = mine.data?.some((e) => e.status === 'ENROLLED');
  // Tant que l'accès n'est pas ouvert, on surveille la validation du dossier et le paiement.
  const waiting = !staff && !confirmed;
  const { reload } = mine;
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(reload, 4000);
    return () => clearInterval(timer);
  }, [waiting, reload]);
  if (staff) return staff;
  if (!mine.data) return mine.error ? 'candidate' : 'loading';
  return confirmed ? 'student' : 'candidate';
}

export function AppLayout() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const space = useCurrentSpace(pathname);
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);

  const sections = MENUS[space];
  return (
    <SpaceContext value={space}>
    <div className={`app app-${space}`}>
      <a className="skip-link" href="#contenu">Aller au contenu</a>
      <header className="topbar">
        <Link to="/"><Logo /></Link>
        <IconButton label={open ? 'Fermer le menu' : 'Ouvrir le menu'} aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? <X /> : <Menu />}
        </IconButton>
      </header>

      <aside className={`sidebar ${open ? 'sidebar-open' : ''}`}>
        <Link to="/" className="sidebar-logo"><Logo /></Link>
        <p className="space-name">{SPACE_LABELS[space]}</p>
        <nav aria-label="Navigation principale">
          {sections.map((section) => (
            <div key={section.title ?? 'main'} className="nav-section">
              {section.title && <p>{section.title}</p>}
              {section.links.map(({ to, label, icon: Icon }) => (
                <NavLink key={to} to={to} end={to === '/'}><Icon aria-hidden="true" />{label}</NavLink>
              ))}
            </div>
          ))}
        </nav>
        {user && (
          <div className="sidebar-user">
            <Link to="/account" title="Mon compte">
              <span className="avatar">{initials(user.email)}</span>
              <span className="sidebar-identity">
                <strong>{displayName(user.email)}</strong>
                <small>{user.email}</small>
              </span>
            </Link>
            <IconButton label="Se déconnecter" onClick={() => void logout()}><LogOut /></IconButton>
          </div>
        )}
      </aside>

      <main id="contenu" className="content" tabIndex={-1}><Outlet /></main>
    </div>
    </SpaceContext>
  );
}
