---
name: feature-slice
description: Use for every build step in the root CLAUDE.md build order, or whenever asked to build a feature end to end. It sets the workflow (contract → frontend → STOP 1 → backend API + integration → STOP 2), uses no mock data anywhere, and requires the user's explicit approval at both stops.
---

# Feature slice: frontend first, then API, tested with real data

Every build step goes through these phases, in this order. Don't skip, reorder or merge phases.
**There are two mandatory stops. At each one, end your turn and wait for the user's explicit approval.**

```
A. Contract → B. Frontend → ⛔ STOP 1 (UI review) → C. Backend API → D. Integrate → ⛔ STOP 2 (real-data testing)
```

Start by stating the step number, its feature slice, and the frontend/backend plan sections it covers (root `CLAUDE.md` table).
Create a task list with the phases so the user can follow progress.

## No mock data — anywhere
- No MSW, no mock servers, no fixture files, no hardcoded sample arrays, no fake API responses, no `VITE_USE_MOCKS`,
  and no "demo data" seed scripts. This applies to the running app **and** to tests.
- Before the API exists, pages show their real loading and error states. That's expected at STOP 1.
- All data the user sees comes from the real backend, which uses real GitHub data and real Gemini responses.
- Testing policy: see the root `CLAUDE.md` → "Testing policy".

---

## A. Contract (short, no UI or API code yet)
1. List every endpoint this step needs (method, path, request, response, status codes), taken from the plans and designed
   with the `api-design` skill.
2. Write the TypeScript types in `frontend/src/types/api.ts` (`ProjectDto`, `CreateProjectRequest`, `Paginated<T>`, ...).
   These types are the contract: phase B builds on them and phase C must match them field for field.
3. Show the contract as an endpoint table in your progress message, then continue to B. Only stop here if something in the
   plan is unclear or contradictory; in that case, ask.

## B. Frontend
1. Build the step's pages with the `frontend-feature` skill: routes, layout, components, RTK Query endpoints
   (`api.injectEndpoints`) pointing at the real API paths, slices for client-only state, and loading/empty/error states.
2. Handle "API not available yet" cleanly: the generic error state (message + Retry) must render, never a blank page or a crash.
3. Run `npm run lint`, `npm run typecheck`, `npm run test` (pure-logic tests only) and `npm run build` in `frontend/`.

## ⛔ STOP 1 — UI review
Send this report, then **end your turn**:

```
## Step N — <slice> — Stop 1: frontend ready for UI review

### Pages built
- /route — what it contains (1 line each), which states exist (loading, empty, error, owner-only controls)

### API contract (the backend will implement this next)
| Method | Path | Request | Response | Used by |

### How to look at it
1. `cd frontend && npm run dev`, open http://localhost:5173/...
2. What you'll see now: layout + loading/error states, because the API isn't built yet.
   (Pages that need no data, such as Login, render fully.)

### Checks
| Frontend lint / typecheck / tests / build | ✅ |

Reply "approved" to build the APIs, or tell me what to change in the pages or the contract.
```

While stopped: don't start the backend. Fix only what the user asks, re-run the checks, and stop again with an updated report.
Contract changes requested here are cheap, because no API exists yet.

## C. Backend API (only after the user approves STOP 1)
1. Build the endpoints with the `backend-feature` and `api-design` skills (plus `prisma-change`, `access-control-check`,
   `github-integration`, `rag-change` where relevant).
2. Response DTOs must match the phase A types field for field (names, nullability, enums, ISO date strings, status codes).
   If the backend genuinely needs a different shape, update `frontend/src/types/api.ts` and the affected frontend code in
   this step too, and list the change in the STOP 2 report.
3. Tests per the testing policy: e2e tests on the test database (auth, validation, access-control matrix) and unit tests for
   pure logic. No mocked Prisma, GitHub or Gemini clients.
4. Run `npm run lint`, `npm run build`, `npm run test`, `npm run test:e2e` in `backend/`. All must pass before phase D.

## D. Integrate
1. Run both apps against the real API with real data: the backend (and the worker if needed) plus the frontend.
2. Check everything you can without the user's GitHub login: compare Swagger JSON (`/docs-json`) with `types/api.ts`,
   call each endpoint (with an e2e-style session for a test user on the test DB) and confirm the shapes match,
   and confirm every page builds and renders its states. Fix every mismatch (`api-contract-sync` skill).
3. Re-run all frontend and backend checks. Run the `architecture-review` skill on the whole step and fix the blockers.

## ⛔ STOP 2 — real-data testing
Run the `iteration-done` skill, then send this report and **end your turn**:

```
## Step N — <slice> — Stop 2: ready for testing with real data

### What was built
- Backend: endpoints (method + path), migrations, jobs
- Frontend: what changed since Stop 1 (integration fixes, contract changes)

### Checks
| Frontend lint / typecheck / tests / build | ✅ |
| Backend lint / build / unit / e2e | ✅ |
| Architecture review | ✅ no blockers |

### Setup before testing
- Env vars / migrations / services needed (`npx prisma migrate dev`, Redis running, worker started, ...)

### Please test (real data)
Account A = your first GitHub account, Account B = your second one (use a separate browser profile or a private window,
and sign out of GitHub there first so you can log in as B).
1. As A: do X → expect Y
2. As B: try to open A's project URL → expect "Project not found or you don't have access"
3. ... (one numbered item per "Done when" item that needs a human; refresh the page to see updated data)

### Known limitations / decisions
- ...

Reply "approved" to continue to Step N+1, or tell me what to change.
```

**Rules while stopped (both stops)**
- Don't start, prepare or scaffold the next phase or step. Wait for the user.
- If the user reports issues, fix only those, re-run the checks, and stop again with an updated report.
- Only an explicit approval ("approved", "looks good, continue") unlocks the next phase.
