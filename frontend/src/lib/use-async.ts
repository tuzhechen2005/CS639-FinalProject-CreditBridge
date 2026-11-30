import { useCallback, useEffect, useState } from 'react';

export interface AsyncState<T> {
  data: T | undefined;
  error: Error | undefined;
  loading: boolean;
  /** Run the call again (keeps showing the old data meanwhile). */
  reload: () => void;
  /** Replace the data, e.g. with the response of a later call. */
  setData: (data: T) => void;
}

/** Runs `load` when `key` changes and tracks loading, data and error. Ignores stale responses. */
export function useAsync<T>(load: () => Promise<T>, key: unknown): AsyncState<T> {
  const [data, setData] = useState<T>();
  const [error, setError] = useState<Error>();
  const [loading, setLoading] = useState(true);
  const [run, setRun] = useState(0);

  useEffect(() => {
    let current = true;
    setLoading(true);
    setError(undefined);
    load()
      .then((value) => current && setData(value))
      .catch((e: unknown) => current && setError(e instanceof Error ? e : new Error(String(e))))
      .finally(() => current && setLoading(false));
    return () => {
      current = false;
    };
    // `load` is a new function each render; `key` says when to call it again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, run]);

  const reload = useCallback(() => setRun((n) => n + 1), []);
  return { data, error, loading, reload, setData };
}
