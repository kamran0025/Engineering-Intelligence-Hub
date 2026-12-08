import { Navigate, Outlet, useLocation } from 'react-router';
import { useAppSelector } from '@/app/hooks';
import { ErrorState } from '@/components/states/ErrorState';
import { FullPageSpinner } from '@/components/states/FullPageSpinner';
import { getErrorMessage } from '@/lib/api-error';
import { useGetMeQuery } from '../api';
import { selectAuthStatus } from '../auth.slice';

/** Protects every route inside it: spinner while checking, `/login?redirect=…` when logged out. */
export function RequireAuth() {
  const status = useAppSelector(selectAuthStatus);
  const { error, refetch, isFetching } = useGetMeQuery();
  const location = useLocation();

  if (status === 'authenticated') return <Outlet />;

  if (status === 'unauthenticated') {
    const redirect = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?redirect=${redirect}`} replace />;
  }

  // Still checking. If the check failed without a 401 (API down), show why, with Retry.
  if (error && !isFetching) {
    return (
      <main className="mx-auto max-w-lg p-6 pt-24">
        <ErrorState
          title="Can't check your session"
          message={getErrorMessage(error)}
          onRetry={() => void refetch()}
        />
      </main>
    );
  }
  return <FullPageSpinner label="Checking your session…" />;
}
