import { useCallback, useEffect, useState } from 'react';
import { api } from './api';

/** Load a list from /api/admin<path>, with reload(). */
export function useList<T>(path: string | null) {
  const [rows, setRows] = useState<T[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(() => {
    if (!path) return;
    api<T[]>(path)
      .then((r) => {
        setRows(r);
        setError(null);
      })
      .catch((e: Error) => setError(e.message));
  }, [path]);
  useEffect(reload, [reload]);
  return { rows, error, reload, setRows };
}
