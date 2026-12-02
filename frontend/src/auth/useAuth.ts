import { useSyncExternalStore } from 'react';
import { authApi } from '../api/auth';
import { clearSession, getSession, subscribe } from '../api/session';
import type { Role } from '../api/types';

export function useAuth() {
  const session = useSyncExternalStore(subscribe, getSession);
  const roles = session?.user.roles ?? [];
  return {
    user: session?.user ?? null,
    hasRole: (role: Role) => roles.includes(role),
    isAdmin: roles.includes('ADMIN'),
  };
}

/** Ferme la session côté serveur, puis dans le navigateur même si le serveur ne répond pas. */
export async function logout(): Promise<void> {
  const session = getSession();
  clearSession();
  if (session) await authApi.logout(session.refreshToken).catch(() => undefined);
}
