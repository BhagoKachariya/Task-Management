import { useCallback, useEffect, useState } from 'react';
import { api, errorMessage } from '../services/api';
export function useGet<T>(url: string, params?: object) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState('');
  const key = JSON.stringify(params ?? {});
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const c = new AbortController();
    api.get<T>(url, { params: JSON.parse(key), signal: c.signal })
      .then((r) => { setData(r.data); setError(''); })
      .catch((e) => { if (!c.signal.aborted) setError(errorMessage(e)); });
    return () => c.abort();
  }, [url, key, version]);
  return { data, error, reload: useCallback(() => setVersion((v) => v + 1), []) };
}
export type Options = Record<'users' | 'projects', { id: string; name: string }[]>;
export const pairs = (list: { id: string; name: string }[] = []) => list.map((x): [string, string] => [x.id, x.name]);
