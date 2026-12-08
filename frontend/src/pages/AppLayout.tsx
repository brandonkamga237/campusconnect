import { BookOpen, Building2, GraduationCap, Landmark, LayoutDashboard, LogOut, Map as MapIcon, Menu, Users, X } from 'lucide-react';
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
const ADMIN_SECTION = { title: 'Administration', links: [{ to: '/users', label: 'Comptes', icon: Users }] };

export function AppLayout() {
  const { user, isAdmin } = useAuth();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);

  const sections = isAdmin ? [...SECTIONS, ADMIN_SECTION] : SECTIONS;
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
