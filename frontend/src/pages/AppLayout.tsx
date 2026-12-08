import {
  Bell, BookOpen, Building2, CalendarDays, ChartColumn, ClipboardList, GraduationCap, Landmark, LayoutDashboard,
  Library, LogOut, Map as MapIcon, Menu, PenLine, Trophy, Users, X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { logout, useAuth } from '../auth/useAuth';
import { IconButton } from '../ui';
import { ROLE_LABELS } from '../ui/format';
import { Logo } from '../ui/Seats';

const SECTIONS = [
  {
    title: null,
    links: [
      { to: '/', label: 'Tableau de bord', icon: LayoutDashboard },
      { to: '/plan', label: 'Plan académique', icon: MapIcon },
    ],
  },
  {
    title: 'Référentiel',
    links: [
      { to: '/faculties', label: 'Facultés', icon: Landmark },
      { to: '/departments', label: 'Départements', icon: Building2 },
      { to: '/fields', label: 'Filières', icon: BookOpen },
      { to: '/cycles', label: 'Cycles et niveaux', icon: GraduationCap },
    ],
  },
];
const ADMIN_SECTION = {
  title: 'Administration',
  links: [{ to: '/users', label: 'Comptes', icon: Users }, { to: '/reports', label: 'Rapports', icon: ChartColumn }],
};

/** Le menu du campus dépend du rôle ; les services revérifient de toute façon les droits. */
function campusSection(hasRole: (role: 'STUDENT' | 'LECTURER' | 'ADMIN') => boolean) {
  const links = [{ to: '/courses', label: 'Cours', icon: Library }];
  if (hasRole('STUDENT')) links.push({ to: '/enrollments', label: 'Mes inscriptions', icon: ClipboardList },
    { to: '/results', label: 'Mes résultats', icon: Trophy });
  if (hasRole('ADMIN')) links.push({ to: '/enrollments', label: 'Inscriptions et paiements', icon: ClipboardList });
  if (hasRole('ADMIN') || hasRole('LECTURER')) links.push({ to: '/teaching', label: 'Notes et présences', icon: PenLine });
  links.push({ to: '/timetable', label: 'Emploi du temps', icon: CalendarDays },
    { to: '/notifications', label: 'Notifications', icon: Bell });
  return { title: 'Campus', links };
}

export function AppLayout() {
  const { user, isAdmin, hasRole } = useAuth();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);

  const [home, reference] = SECTIONS;
  const sections = [home, campusSection(hasRole), reference, ...(isAdmin ? [ADMIN_SECTION] : [])];
  return (
    <div className="app">
      <a className="skip-link" href="#contenu">Aller au contenu</a>
      <header className="topbar">
        <Link to="/"><Logo /></Link>
        <IconButton label={open ? 'Fermer le menu' : 'Ouvrir le menu'} aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? <X /> : <Menu />}
        </IconButton>
      </header>

      <aside className={`sidebar ${open ? 'sidebar-open' : ''}`}>
        <Link to="/" className="sidebar-logo"><Logo /></Link>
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
              <span className="avatar">{user.email[0].toUpperCase()}</span>
              <span className="sidebar-identity">
                <strong>{user.email}</strong>
                <small>{user.roles.map((r) => ROLE_LABELS[r]).join(', ')}</small>
              </span>
            </Link>
            <IconButton label="Se déconnecter" onClick={() => void logout()}><LogOut /></IconButton>
          </div>
        )}
      </aside>

      <main id="contenu" className="content" tabIndex={-1}><Outlet /></main>
    </div>
  );
}
