import { useRef } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router';
import { getNotice } from '../api/session';
import type { Role } from '../api/types';
import { ForbiddenPage } from '../pages/MessagePages';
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

/** Confort d'affichage seulement : ce sont les services qui refusent réellement l'accès (403). */
export function RequireRole({ role }: { role: Role }) {
  const { hasRole } = useAuth();
  return hasRole(role) ? <Outlet /> : <ForbiddenPage />;
}
