import type { TokenResponse, UserSummary } from './types';

/** Session conservée dans le navigateur : elle survit à un rechargement et est commune aux onglets. */
export interface Session {
  accessToken: string;
  refreshToken: string;
  user: UserSummary;
}

const KEY = 'campusconnect.session';
const listeners = new Set<() => void>();
let cachedRaw: string | null | undefined;
let cached: Session | null = null;
let notice: string | null = null;

/** Message à afficher sur la page de connexion (session expirée, mot de passe changé…). */
export const getNotice = () => notice;
export const setNotice = (text: string | null) => {
  notice = text;
};

/** Renvoie toujours le même objet tant que la session n'a pas changé (exigé par useSyncExternalStore). */
export function getSession(): Session | null {
  const raw = localStorage.getItem(KEY);
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    try {
      cached = raw ? (JSON.parse(raw) as Session) : null;
    } catch {
      cached = null;
    }
  }
  return cached;
}

export function setSession(tokens: TokenResponse): Session {
  const session: Session = {
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
    user: tokens.user,
  };
  localStorage.setItem(KEY, JSON.stringify(session));
  notice = null;
  notify();
  return session;
}

export function clearSession(reason: string | null = null): void {
  notice = reason;
  localStorage.removeItem(KEY);
  notify();
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function notify() {
  listeners.forEach((l) => l());
}

// Connexion ou déconnexion dans un autre onglet.
window.addEventListener('storage', (e) => {
  if (e.key === KEY || e.key === null) notify();
});
