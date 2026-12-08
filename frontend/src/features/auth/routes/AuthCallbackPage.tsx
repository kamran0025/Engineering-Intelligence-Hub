import { Navigate } from 'react-router';
import { useState } from 'react';
import { FullPageSpinner } from '@/components/states/FullPageSpinner';
import { consumePostLoginRedirect } from '@/lib/redirect';
import { useGetMeQuery } from '../api';

/** The backend redirects here after setting the session cookies. Wait for `/me`, then go on. */
export function AuthCallbackPage() {
  const { isSuccess, isError } = useGetMeQuery();
  // Read once: consuming it twice (StrictMode renders twice) would lose the saved path.
  const [target] = useState(consumePostLoginRedirect);

  if (isSuccess) return <Navigate to={target} replace />;
  if (isError) return <Navigate to="/login?error=callback_failed" replace />;
  return <FullPageSpinner label="Signing you in…" />;
}
