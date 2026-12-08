# 0009. Redux Toolkit and RTK Query in the frontend

- Status: Accepted
- Date: 2026-12-08

## Context
The frontend needs server data caching (current user, later projects, insights, conversations) with invalidation after
mutations, plus a little client-only state (session status, later UI preferences). Mixing several state libraries makes
it unclear where data lives.

## Decision
- **Redux Toolkit** for client state and **RTK Query** (with the axios base query, ADR 0006) for all server data.
- One `createApi` (`src/app/api.ts`); features inject endpoints in their own `api.ts`. Tag types are added in the step
  that needs them (Step 2: `Me`).
- Server data stays in the RTK Query cache only. The `auth` slice holds just the session status
  (`checking | authenticated | unauthenticated`), driven by the `getMe` matchers and the `sessionEnded` action.
  A `getMe` failure that isn't a 401 (API down) keeps `checking`, so `RequireAuth` can show an error with Retry.
- No tokens anywhere in frontend state or storage. The only browser storage used in Step 2 is `sessionStorage` for the
  **post-login redirect path** (an in-app path validated by `safeRedirectPath`), so it survives the GitHub round-trip.
- UI: Tailwind CSS v4 + shadcn/ui (Radix base, "Nova" preset; it brings `radix-ui`, `cn`, `class-variance-authority`,
  `tw-animate-css`, the Geist font and the `shadcn` package for its CSS) and `lucide-react` icons. The GitHub mark is a
  local SVG because lucide 1.x has no brand icons.
- Until Step 3 adds the Projects Dashboard, a logged-in user lands on `/settings` (`DEFAULT_AUTHENTICATED_PATH`).

## Alternatives considered
- TanStack Query + Zustand/Context: two libraries for what RTK covers in one, and no single store to inspect.
- Plain `useEffect` + `useState` (Step 1 style): no caching, invalidation or shared loading states.

## Consequences
- Positive: one predictable home for each kind of state; Redux DevTools shows everything (no secrets in it).
- Negative / trade-offs: more boilerplate than a hooks-only library; the bundle is larger (about 600 kB before gzip in
  Step 2; code-splitting can come in Step 7).
