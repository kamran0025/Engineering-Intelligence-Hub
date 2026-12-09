# Task Tracker — Engineering Intelligence Hub (Phase 1)

What is done and what is left, step by step. Details for each step are in
`backend/docs/IMPLEMENTATION_PLAN.md` and `frontend/docs/FRONTEND_PLAN.md`.

**Legend:** `[x]` done · `[ ]` not done yet · 👤 = you check it by hand at the STOP

**How to move ahead:** check the current step's 👤 items, then reply
`approved, continue to Step N`. Only one step is built at a time.

## Overview

| Step | Feature | Status |
|---|---|---|
| 1 | Skeleton | ✅ Done and committed (`f36331a`) |
| 2 | GitHub login | ✅ Checked and approved (not committed yet) |
| 3 | My repositories | 🟡 Built (projects/members replaced per ADR 0014); waiting for your check |
| 4 | Repository details (live GitHub insights) | ⬜ Not started |
| 5 | Sync & insights (Redis + worker) | ⬜ Not started |
| 6 | AI Chat | ⬜ Not started |
| 7 | Hardening & polish | ⬜ Not started |

---

## Step 1 — Skeleton ✅

**Backend (Iteration 0)**
- [x] NestJS 12 app (TypeScript strict, ESM)
- [x] `/api/v1` prefix (global prefix + URI versioning)
- [x] CORS for `FRONTEND_URL`, with credentials
- [x] `PORT` / `FRONTEND_URL` from `.env` via `@nestjs/config`; `.env.example`
- [x] `GET /health` → `{ "status": "ok" }`
- [x] ESLint + Prettier + Vitest; unit test for the health controller
- [x] `npm run lint`, `npm run build`, `npm run test` pass (checked 2026-12-08)

**Frontend (F0)**
- [x] Vite + React + TypeScript (strict), ESLint + Prettier
- [x] Single axios instance in `src/lib/http.ts`; `.env.example` with `VITE_API_URL`
- [x] Home page with API status line ("API reachable" / "API unreachable" + Retry)
- [x] Jest + React Testing Library tests for the status view
- [x] `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build` pass (checked 2026-12-08)

**Your check at the STOP**
- [x] 👤 `npm run start:dev` in `backend/` logs `API listening on http://localhost:3000/api/v1`
- [x] 👤 `curl http://localhost:3000/api/v1/health` returns `{"status":"ok"}`
- [x] 👤 `npm run dev` in `frontend/`; http://localhost:5173 says **API reachable**
- [x] 👤 Stop the backend and reload the page: it says **API unreachable** and shows a Retry button
- [x] Step 1 committed (`f36331a`)

---

## Step 2 — GitHub login ✅

**Setup:** PostgreSQL on 5433 ✅, `eng_hub` + `eng_hub_test` migrated ✅, session secrets in `backend/.env` ✅,
GitHub OAuth App configured ✅.

**Backend (Iteration 1)**
- [x] zod env validation (fail fast) + typed config service
- [x] Prisma + PostgreSQL, `User` + `RefreshToken` models, migration `add_users_and_refresh_tokens`
- [x] Global exception filter (standard error shape), `x-request-id`, `ValidationPipe`, `helmet`, `cookie-parser`
- [x] Swagger at `/docs`; Postman collection in `docs/postman/`
- [x] AES-256-GCM crypto util (`common/crypto.ts`) for the stored GitHub token
- [x] `GET /auth/github` and `GET /auth/github/callback` (with `state` check)
- [x] `AuthCookieService` (httpOnly `access_token` + `refresh_token` cookies)
- [x] `POST /auth/refresh` (rotation; reusing an old token revokes all sessions)
- [x] `POST /auth/logout`
- [x] Global `CsrfGuard` (`X-Requested-With` + `Origin` check)
- [x] `GET /me` and `GET /me/github-status`
- [x] e2e test setup on `DATABASE_URL_TEST`; unit tests for crypto and the token service
- [x] Backend checks pass: lint, build, 55 unit tests, 17 e2e tests (2026-12-08)
- [x] ADRs 0003, 0005, 0006, 0007, 0009 in `docs/adr/`

