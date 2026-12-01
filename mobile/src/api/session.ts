import { deleteSession, loadSession, saveSession } from './storage';
import type { TokenResponse, UserSummary } from './types';

export interface Session {
  accessToken: string;
  refreshToken: string;
  user: UserSummary;
}

const listeners = new Set<() => void>();
let current: Session | null = null;
let notice: string | null = null;

/** Message à afficher sur l'écran de connexion (session expirée, mot de passe changé…). */
export const getNotice = () => notice;
export const getSession = () => current;

/** Au démarrage : retrouve la session enregistrée. */
export async function restoreSession(): Promise<void> {
  try {
    const raw = await loadSession();
    current = raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    current = null;
  }
  notify();
}

export async function setSession(tokens: TokenResponse): Promise<Session> {
  current = { accessToken: tokens.accessToken, refreshToken: tokens.refreshToken, user: tokens.user };
  notice = null;
  const session = current;
  // Enregistrer avant de continuer : perdre un refresh token à usage unique, c'est perdre la session.
  await saveSession(JSON.stringify(session)).catch(() => undefined);
  notify();
  return session;
}

export async function clearSession(reason: string | null = null): Promise<void> {
  current = null;
  notice = reason;
  notify();
  await deleteSession().catch(() => undefined);
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function notify() {
  listeners.forEach((l) => l());
}
