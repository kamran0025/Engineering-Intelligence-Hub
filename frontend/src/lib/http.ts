import axios from 'axios';

/**
 * The ONE axios instance of the app. Only this file creates it; everything else imports `http`.
 * `withCredentials` sends the session cookies (from Step 2). Step 2 also adds the CSRF header, the RTK Query
 * base query and the refresh interceptor (frontend/CLAUDE.md → "HTTP layer").
 */
export const http = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  withCredentials: true,
  timeout: 20_000,
  headers: { Accept: 'application/json' },
});
