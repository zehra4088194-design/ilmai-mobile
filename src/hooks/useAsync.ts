import { useCallback, useEffect, useRef, useState } from 'react';
import { toMessage } from '@/services/api';

/**
 * Minimal load/refresh state for list screens. Re-fetches when `key` changes or `reload()` is called.
 * (State is only set from promise callbacks, never synchronously inside the effect.)
 */
export function useAsync<T>(fn: () => Promise<T>, key = '') {
  const fnRef = useRef(fn);
  useEffect(() => { fnRef.current = fn; });
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let alive = true;
    fnRef.current()
      .then((d) => { if (alive) { setData(d); setError(null); } })
      .catch((e: unknown) => { if (alive) setError(toMessage(e)); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [key, tick]);

  const reload = useCallback(async () => { setLoading(true); setError(null); setTick((t) => t + 1); }, []);
  return { data, loading, error, reload, setData };
}
