import { useCallback, useEffect, useRef, useState } from 'react';

interface QueryState<T> {
  data: T | undefined;
  error: unknown;
  loading: boolean;
}

/**
 * Charge des données et les recharge quand `key` change. Les données précédentes restent affichées
 * pendant le rechargement, et une réponse arrivée en retard est ignorée.
 */
export function useQuery<T>(key: string, load: () => Promise<T>) {
  const [state, setState] = useState<QueryState<T>>({ data: undefined, error: null, loading: true });
  const [version, setVersion] = useState(0);
  const loadRef = useRef(load);
  loadRef.current = load;

  useEffect(() => {
    let stale = false;
    setState((s) => ({ ...s, loading: true }));
    loadRef.current().then(
      (data) => !stale && setState({ data, error: null, loading: false }),
      (error: unknown) => !stale && setState((s) => ({ ...s, error, loading: false })),
    );
    return () => {
      stale = true;
    };
  }, [key, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { ...state, reload };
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

export function useDebounced<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

export function useTitle(title: string) {
  useEffect(() => {
    document.title = `${title} · CampusConnect`;
  }, [title]);
}