**Frontend (F1)**
- [x] Tailwind + shadcn/ui, React Router (app shell, 404 page)
- [x] Redux Toolkit + RTK Query (axios base query), `ApiError`, `src/types/api.ts`
- [x] Login page (`/login`) with intro, "Continue with GitHub" button and error messages
- [x] Auth callback page (`/auth/callback`)
- [x] `auth` slice, session check on load, 401 → refresh → retry interceptor, `RequireAuth`
- [x] Settings page: profile card, GitHub connection status, logout
- [x] Tests for the `auth` slice and `ApiError` parsing
- [x] Frontend checks pass: lint, typecheck, 41 tests, build (2026-12-08)

**Your check at the STOP**
- [x] 👤 Log in with both GitHub accounts (A and B) and see each profile on `/settings`
- [x] 👤 Both httpOnly cookies are set (DevTools → Application → Cookies); reloading keeps you logged in
- [x] 👤 Delete the `access_token` cookie and reload: the session continues (refresh worked)
- [x] 👤 Delete both cookies and reload: you are sent to `/login`
- [x] 👤 Settings shows the GitHub connection (Connected, scopes, rate limit)
- [x] 👤 Log out: you go back to `/login`; no token in Redux DevTools, localStorage, URLs or `document.cookie`
- [x] 👤 Cancel on GitHub's authorize screen: the login page shows "You cancelled the GitHub authorization"
- [x] Checked and approved by you (2026-12-08)
- [ ] Step 2 committed

---

## Step 3 — My repositories 🟡

The first version of this step (hub projects with members and roles) was replaced: GitHub decides repository access (ADR 0014).

