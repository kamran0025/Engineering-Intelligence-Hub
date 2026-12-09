# Engineering Intelligence Hub — Frontend

## What this is

The web app for the Engineering Intelligence Hub POC. Developers log in with GitHub, see their own GitHub repositories
(owned and collaborator), explore repository insights, and chat with an AI assistant about a repository. GitHub decides
which repositories a user can see (ADR 0014).
The backend lives in `../backend` (NestJS, API base `http://localhost:3000/api/v1`). Its API is the **only** data source:
never call GitHub or Gemini from the browser.

Page plan and iterations: `docs/FRONTEND_PLAN.md`. Shared build order: `../CLAUDE.md`.
Each build step is built in both apps, then stops for the user's check (the `feature-slice` skill). **No mock data anywhere.**

**Minimal, add as needed.** Step 1 is a bare Vite + React + TypeScript app (plus axios, Jest and React Testing Library).
The rest of the stack below arrives in the step that first needs it (root `CLAUDE.md` → "Conventions by step"):
React Router, Redux Toolkit + RTK Query, Tailwind + shadcn/ui and `ApiError` in Step 2 (login), forms and date-fns when a
page needs them, Recharts in Step 4/5, the AI SDK and Markdown rendering in Step 6.
For any new page or feature, follow the `frontend-feature` skill (`.claude/skills/frontend-feature/SKILL.md` in this folder).

## Tech stack

| Area                         | Choice                                                                                                                                                                                                                                                    |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Build / dev server           | Vite + React + TypeScript (strict), dev server on port 5173                                                                                                                                                                                               |
| Routing                      | React Router (data router: `createBrowserRouter`)                                                                                                                                                                                                         |
| State management             | **Redux Toolkit** (`@reduxjs/toolkit` + `react-redux`)                                                                                                                                                                                                    |
| Server state / data fetching | **RTK Query** (part of Redux Toolkit), using a custom **axios** base query                                                                                                                                                                                |
| HTTP                         | **axios**: one shared instance in `src/lib/http.ts` with auth and error interceptors                                                                                                                                                                      |
| UI                           | Tailwind CSS + shadcn/ui components, `lucide-react` icons                                                                                                                                                                                                 |
| Forms                        | react-hook-form + zod                                                                                                                                                                                                                                     |
| AI chat                      | `@ai-sdk/react` `useChat`, talking to the backend's streaming endpoint                                                                                                                                                                                    |
| Markdown in answers          | `react-markdown` + `remark-gfm` + `rehype-highlight` (code blocks)                                                                                                                                                                                        |
| Charts                       | Recharts (language breakdown, contributor activity)                                                                                                                                                                                                       |
| Dates                        | `date-fns` (relative times like "synced 5 min ago")                                                                                                                                                                                                       |
| Tests                        | **Jest** (`ts-jest`, `jsdom`) + **React Testing Library** (`@testing-library/react`, `jest-dom`, `user-event`): pure logic and components rendered with props or a real store. No MSW, no `jest.mock` of HTTP, no fake API data, no Playwright in Phase 1 |

Don't add TanStack Query, SWR, Zustand, React Context for shared state, or `redux-persist`.
Redux Toolkit + RTK Query cover all of these.

Tooling: ESLint (flat config, `typescript-eslint`) + Prettier. TypeScript stays on the newest version
`typescript-eslint` supports (currently 6.0.x, not 7). Path alias `@/` → `src/`.

## Local environment (no Docker)

- The repo path must not contain a colon (`:`), otherwise npm can't find the tool binaries (see the root `CLAUDE.md`).
- Scripts (standard Vite + React + TS):

  | Script                 | Command                        |
  | ---------------------- | ------------------------------ |
  | `npm run dev`          | `vite` → http://localhost:5173 |
  | `npm run build`        | `tsc -b && vite build`         |
  | `npm run preview`      | `vite preview`                 |
  | `npm run typecheck`    | `tsc -b`                       |
  | `npm run lint`         | `eslint .`                     |
  | `npm run format`       | `prettier --write .`           |
  | `npm run format:check` | `prettier --check .`           |
  | `npm run test`         | `jest`                         |

