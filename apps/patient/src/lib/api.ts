import { useCallback, useEffect, useState } from 'react';

/**
 * Tiny data-fetching hook. Successful responses are kept in memory and in localStorage, so the
 * app still shows the last known information when the phone loses its connection (`stale`).
 */
const memory = new Map<string, unknown>();
const STORAGE_PREFIX = 'infodesk:api:';

function readStored<T>(path: string): T | undefined {
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + path);
    return raw ? (JSON.parse(raw) as T) : undefined;
  } catch {
    return undefined;
  }
}

function writeStored(path: string, data: unknown): void {
  try {
    localStorage.setItem(STORAGE_PREFIX + path, JSON.stringify(data));
  } catch {
    // storage full or blocked — the in-memory copy is enough
  }
}

export async function fetchJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(path, { signal, headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${path}`);
  return (await res.json()) as T;
}

export interface ApiState<T> {
  data: T | undefined;
  loading: boolean;
  error: boolean;
  /** Showing a saved copy because the network request failed. */
  stale: boolean;
  reload: () => void;
}

export function useApi<T>(path: string): ApiState<T> {
  const [state, setState] = useState(() => {
    const cached = (memory.get(path) as T | undefined) ?? readStored<T>(path);
    return { data: cached, loading: true, error: false, stale: false };
  });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const ctrl = new AbortController();
    fetchJson<T>(path, ctrl.signal)
      .then((data) => {
        memory.set(path, data);
        writeStored(path, data);
        setState({ data, loading: false, error: false, stale: false });
      })
      .catch((err: unknown) => {
        if (ctrl.signal.aborted) return;
        console.warn(err);
        setState((s) => ({ data: s.data, loading: false, error: !s.data, stale: !!s.data }));
      });
    return () => ctrl.abort();
  }, [path, attempt]);

  const reload = useCallback(() => {
    setState((s) => ({ ...s, loading: true, error: false }));
    setAttempt((a) => a + 1);
  }, []);

  return { ...state, reload };
}
