import { ApiError } from './errors';
import { clearSession, getSession, setSession, type Session } from './session';
import type { TokenResponse } from './types';

type Query = Record<string, string | number | null | undefined>;

interface Options {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  query?: Query;
  /** Corps JSON. */
  body?: unknown;
  /** Corps multipart (photos). */
  form?: FormData;
  /** false : endpoint public, aucun jeton envoyé et un 401 n'est pas une session expirée. */
  auth?: boolean;
  /** 'blob' : la réponse est un fichier (justificatif), pas du JSON. */
  as?: 'json' | 'blob';
}

export async function request<T>(path: string, options: Options = {}): Promise<T> {
  const needsAuth = options.auth !== false;
  const session = needsAuth ? getSession() : null;
  let response = await send(path, options, session);

  // Access token expiré : on le renouvelle une fois, puis on rejoue la requête.
  if (response.status === 401 && session) {
    const renewed = await renewSession(session);
    if (!renewed) throw new ApiError(401, 'SESSION_EXPIRED', '');
    response = await send(path, options, renewed);
  }

  if (!response.ok) throw await toApiError(response);
  if (options.as === 'blob') return (await response.blob()) as T;
  // 202 et 204 arrivent sans corps.
  const text = await response.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

async function send(path: string, options: Options, session: Session | null): Promise<Response> {
  const headers: Record<string, string> = { Accept: options.as === 'blob' ? '*/*' : 'application/json' };
  if (session) headers.Authorization = `Bearer ${session.accessToken}`;
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  try {
    return await fetch(path + toQueryString(options.query), {
      method: options.method ?? 'GET',
      headers,
      body: options.form ?? (options.body !== undefined ? JSON.stringify(options.body) : undefined),
    });
  } catch {
    throw new ApiError(0, 'GATEWAY_UNREACHABLE', '');
  }
}

function toQueryString(query?: Query): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== null && value !== undefined && value !== '') params.set(key, String(value));
  }
  const text = params.toString();
  return text ? `?${text}` : '';
}

async function toApiError(response: Response): Promise<ApiError> {
  let body: { code?: string; detail?: string; errors?: { field: string; message: string }[] } = {};
  try {
    body = await response.json();
  } catch {
    // La gateway répond sans corps à un 401, par exemple.
  }
  const fallback =
    response.status === 401 ? 'SESSION_EXPIRED'
    : response.status === 403 ? 'FORBIDDEN'
    : response.status >= 502 && response.status <= 504 ? 'SERVICE_UNAVAILABLE'
    : '';
  const retryAfter = Number(response.headers.get('Retry-After'));
  return new ApiError(response.status, body.code ?? fallback, body.detail ?? '', body.errors, retryAfter || null);
}

// --- renouvellement de session ----------------------------------------------------------------
//
// Le refresh token est à usage unique : le présenter deux fois est traité comme un vol et ferme
// toutes les sessions. Il ne faut donc jamais lancer deux renouvellements en parallèle :
//   - dans un onglet, les requêtes partagent la même promesse ;
//   - entre onglets, un verrou du navigateur (Web Locks) les fait passer un par un, et chacun
//     relit la session avant d'agir, au cas où un autre l'aurait déjà renouvelée.

let pending: Promise<Session | null> | null = null;

function renewSession(used: Session): Promise<Session | null> {
  pending ??= withLock(() => doRenew(used)).finally(() => {
    pending = null;
  });
  return pending;
}

async function doRenew(used: Session): Promise<Session | null> {
  const current = getSession();
  if (!current) return null;
  if (current.accessToken !== used.accessToken) return current;

  const response = await send(
    '/api/auth/refresh',
    { method: 'POST', body: { refreshToken: current.refreshToken } },
    null,
  );
  if (response.ok) return setSession((await response.json()) as TokenResponse);
  if (response.status === 401) {
    clearSession('Votre session a expiré. Reconnectez-vous.');
    return null;
  }
  throw await toApiError(response); // panne passagère : on garde la session
}

function withLock<T>(task: () => Promise<T>): Promise<T> {
  if (!navigator.locks) return task();
  return navigator.locks.request('campusconnect.refresh', task) as Promise<T>;
}
