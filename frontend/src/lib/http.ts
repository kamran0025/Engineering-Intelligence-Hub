import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { API_URL } from '@/lib/env';

/**
 * The ONE axios instance of the app. Only this file imports axios (ESLint enforces it).
 * Auth is cookie-based: `withCredentials` sends the httpOnly session cookies; there is no token anywhere in JS.
 * `X-Requested-With` satisfies the backend's CSRF check on state-changing requests.
 */
const baseConfig = {
  baseURL: API_URL,
  withCredentials: true,
  timeout: 20_000,
  headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
};

export const http = axios.create(baseConfig);

/** A bare instance (no interceptors) used only for the refresh call, so a failing refresh can't loop. */
const refreshClient = axios.create(baseConfig);

/** `POST /auth/refresh`: the backend rotates the cookies and answers 204. */
export async function refreshSession(): Promise<void> {
  await refreshClient.post('/auth/refresh');
}

/** Requests whose 401 must not trigger a refresh. `GET /me` handles its own single refresh (features/auth/api.ts). */
const NO_REFRESH_URLS = ['/auth/refresh', '/auth/logout', '/me'];

interface RetriableConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

let refreshInFlight: Promise<void> | null = null;

/** One shared refresh for every concurrent 401. */
function refreshOnce(): Promise<void> {
  refreshInFlight ??= refreshSession().finally(() => {
    refreshInFlight = null;
  });
  return refreshInFlight;
}

/**
 * Installs the 401 → refresh → retry interceptor. Called once from main.tsx after the store exists.
 * `onSessionEnded` runs when the refresh fails: main.tsx dispatches `sessionEnded()` + `api.util.resetApiState()`,
 * and `RequireAuth` then sends the user to `/login?redirect=<current path>`.
 * This file never imports the store or the RTK Query api (that would be a circular import).
 */
export function setupHttpInterceptors(onSessionEnded: () => void): void {
  http.interceptors.response.use(undefined, async (error: AxiosError) => {
    const config = error.config as RetriableConfig | undefined;
    const isRefreshable =
      error.response?.status === 401 &&
      config &&
      !config._retry &&
      !NO_REFRESH_URLS.includes(config.url ?? '');
    if (!isRefreshable) throw error;

    config._retry = true;
    try {
      await refreshOnce();
    } catch {
      onSessionEnded();
      throw error;
    }
    return http.request(config);
  });
}
