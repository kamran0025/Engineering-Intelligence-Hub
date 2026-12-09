# Engineering Intelligence Hub (POC) — Monorepo

Two apps, each run manually on the developer's machine (no Docker):

| Folder | App | Rules | Plan |
|---|---|---|---|
| `backend/` | NestJS API (+ BullMQ worker from Step 5), API base http://localhost:3000/api/v1 | `backend/CLAUDE.md` | `backend/docs/IMPLEMENTATION_PLAN.md` |
| `frontend/` | React + Vite + TypeScript web app, http://localhost:5173 | `frontend/CLAUDE.md` | `frontend/docs/FRONTEND_PLAN.md` |

Phase 1 (MVP) features: **GitHub login (the only login method)**, GitHub repository integration (the user's own repos),
AI repository assistant (RAG), access decided by GitHub (ADR 0014).

**Project path:** keep the repo in a folder path **without a colon (`:`)**. npm and npx add `node_modules/.bin` to `PATH`,
and a colon splits that entry, so `npm run dev`, `npx prisma` and every other tool command fail with "not found".
Use the standard npm scripts; never work around this with `node node_modules/...` calls or by loosening Vite's `server.fs` settings.

## Build order: small steps, one at a time
The app is built in 7 steps. **Each step is built in both apps, then we stop** (the `feature-slice` skill):

> **Build the step** (backend + frontend, only what this step needs) → ⛔ **STOP: the user checks it** → next step

- **Minimal, add as needed.** A step adds only the code, libraries and conventions it needs. Don't scaffold things for
  later steps. The table "Conventions by step" below says when each architecture rule starts to apply.
- **STOP:** after each step, report what was built and how to check it, then end the turn.
  **Do not start the next step until the user explicitly approves** (e.g., "approved, continue to Step 2").
  If they report a problem, fix it and stop again.
- Do one step per request. Never combine steps, and never start a step that isn't the next one in this table.
- No live updates in Phase 1: the user refreshes the page to see new data. Socket.IO arrives in Phase 2.

| Step | Feature slice | Backend (plan) | Frontend (plan) | What the user checks at the STOP |
|---|---|---|---|---|
| 1 | Skeleton | Iteration 0: Nest app listening on :3000, `GET /health` | F0: Vite + React + TS, Jest + RTL, home page shows if the API is reachable | Both apps start; the page says the API is reachable |
| 2 | GitHub login | Iteration 1: Prisma + `User`/`RefreshToken` schema, GitHub OAuth, cookie sessions, `/me`, logout | F1: Login, auth callback, Settings | Log in with both GitHub accounts, see each profile, log out |
| 3 | My repositories | Iteration 2: GitHub client wrapper + `GET /repos` | F2: Repositories dashboard (`/repos`) | A and B each see only their own repos (owned, collaborator), search/filter works, private repos show |
| 4 | Repository details | Iteration 3: repo insights proxied live from GitHub with the user's own token, `@nestjs/throttler` | F3 part 1: `/repos/:owner/:name` page: stats, commits, PRs with reviewers, issues, contributors, collaborators, languages, activity | Open a real repo and explore it; opening a repo you can't access on GitHub shows "not found" |
| 5 | Sync & insights | Iteration 4: Redis + BullMQ worker, `Repository` model keyed by GitHub repo id, `RepoAccessGuard`, ingestion + summary | F3 part 2: sync status, summary, tech stack, libraries, structure | Sync a real repo, refresh to see status/results; a user without write access can't start a sync |
| 6 | AI Chat | Iteration 5: AI assistant per repository | F4: chat on the repo page | Ask real questions, get answers with sources; B can't see A's conversations; B can't chat about a repo B can't access |
| 7 | Hardening | Iteration 6: hardening | F5: polish | Full demo run-through with both accounts |

## Conventions by step
The rules in `backend/CLAUDE.md`, `frontend/CLAUDE.md` and the skills describe the target architecture. Each one applies
**from the step it is introduced in**; before that, don't build it.

| Convention | From step |
|---|---|
| Backend: `/api/v1` prefix (global prefix + URI versioning), CORS for `FRONTEND_URL` | 1 |
| Frontend: one axios instance in `src/lib/http.ts`; Jest + React Testing Library | 1 |
| Backend: env validation with zod (fail fast), typed config service | 2 |
| Backend: Prisma + PostgreSQL, migrations (`prisma-change` skill) | 2 |
| Backend: cookie sessions (`AuthCookieService`), global `CsrfGuard`, AES-256-GCM token encryption, `helmet`, `cookie-parser` | 2 |
| Backend: standard error shape + global exception filter + `x-request-id`, `ValidationPipe` + DTOs, Swagger at `/docs` | 2 |
| Backend: e2e tests on the test database (`DATABASE_URL_TEST`) | 2 |
| Frontend: React Router, Redux Toolkit + RTK Query (axios base query), `ApiError`, Tailwind + shadcn/ui, `src/types/api.ts` contract | 2 |
| Backend: GitHub API client wrapper in `src/github/` (`github-integration` skill), pagination envelopes | 3 |
| Backend: `@nestjs/throttler`, live tests (`npm run test:live`) | 4 |
| Backend: Redis, BullMQ worker (`npm run start:worker`), pgvector extension + `DocumentChunk`, `RepoAccessGuard` + access e2e tests | 5 |
| Backend: Gemini (AI SDK), vector search, chat streaming (`rag-change` skill) | 6 |
| ADRs (`adr` skill) | whenever a real decision is made |

## Testing policy (no mock data)
- **No mocks anywhere:** no MSW, mock servers, fixture files, fake API responses, `jest.mock`/`vi.mock` of HTTP, Prisma,
  GitHub or Gemini clients, or demo-data seed scripts, in the app or in tests.
- **Allowed automated tests:**
  - **Frontend (Jest + React Testing Library):** pure logic (utilities, `ApiError` parsing, reducers/selectors) and
    components rendered with props or a real store. A component that needs API data is checked by the user at the STOP.
  - **Backend unit tests (Vitest)** of pure logic with small inline inputs: chunker, hashing, crypto, mappers, error mapping.
  - **Backend e2e tests** (from Step 2) against a separate **test database** (`DATABASE_URL_TEST`): the tests create their own
    users through the real services, then check auth, validation and (from Step 5) the `RepoAccessGuard` and per-user
    conversations. Whether a user can see a repository is GitHub's decision (ADR 0014): that part is verified by live tests
    and by the user at the STOP.
    Test sessions are issued by the real `AuthCookieService`.
  - **Live tests** (`npm run test:live` in `backend/`, from Step 4, run only when `GITHUB_TEST_TOKEN` and the Gemini key are set):
    real GitHub and Gemini calls.
- Everything else is checked by the user at the STOP with real data.

## Project skills
Skills live next to the code they apply to. Use the matching skill whenever a task fits its description, applying only
the rules already introduced (table above):

| Skill | Location | Use when |
|---|---|---|
| `feature-slice` | `.claude/skills/` (root) | **Every build step**: build backend + frontend for the step, then STOP for the user's check |
| `iteration-done` | `.claude/skills/` (root) | Before the STOP: checks, test checklist, then stop (also run it as `/iteration-done`) |
| `architecture-review` | `.claude/skills/` (root) | Before committing (also run it as `/architecture-review`) |
| `api-contract-sync` | `.claude/skills/` (root) | A request/response shape changes on the backend (updates both apps) |
| `adr` | `.claude/skills/` (root) | Making or changing an architecture decision |
| `api-design` | `backend/.claude/skills/` | Designing or changing **any** backend endpoint |
| `backend-feature` | `backend/.claude/skills/` | Adding a NestJS module, endpoint or service |
| `access-control-check` | `backend/.claude/skills/` | Touching any repo-scoped route, service method or query (from Step 3) |
| `prisma-change` | `backend/.claude/skills/` | Changing `schema.prisma` or writing a migration |
| `github-integration` | `backend/.claude/skills/` | Any code that calls the GitHub API |
| `rag-change` | `backend/.claude/skills/` | Changing ingestion, chunking, embeddings, retrieval or prompts |
| `frontend-feature` | `frontend/.claude/skills/` | Adding a page, feature, Redux slice, RTK Query endpoint or API call in the frontend |

## Contract between the apps
- All backend routes live under `/api/v1` (global prefix + URI versioning). Paths in the plans are relative to it.
- From Step 2, the backend's Swagger (`http://localhost:3000/docs`) is the API contract. When a backend response shape changes,
  update `frontend/src/types/api.ts` in the same step (`api-contract-sync` skill).
- Every HTTP call from the frontend goes through the single axios instance in `frontend/src/lib/http.ts`
  (from Step 2 through RTK Query's axios base query). The only exception is chat streaming (Step 6).
- Auth (Step 2): **GitHub OAuth only, cookie-based sessions**. The access and refresh tokens are httpOnly cookies set by the
  backend. Frontend code never sees or stores a token. axios sends cookies (`withCredentials: true`) and
  `X-Requested-With: XMLHttpRequest` (CSRF check).
- Errors (Step 2): `{ statusCode, error, message, details?, requestId }`. A repo the user can't access on GitHub → 404 "Repository not found or no access" (Step 3, ADR 0014).
