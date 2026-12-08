import { useState } from 'react';
import { useNavigate } from 'react-router';
import { api } from '@/app/api';
import { useAppDispatch } from '@/app/hooks';
import { isApiError } from '@/lib/api-error';
import { useLogoutMutation } from './api';
import { sessionEnded } from './auth.slice';

/**
 * Logs out: `POST /auth/logout` (the backend clears the cookies), then forget everything client-side and go to /login.
 * If the API can't be reached, the cookies are still set, so we stay logged in and show the error.
 */
export function useLogout() {
  const [logoutRequest, { isLoading }] = useLogoutMutation();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);

  async function logout(): Promise<void> {
    setError(null);
    try {
      await logoutRequest().unwrap();
    } catch (err) {
      setError(isApiError(err) ? err.message : 'Could not log out. Please try again.');
      return;
    }
    dispatch(sessionEnded());
    dispatch(api.util.resetApiState());
    void navigate('/login', { replace: true });
  }

  return { logout, isLoggingOut: isLoading, error };
}