**Backend (Iteration 2)**
- [x] GitHub client wrapper in `src/github/`: `GithubHttp` (fetch, timeout, one retry, rate-limit logging, `classifyGithubResponse`) + `GithubClientFactory.forUser(userId)`
- [x] `GET /repos?q=&type=all|owner|collaborator&page=&pageSize=` (owned and collaborator repos, live from GitHub with the user's own token; search, filter, in-memory pagination)
- [x] Error mapping: 429 GitHub rate limit (with `Retry-After`), 502 with `details.reason: "github_reauth_required"` (frontend shows "Log in with GitHub again"), 502 "GitHub is unavailable"
- [x] Pagination envelopes (`PaginationQueryDto`, `Paginated<T>`)
- [x] Unit tests: repo mapper, `q`/`type` filter, GitHub error mapping
- [x] e2e: 401 without a session, 400 on invalid query params
- [x] Swagger + Postman updated
- [x] Backend checks pass: lint, build, 70 unit tests, 23 e2e tests (2026-12-09)

**Frontend (F2)**
- [x] Repositories page (`/repos`): repo cards (name, private badge, description, language, stars, forks, Owner / Collaborator badge, pushed date, "Open on GitHub")
- [x] Debounced search, type filter (All / Owner / Collaborator), Prev/Next pagination
- [x] Loading / empty / no-match / error (+ Retry) states
- [x] Logged-in users land on `/repos`; "Repositories" link in the top bar
- [x] Frontend checks pass: lint, typecheck, 55 tests, build (2026-12-09)
- [x] Expired/revoked GitHub token: the Repositories page shows "Log in with GitHub again" instead of Retry

**Your check at the STOP**
- [ ] 👤 A sees A's own and collaborator repos, including private ones
- [ ] 👤 B sees only B's repos (owned, collaborator)
- [ ] 👤 Repos you see only through a GitHub organization are not listed
- [ ] 👤 Search and the Owner / Collaborator filter work
- [ ] 👤 With the backend stopped, `/repos` shows an error with Retry
- [ ] Step 3 committed

---

## Step 4 — Repository details ⬜

**Backend (Iteration 3)**
- [ ] `GET /repos/:owner/:name` (overview), live from GitHub with the user's own token
- [ ] Insights: commits, pulls (with requested + reviewed reviewers), issues (without PRs), contributors, collaborators (`{ available: false }` without push access), languages, activity
- [ ] GitHub 404 → 404 "Repository not found or no access"; rate limit → 429 with retry info
- [ ] `@nestjs/throttler`
- [ ] Unit tests for the mappers; e2e for 401/400; live tests (`npm run test:live`, `GITHUB_TEST_TOKEN`) incl. an inaccessible repo → 404

**Frontend (F3 part 1)**
- [ ] Repository page (`/repos/:owner/:name`): header, tabs; repo cards on `/repos` link here
- [ ] Sections: GitHub stats, commits, PRs with reviewers, issues, contributors, collaborators, languages chart, activity
- [ ] "Repository not found or you don't have access on GitHub" page

**Your check at the STOP**
- [ ] 👤 Open a real repo and explore it
- [ ] 👤 Opening a repo you can't access on GitHub shows "not found"

---

## Step 5 — Sync & insights ⬜

**Before you start:** Redis running locally; the pgvector extension created in the database.

**Backend (Iteration 4)**
- [ ] Redis + BullMQ worker (`npm run start:worker`); `/health` also checks the DB and Redis
- [ ] `Repository` model keyed by GitHub repo id; pgvector + `DocumentChunk` (by `repositoryId`) + HNSW index migration
- [ ] `RepoAccessGuard` (GitHub check with the caller's token, cached in Redis ~5 min) + `@RequireRepoPermission('write')`
- [ ] `POST /repos/:owner/:name/sync` (write access), `GET .../sync-status`, `.../summary`, `.../tech-stack`, `.../structure`
- [ ] Ingestion with the token of the user who started the sync: docs, PRs, issues, commits, manifests, file tree, light code indexing
- [ ] Chunker + content hashing (unchanged chunks skipped) + embeddings
- [ ] Tech stack, file tree and AI summary saved to the repository
- [ ] Unit tests for the chunker and hash/diff logic; e2e + live tests for the guard

**Frontend (F3 part 2)**
- [ ] Sync now button (write access only), sync status badge with stage/progress, Retry on failure
- [ ] Summary, tech stack, libraries tables, structure tree

**Your check at the STOP**
- [ ] 👤 Sync a real repo, refresh the page to see the status, then see the results once it's READY
- [ ] 👤 A user without write access on the repo can't start a sync

---

## Step 6 — AI Chat ⬜

**Before you start:** a Gemini API key.

**Backend (Iteration 5)**
- [ ] Gemini via the AI SDK, vector search filtered by `repositoryId` in SQL
- [ ] `POST /repos/:owner/:name/assistant/ask` (streaming, with sources), behind `RepoAccessGuard`
- [ ] Conversations per repository: list / get / delete (each user sees only their own)
- [ ] Token usage logged per message; live test: chunks from repo X never appear in answers about repo Y

**Frontend (F4)**
- [ ] AI Chat tab on the repository page: conversation sidebar, streamed Markdown answers, source chips, stop/retry
- [ ] Starter questions; banner when the repo isn't synced yet

**Your check at the STOP**
- [ ] 👤 Ask real questions and get answers with sources
- [ ] 👤 B can't see A's conversations; B can't chat about a repo B can't access on GitHub

---

## Step 7 — Hardening & polish ⬜

**Backend (Iteration 6)**
- [ ] Throttling on `/assistant/ask` and `/sync`
- [ ] Audit log (logins, syncs, questions asked)
- [ ] Eval set + `npm run eval`; `npm run reindex:all`
- [ ] README: full local setup without Docker

**Frontend (F5)**
- [ ] Skeletons, empty states, error boundaries, toasts
- [ ] Responsive layout, dark mode, friendly 429 handling
- [ ] Demo script in the README

**Your check at the STOP**
- [ ] 👤 Full demo run-through with both accounts
