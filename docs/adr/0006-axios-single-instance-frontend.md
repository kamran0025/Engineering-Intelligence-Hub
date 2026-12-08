# 0006. One axios instance in the frontend

- Status: Accepted
- Date: 2026-12-08

## Context
Every API call needs the same base URL, cookies (`withCredentials`), the CSRF header, error normalization and the
401 → refresh → retry behaviour. Spreading that across components leads to calls that miss one of them.

## Decision
- `frontend/src/lib/http.ts` creates the **only** axios instance (`baseURL` from `VITE_API_URL`, `withCredentials: true`,
  `X-Requested-With: XMLHttpRequest`, 20 s timeout). ESLint forbids runtime `axios` imports anywhere else and the
  global `fetch` everywhere (the chat stream transport in Step 6 will be the one exception).
- RTK Query reaches it through `axiosBaseQuery`. Every failure becomes an `ApiError` (`src/lib/api-error.ts`).
- The response interceptor refreshes once on a 401 (one shared `POST /auth/refresh` for concurrent 401s, through a bare
  instance with no interceptors) and replays the request. It skips `/auth/refresh`, `/auth/logout` and `GET /me`:
  the session check does its own single refresh in the `getMe` endpoint, so a failed refresh can't loop.
- `http.ts` never imports the store or the RTK Query api (circular import). `main.tsx` passes an `onSessionEnded` callback
  to `setupHttpInterceptors()`, which dispatches `sessionEnded()` + `api.util.resetApiState()`. `RequireAuth` then
  redirects to `/login?redirect=<path>`, so the interceptor never touches `window.location`.
- `src/lib/env.ts` is the only reader of `import.meta.env` (Jest maps it to `jest.env.ts`, because `import.meta` doesn't
  exist in Jest's CommonJS transform).

## Alternatives considered
- `fetch` + a wrapper: no interceptors, more code for timeouts and errors.
- RTK Query's `fetchBaseQuery`: would need a separate refresh mechanism and doesn't match the axios convention.

## Consequences
- Positive: one place for auth, CSRF and error handling; easy to audit.
- Negative / trade-offs: streaming (Step 6) needs a `fetch`-based exception.
