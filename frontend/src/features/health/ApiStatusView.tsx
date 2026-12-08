import type { ApiStatus } from './api-status';

interface ApiStatusViewProps {
  status: ApiStatus;
  onRetry: () => void;
}

/** Shows whether the backend API is reachable. Presentational: the data comes in as props. */
export function ApiStatusView({ status, onRetry }: ApiStatusViewProps) {
  if (status.state === 'checking') {
    return (
      <p role="status" className="api-status api-status--checking">
        Checking the API…
      </p>
    );
  }

  if (status.state === 'reachable') {
    return (
      <p role="status" className="api-status api-status--ok">
        <span aria-hidden="true">●</span> API reachable
      </p>
    );
  }

  return (
    <div role="alert" className="api-status api-status--error">
      <p>
        <span aria-hidden="true">●</span> API unreachable
      </p>
      <p className="api-status__detail">{status.message}</p>
      <button type="button" onClick={onRetry}>
        Retry
      </button>
    </div>
  );
}
