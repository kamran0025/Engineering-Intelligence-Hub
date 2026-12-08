import { useCallback, useEffect, useState } from 'react';
import { http } from '@/lib/http';
import { describeHttpError } from '@/lib/http-error';
import type { ApiStatus } from './api-status';

/** Calls GET /health on mount and on `retry()`. */
export function useApiStatus(): { status: ApiStatus; retry: () => void } {
  const [status, setStatus] = useState<ApiStatus>({ state: 'checking' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    http
      .get('/health', { signal: controller.signal })
      .then(() => setStatus({ state: 'reachable' }))
      .catch((error: unknown) => {
        if (!controller.signal.aborted)
          setStatus({ state: 'unreachable', message: describeHttpError(error) });
      });
    return () => controller.abort();
  }, [attempt]);

  const retry = useCallback(() => {
    setStatus({ state: 'checking' });
    setAttempt((n) => n + 1);
  }, []);

  return { status, retry };
}
