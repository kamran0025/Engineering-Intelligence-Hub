import { getErrorMessage } from '@/lib/api-error';
import { useGetHealthQuery } from './api';
import type { ApiStatus } from './api-status';
import { ApiStatusView } from './ApiStatusView';

/** Live API status (`GET /health`) for the login page. */
export function ApiStatusLine() {
  const { isSuccess, isFetching, error, refetch } = useGetHealthQuery();

  let status: ApiStatus;
  if (isFetching) status = { state: 'checking' };
  else if (isSuccess) status = { state: 'reachable' };
  else status = { state: 'unreachable', message: getErrorMessage(error) };

  return <ApiStatusView status={status} onRetry={() => void refetch()} />;
}
