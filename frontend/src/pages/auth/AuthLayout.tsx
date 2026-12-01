import { Outlet } from 'react-router';
import { Logo, Seats } from '../../ui/Seats';

export function AuthLayout() {
  return (
    <div className="auth">
      <aside className="auth-hero">
        <Logo />
        <div className="auth-pitch">
          <p className="auth-title">Votre place est ici.</p>
          <p>Un seul compte pour vos études, vos enseignements et l’administration de l’université.</p>
        </div>
        <Seats rows={12} lit={14} />
      </aside>
      <main className="auth-main">
        <div className="auth-card">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
