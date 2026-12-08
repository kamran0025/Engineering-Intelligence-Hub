import { Button } from '@/components/ui/button';
import type { ApiStatus } from './api-status';

interface ApiStatusViewProps {
  status: ApiStatus;
  onRetry: () => void;
}

/** Shows whether the backend API is reachable. Presentational: the data comes in as props. */
export function ApiStatusView({ status, onRetry }: ApiStatusViewProps) {
  if (status.state === 'checking') {
    return (
      <p role="status" className="text-center text-sm text-muted-foreground">
        Checking the API…
      </p>
    );
  }

  if (status.state === 'reachable') {
    return (
      <p role="status" className="text-center text-sm text-muted-foreground">
        <span aria-hidden="true" className="text-green-600">
          ●
        </span>{' '}
        API reachable
      </p>
    );
  }

  return (
    <div role="alert" className="flex flex-col items-center gap-1 text-center text-sm">
      <p>
        <span aria-hidden="true" className="text-destructive">
          ●
        </span>{' '}
        API unreachable
      </p>
      <p className="text-muted-foreground">{status.message}</p>
      <Button variant="outline" size="sm" onClick={onRetry}>
        Retry
      </Button>
    </div>
  );
}
