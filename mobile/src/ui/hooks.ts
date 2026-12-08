import { useFocusEffect } from '@react-navigation/native';
import { Platform } from 'react-native';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { authApi } from '../api/auth';
import { clearSession, getSession, subscribe } from '../api/session';

export function useAuth() {
  const session = useSyncExternalStore(subscribe, getSession);
  return { user: session?.user ?? null, isAdmin: session?.user.roles.includes('ADMIN') ?? false };
}

/** Ferme la session côté serveur, puis sur le téléphone même si le serveur ne répond pas. */
export async function logout(): Promise<void> {
  const session = getSession();
  await clearSession();
  if (session) await authApi.logout(session.refreshToken).catch(() => undefined);
}

/** Charge des données quand `key` change et à chaque retour sur l'écran. Ignore les réponses en retard. */
export function useQuery<T>(key: string, load: () => Promise<T>) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(true);
  const loadRef = useRef(load);
  loadRef.current = load;
  const request = useRef(0);

  const reload = useCallback(async () => {
    const id = ++request.current;
    setLoading(true);
    try {
      const result = await loadRef.current();
      if (id === request.current) {
        setData(result);
        setError(null);
      }
    } catch (e) {
      if (id === request.current) setError(e);
    } finally {
      if (id === request.current) setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => {
    void reload();
    return () => {
      request.current++;
    };
  }, [key, reload]));

  return { data, error, loading, reload };
}

/** Action déclenchée par l'utilisateur : suit l'attente et l'erreur. Renvoie true si elle a réussi. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  async function run(task: () => Promise<void>): Promise<boolean> {
    setBusy(true);
    setError(null);
    try {
      await task();
      return true;
    } catch (e) {
      setError(e);
      return false;
    } finally {
      setBusy(false);
    }
  }

  return { busy, error, run, setError };
}

export function useDebounced<T>(value: T, delay = 350): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

/** Fenêtre ouverte sur un écran. `replace` passe de l'une à l'autre (menu → formulaire). */
export function useDialog<T>() {
  const [dialog, open] = useState<T | null>(null);
  const close = () => open(null);
  // iOS refuse d'ouvrir une fenêtre tant que la précédente n'a pas fini de se fermer.
  function replace(next: T) {
    if (Platform.OS !== 'ios') return open(next);
    close();
    setTimeout(() => open(next), 400);
  }
  return { dialog, open, close, replace };
}
