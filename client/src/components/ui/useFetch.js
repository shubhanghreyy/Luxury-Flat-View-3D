import { useCallback, useEffect, useState } from 'react';
import api, { errorMessage } from '../../api/client';

/** Tiny data hook: const { data, loading, error, reload } = useFetch('/societies', params) */
export default function useFetch(url, params) {
  const key = JSON.stringify(params || {});
  const [state, setState] = useState({ data: null, loading: !!url, error: null, status: null });
  const load = useCallback(
    async (signal) => {
      if (!url) return;
      setState((s) => ({ ...s, loading: true, error: null }));
      try {
        const res = await api.get(url, { params: JSON.parse(key), signal });
        setState({ data: res.data, loading: false, error: null, status: res.status });
      } catch (e) {
        if (e.name === 'CanceledError') return;
        setState({
          data: null,
          loading: false,
          error: errorMessage(e),
          status: e.response?.status || null,
        });
      }
    },
    [url, key]
  );
  useEffect(() => {
    const ctrl = new AbortController();
    load(ctrl.signal);
    return () => ctrl.abort();
  }, [load]);
  return { ...state, reload: () => load() };
}
