import { useRef } from 'react';
import { Link, Navigate, Outlet, useLocation } from 'react-router';
import { getNotice } from '../api/session';
import type { Role } from '../api/types';
import { ForbiddenPage } from '../pages/MessagePages';
import { EmptyState, Loading } from '../ui';
import { useSpace } from './space';
import { useAuth } from './useAuth';

/** Réserve les pages aux utilisateurs connectés, puis revient à la page demandée après connexion. */
export function RequireAuth() {
  const { user } = useAuth();
  const location = useLocation();
  const wasConnected = useRef(false);
  if (user) wasConnected.current = true;
  if (!user) {
    // Déconnexion volontaire (aucun message) : le prochain utilisateur repart du tableau de bord.
    const leftOnPurpose = wasConnected.current && !getNotice();
    const state = leftOnPurpose ? null : { from: location.pathname + location.search };
    return <Navigate to="/login" replace state={state} />;
  }
  return <Outlet />;
}

/** Matières, emploi du temps et résultats n'ont de sens qu'une fois inscrit. */
export function RequireEnrolled() {
  const space = useSpace();
  if (space === 'loading') return <Loading />;
  if (space !== 'candidate') return <Outlet />;
  return (
    <EmptyState title="Accessible après votre inscription">
      Cette page s’ouvre dès que votre inscription est confirmée. <Link to="/">Voir mes étapes</Link>
    </EmptyState>
  );
}

/** Confort d'affichage seulement : ce sont les services qui refusent réellement l'accès (403). */
export function RequireRole({ role }: { role: Role }) {
  const { hasRole } = useAuth();
  return hasRole(role) ? <Outlet /> : <ForbiddenPage />;
}

/** Appel et notes : enseignants et administration. */
export function RequireStaff() {
  const { hasRole } = useAuth();
  return hasRole('LECTURER') || hasRole('ADMIN') ? <Outlet /> : <ForbiddenPage />;
}
