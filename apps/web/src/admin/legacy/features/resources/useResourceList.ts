// @ts-nocheck
import { useCallback, useEffect, useState } from 'react';
import { extractList, extractPagination } from '../../utils/collection';
import { getApiError } from '../../system/apiError';

export function useResourceList(loader, initialParams = {}) {
  const [params, setParams] = useState(initialParams);
  const [rows, setRows] = useState([]);
  const [payload, setPayload] = useState(null);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await loader(params);
      setPayload(data);
      setRows(extractList(data));
      setPagination(extractPagination(data, params.page || 1, params.limit || 20));
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setLoading(false);
    }
  }, [loader, params]);

  useEffect(() => {
    load();
  }, [load]);

  // Retry a failed load automatically when connectivity returns or a saved
  // session finishes refreshing, without refreshing the entire website.
  useEffect(() => {
    if (!error) return;
    window.addEventListener('online', load);
    window.addEventListener('perfumia-auth-changed', load);
    return () => {
      window.removeEventListener('online', load);
      window.removeEventListener('perfumia-auth-changed', load);
    };
  }, [error, load]);

  const patchParams = useCallback((next) => {
    setParams((current) => ({ ...current, ...next }));
  }, []);

  return { params, setParams, patchParams, rows, payload, pagination, loading, error, reload: load };
}