- `.env` (copy from `.env.example`): `VITE_API_URL=http://localhost:3000/api/v1`
- The app always talks to the real backend. Before a step's API exists, its pages show their loading/error states.
- No live updates in Phase 1: data refreshes on page reload, after mutations (cache tags), or via a "Refresh" button.
  Socket.IO comes in Phase 2.
- The backend must be running for anything past the login screen.

## Redux Toolkit architecture — non-negotiable (from Step 2)

```
src/app/
  store.ts          # configureStore: api reducer + middleware, auth, ui. Exports RootState, AppDispatch, makeStore()
  hooks.ts          # useAppDispatch, useAppSelector (typed). Never use plain useDispatch/useSelector
  api.ts            # the ONE createApi() instance: baseQuery = axiosBaseQuery, tagTypes, endpoints: () => ({})
src/features/<feature>/
  api.ts            # api.injectEndpoints({...}) for this feature → exports generated hooks
  <feature>.slice.ts  # only if the feature has client-only state
```

**Two kinds of state, two homes:**

| State                                   | Where                    | Examples                                                                                           |
| --------------------------------------- | ------------------------ | -------------------------------------------------------------------------------------------------- |
| Server data (anything from the backend) | **RTK Query cache only** | repos, repo insights, sync status, conversations, `/me`                                            |
| Client/UI state                         | **Redux slices**         | `auth` (session status only, never a token), `ui` (theme, sidebar open)                            |

Rules:

- **Never copy API responses into a slice.** Read them through the RTK Query hooks (the current user comes from `useGetMeQuery`).
- One `createApi` for the whole app (`src/app/api.ts`). Features add endpoints with `api.injectEndpoints`.
  Never create a second `createApi`.
- Tag types: `Me`, `Repo`, `RepoInsight`, `SyncStatus`, `Conversation`.
  Queries `providesTags`, mutations `invalidatesTags`. Never refetch manually when a tag can do it.
- Components use the generated hooks (`useGetReposQuery`, `useStartSyncMutation`) and
  `useAppSelector` / `useAppDispatch`. They never import `http`, axios or the store directly.
- Selectors live next to their slice (`selectAuthStatus`, `selectIsAuthenticated`). Use `createSelector` for derived data.
- Slices are pure: no API calls inside reducers. Async client logic uses `createAsyncThunk` or listener middleware.
- **Auth is cookie-based: frontend code never sees, stores or sends a token.** No token in Redux, localStorage,
  sessionStorage or URLs, and no `Authorization` header. The browser attaches the httpOnly cookies automatically.
- Only the `ui` slice's theme preference may be saved to localStorage (with a small listener middleware).
- Keep Redux DevTools enabled in development only (the default in `configureStore`).

## HTTP layer (axios) — non-negotiable

Step 1 creates the single axios instance (`src/lib/http.ts`). Step 2 adds the RTK Query base query, `ApiError` and the
refresh interceptor described below.

- **One axios instance**, created in `src/lib/http.ts`:
  `axios.create({ baseURL: import.meta.env.VITE_API_URL, withCredentials: true, timeout: 20_000, headers: { Accept: 'application/json' } })`.
- **Only `src/lib/http.ts` may import `axios`.** Enforce it with ESLint `no-restricted-imports`.
- **RTK Query uses axios** through `src/lib/axios-base-query.ts`:
  ```ts
  export const axiosBaseQuery =
    (): BaseQueryFn<{ url: string; method?: Method; data?: unknown; params?: unknown }, unknown, ApiError> =>
    async ({ url, method = 'GET', data, params }, { signal }) => {
      try {
        const result = await http.request({ url, method, data, params, signal });
        return { data: result.data };
      } catch (err) {
        return { error: toApiError(err) };
      }
    };
  ```
  Pass `signal` so RTK Query can cancel requests.
- **Cookies & CSRF header (set on the instance, never per request):** `withCredentials: true` sends the session cookies, and
  `headers: { 'X-Requested-With': 'XMLHttpRequest' }` satisfies the backend's CSRF check on state-changing requests.
- **Wiring the store into axios without circular imports:** `http.ts` exports `setupHttpInterceptors(store)`.
  `main.tsx` creates the store, then calls it once. `http.ts` must not import `store.ts`.
