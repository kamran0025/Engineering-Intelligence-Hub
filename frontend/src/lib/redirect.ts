/** Where a logged-in user lands by default. Step 3 changes this to `/projects`. */
export const DEFAULT_AUTHENTICATED_PATH = '/settings';

const STORAGE_KEY = 'postLoginRedirect';

/**
 * Accepts only an in-app path (`/settings?tab=1`), so `?redirect=` can't send the user to another site.
 * Pure, so it is unit-tested.
 */
export function safeRedirectPath(value: string | null | undefined): string | null {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return null;
  if (value.startsWith('/login') || value.startsWith('/auth/callback')) return null;
  return value;
}

/** Remembers where to go after the GitHub round-trip (a path only, never a token). */
export function rememberPostLoginRedirect(path: string | null): void {
  const safe = safeRedirectPath(path);
  if (safe) sessionStorage.setItem(STORAGE_KEY, safe);
  else sessionStorage.removeItem(STORAGE_KEY);
}

/** Returns (and forgets) the remembered path, or the default. */
export function consumePostLoginRedirect(): string {
  const saved = safeRedirectPath(sessionStorage.getItem(STORAGE_KEY));
  sessionStorage.removeItem(STORAGE_KEY);
  return saved ?? DEFAULT_AUTHENTICATED_PATH;
}
