import { ErrorState } from '@/components/states/ErrorState';

/** Shown when a route crashes while rendering, instead of a blank page. */
export function RouteErrorPage() {
  return (
    <main className="mx-auto max-w-lg p-6 pt-24">
      <ErrorState
        title="This page crashed"
        message="An unexpected error happened. Reload the page to try again."
        onRetry={() => window.location.reload()}
      />
    </main>
  );
}