- **No request interceptor for auth.** There's nothing to attach: the cookies travel on their own.
- **Response interceptor (refresh):** on a 401 from any request except `/auth/refresh`, `/auth/logout` and the
  initial `GET /me` session check:
  1. If the request hasn't been retried yet (`config._retry`), mark it and await **one shared refresh promise**,
     so concurrent 401s trigger a single `POST /auth/refresh` (the backend rotates the cookies and returns 204).
  2. The refresh call uses a separate bare axios instance (same baseURL, `withCredentials: true`, the CSRF header,
     no interceptors) to avoid loops.
  3. On success, replay the original request (the new cookies are already set). On failure, `dispatch(sessionEnded())`,
     `dispatch(api.util.resetApiState())`, and redirect to `/login?redirect=<current path>`.
- **Error normalization:** every failure becomes an `ApiError` (`src/lib/api-error.ts`) with
  `{ statusCode, error, message, details?, requestId? }` parsed from the backend's error shape.
  Network errors and timeouts become `ApiError` with `statusCode: 0` and a friendly message.
- **The one exception: chat streaming.** axios in the browser can't consume a streamed response body reliably, so
  `useChat` uses the AI SDK's own fetch-based transport, configured in `src/features/chat/chat-transport.ts`.
  It sends `credentials: 'include'` and the `X-Requested-With: XMLHttpRequest` header (no token handling).
  On a 401 it calls `POST /auth/refresh` once through `http`, then retries the message.
  This is the only file allowed to use `fetch` (ESLint `no-restricted-globals` everywhere else).
  The chat's message stream is managed by `useChat`, not Redux. Conversation list/load/delete go through RTK Query.

## Auth rules (cookie-based, GitHub login only, from Step 2)

- The login button sends the browser to `${VITE_API_URL}/auth/github` (a full-page navigation, not axios).
- The backend sets the httpOnly session cookies and redirects to `/auth/callback`, with **no token in the URL**.
  That page waits for `useGetMeQuery()` to succeed, then navigates to `/repos` (or the `redirect` path).
  If `/me` fails, it goes to `/login?error=callback_failed`.
- **Session check on app load:** the root layout calls `useGetMeQuery()`. If it gets a 401, it tries `POST /auth/refresh` once,
  then `/me` again. `auth.status`: `'checking' | 'authenticated' | 'unauthenticated'`, updated by the `auth` slice's
  `extraReducers` using `authApi.endpoints.getMe.matchFulfilled` / `matchRejected`, plus the `sessionEnded` action.
  Protected routes show a full-page spinner while `checking`.
- Logout: `useLogoutMutation()` (`POST /auth/logout`, which clears the cookies server-side), then `dispatch(sessionEnded())` +
  `dispatch(api.util.resetApiState())`, go to `/login`.
- Protected routes are wrapped in a `RequireAuth` layout that reads `selectIsAuthenticated`. A 404 from a repository endpoint
  shows a "Repository not found or you don't have access on GitHub" page (the backend deliberately doesn't distinguish the two).
- Hide actions that need write access on GitHub (start a sync, from Step 5) when the repo's `permission` is below `write`.
  The backend still enforces this.
- Dev note: because the cookies are httpOnly, check them in DevTools → Application → Cookies, not with `document.cookie`.

## Code conventions

- Feature folders: `src/features/{auth,repos,repo-details,chat,settings}/`, each with:
  - `api.ts`: `api.injectEndpoints` with typed endpoints (`builder.query<Paginated<RepoSummaryDto>, ListReposParams>`) and exported hooks
  - `<feature>.slice.ts` + selectors, only when the feature has client-only state
  - `components/` and `routes/` (route components)
- Shared UI in `src/components/`, utilities in `src/lib/`, store setup in `src/app/`.
- API types in `src/types/api.ts`, matching the backend's Swagger DTOs. Keep them in sync (`api-contract-sync` skill).
- Every data view has loading (skeletons), empty and error states.
- Tests follow the root `CLAUDE.md` → "Testing policy": Jest + React Testing Library for pure logic and for components rendered with
  props or a real store (`makeStore()` from Step 2). Components whose data comes from the API are checked by the user at the STOP.
- Accessible by default: labelled inputs, keyboard-navigable menus, visible focus states.
- No `any` without a justifying comment. Run `npm run lint`, `npm run typecheck` and `npm run test` after each iteration.
