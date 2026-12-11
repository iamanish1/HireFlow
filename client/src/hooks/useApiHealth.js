import { useEffect, useState } from 'react';
import { api } from '../services/api.js';

export function useApiHealth() {
  const [status, setStatus] = useState('Checking connection');

  useEffect(() => {
    const controller = new AbortController();

    api.get('/health', { signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted) {
          setStatus(data?.status === 'ok' ? 'Connected' : 'Unexpected API response');
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setStatus('API unavailable');
        }
      });

    return () => controller.abort();
  }, []);

  return status;
}
