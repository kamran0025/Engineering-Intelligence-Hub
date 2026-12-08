import { API_URL } from '@/lib/env';
import type { LoginErrorCode } from '@/types/api';

/** The backend route that starts the GitHub login. A full-page navigation, never an XHR. */
export const GITHUB_LOGIN_URL = `${API_URL}/auth/github`;

const MESSAGES: Record<LoginErrorCode, string> = {
  access_denied: 'You cancelled the GitHub authorization. Log in again when you are ready.',
  state_mismatch: 'The login link expired or was tampered with. Please try again.',
  github_error: 'GitHub could not complete the login. Please try again in a moment.',
  server_error: 'Something went wrong on our side. Please try again.',
  callback_failed: 'We could not finish signing you in. Please try again.',
};

/** The friendly message for `/login?error=<code>`, or null when there is no error. Unknown codes get a generic one. */
export function loginErrorMessage(code: string | null): string | null {
  if (!code) return null;
  return code in MESSAGES ? MESSAGES[code as LoginErrorCode] : MESSAGES.server_error;
}
