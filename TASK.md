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
| 2 | GitHub login | 🟡 Built; automated checks pass. Waiting for your check and approval |
| 3 | Projects & access control | ⬜ Not started |
| 4 | Project Details (connect repo + insights) | ⬜ Not started |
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

## Step 2 — GitHub login 🟡

**Setup:** PostgreSQL on 5433 ✅, `eng_hub` + `eng_hub_test` migrated ✅, session secrets generated in `backend/.env` ✅.
**Still needed from you:** a GitHub OAuth App (callback `http://localhost:3000/api/v1/auth/github/callback`) →
put its client ID and secret in `backend/.env` (`GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`).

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
- [x] Backend checks pass: lint, build, 52 unit tests, 16 e2e tests (2026-12-08)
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
- [ ] 👤 Log in with both GitHub accounts (A and B) and see each profile on `/settings`
- [ ] 👤 Both httpOnly cookies are set (DevTools → Application → Cookies); reloading keeps you logged in
- [ ] 👤 Delete the `access_token` cookie and reload: the session continues (refresh worked)
- [ ] 👤 Delete both cookies and reload: you are sent to `/login`
- [ ] 👤 Settings shows the GitHub connection (Connected, scopes, rate limit)
- [ ] 👤 Log out: you go back to `/login`; no token in Redux DevTools, localStorage, URLs or `document.cookie`
- [ ] 👤 Cancel on GitHub's authorize screen: the login page shows "You cancelled the GitHub authorization"
- [ ] Step 2 committed

---

## Step 3 — Projects & access control ⬜

**Backend (Iteration 2)**
- [ ] `Project` + `ProjectMember` models and migration
- [ ] Projects CRUD: `POST/GET /projects`, `GET/PATCH/DELETE /projects/:projectId`
- [ ] Members: `GET/POST /projects/:projectId/members`, `PATCH/DELETE .../members/:userId`
- [ ] `ProjectRoleGuard` + `@ProjectRole()`; non-members get 404
- [ ] The last owner can't be removed or demoted
- [ ] Pagination envelopes
- [ ] e2e access-control matrix (owner / member / non-member) for every route

**Frontend (F2)**
- [ ] Projects Dashboard (`/projects`): project cards, role badge, member count, repo sync badges
- [ ] Search box, "New project" dialog, empty / loading / error states

**Your check at the STOP**
- [ ] 👤 A creates projects and adds B; B sees only the projects B is in

---

## Step 4 — Project Details (connect repo + insights) ⬜

**Backend (Iteration 3)**
- [ ] GitHub API client wrapper (`GithubClientFactory.forUser`), `@nestjs/throttler`
- [ ] Connect / list / view / disconnect repositories (409 on a duplicate, clear 4xx on an inaccessible repo)
- [ ] Insights: overview, commits, pulls (with reviewers), issues, contributors, collaborators, languages, activity
- [ ] GitHub rate-limit handling (429 with retry info)
- [ ] e2e access tests for the new routes

**Frontend (F3 part 1)**
- [ ] Project Details page: header, repo switcher, tabs
- [ ] Sections: GitHub stats, commits, PRs, contributors, collaborators, members, activity
- [ ] Owner-only actions: connect / disconnect a repo, manage members
- [ ] "Not found or no access" page for non-members

**Your check at the STOP**
- [ ] 👤 Connect a real repo and explore it; B can view it but not manage it

---

## Step 5 — Sync & insights ⬜

**Before you start:** Redis running locally; the pgvector extension created in the database.

**Backend (Iteration 4)**
- [ ] Redis + BullMQ worker (`npm run start:worker`); `/health` also checks the DB and Redis
- [ ] pgvector + `DocumentChunk` model + HNSW index migration
- [ ] `POST .../sync` and `GET .../sync-status`
- [ ] Ingestion: docs, PRs, issues, commits, manifests, file tree, light code indexing
- [ ] Chunker + content hashing (unchanged chunks skipped) + embeddings
- [ ] Tech stack, file tree and AI summary saved to the repository
- [ ] Unit tests for the chunker and hash/diff logic

**Frontend (F3 part 2)**
- [ ] Sync now button, sync status badge with stage/progress, Retry on failure
- [ ] Summary, tech stack chart, libraries tables, project structure tree

**Your check at the STOP**
- [ ] 👤 Sync a real repo, refresh the page to see the status, then see the results once it's READY

---

## Step 6 — AI Chat ⬜

**Before you start:** a Gemini API key.

**Backend (Iteration 5)**
- [ ] Gemini via the AI SDK, vector search filtered by `projectId` in SQL
- [ ] `POST .../assistant/ask` (streaming, with sources)
- [ ] Conversations: list / get / delete (each user sees only their own)
- [ ] Token usage logged per message; live test for project isolation

**Frontend (F4)**
- [ ] Chat page with a conversation sidebar, streamed Markdown answers, source chips, stop/retry
- [ ] Starter questions; banner when no repo is synced yet

**Your check at the STOP**
- [ ] 👤 Ask real questions and get answers with sources; B can't see A's chats

---

## Step 7 — Hardening & polish ⬜

**Backend (Iteration 6)**
- [ ] Throttling on `/assistant/ask` and `/sync`
- [ ] Audit log
- [ ] Eval set + `npm run eval`; `npm run reindex:all`
- [ ] README: full local setup without Docker

**Frontend (F5)**
- [ ] Skeletons, empty states, error boundaries, toasts
- [ ] Responsive layout, dark mode, friendly 429 handling
- [ ] Demo script in the README

**Your check at the STOP**
- [ ] 👤 Full demo run-through with both accounts
