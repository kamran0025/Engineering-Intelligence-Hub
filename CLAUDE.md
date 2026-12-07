# Engineering Intelligence Hub (POC) — Monorepo

Two apps, each run manually on the developer's machine (no Docker):

| Folder | App | Rules | Plan |
|---|---|---|---|
| `backend/` | NestJS API + BullMQ worker, API base http://localhost:3000/api/v1 | `backend/CLAUDE.md` | `backend/docs/IMPLEMENTATION_PLAN.md` |
| `frontend/` | React + Vite + Redux Toolkit web app, http://localhost:5173 | `frontend/CLAUDE.md` | `frontend/docs/FRONTEND_PLAN.md` |

Phase 1 (MVP) features: GitHub login, GitHub repository integration, AI project assistant (RAG), project-level access control.

## Build order
The app is built in 7 steps. **Every step is one feature slice, built frontend-first** with the `feature-slice` skill:

> **A. Contract** → **B. Frontend** → ⛔ **STOP 1: UI review** → **C. Backend API** → **D. Integrate** → ⛔ **STOP 2: real-data testing**

- **Frontend first:** build the step's pages, typed against the agreed API contract. Until the API exists, pages show
  their real loading/error states. **There is no mock data anywhere** (see "Testing policy").
- **STOP 1:** the user reviews the pages and the contract. Don't build the API until they approve.
- **Then the API:** build the backend endpoints to match the contract exactly (the `api-design` skill), and connect the pages to them.
- **STOP 2:** the user tests with real data: their two GitHub accounts, real repositories and real Gemini answers.
  **Do not start the next step until they explicitly approve** (e.g., "approved, continue to Step 3").
  If they report a problem, fix it and stop again.
- No live updates in Phase 1: the user refreshes the page to see new data. Socket.IO arrives in Phase 2.

Do one step per request. Never combine steps, and never start a step that isn't the next one in this table.

| Step | Feature slice | Frontend (plan) | Backend (plan) | What the user tests at STOP 2 |
|---|---|---|---|---|
| 1 | Skeleton | F0: scaffold + API health indicator | Iteration 0: skeleton | Both apps start; the app shows the API as healthy |
| 2 | Login & Settings | F1: Login, auth callback, Settings | Iteration 1: GitHub OAuth (cookies) | Log in with both GitHub accounts, see each profile, log out |
| 3 | Projects | F2: Projects Dashboard | Iteration 2: projects & RBAC | A creates projects and adds B; B only sees projects they're in |
| 4 | Project Details | F3 part 1: stats, commits, PRs, people, activity, members | Iteration 3: connect repo + insights | Connect a real repo and explore it; B can view, not manage |
| 5 | Sync & insights | F3 part 2: sync status, summary, tech stack, libraries, structure | Iteration 4: ingestion + summary | Sync a real repo, refresh to see status and results |
| 6 | AI Chat | F4: AI Chat | Iteration 5: AI assistant | Ask real questions, get answers with sources; B can't see A's chats |
| 7 | Hardening | F5: polish | Iteration 6: hardening | Full demo run-through with both accounts |

## Testing policy (no mock data)
- **No mocks anywhere:** no MSW, mock servers, fixture files, fake API responses, mocked Prisma/GitHub/Gemini clients,
  or demo-data seed scripts, in the app or in tests.
- **Allowed automated tests:**
  - Unit tests of **pure logic** with small inline inputs: chunker, hashing, crypto, mappers, error mapping,
    Redux reducers/selectors, `ApiError` parsing, utilities.
  - **Backend e2e tests** against a separate **test database** (`DATABASE_URL_TEST`): the tests create their own users,
    projects and memberships through the real services, then check auth, validation and the access-control matrix.
    Test sessions are issued by the real `AuthCookieService`.
  - **Live tests** (`npm run test:live` in `backend/`, run only when `GITHUB_TEST_TOKEN` and the Gemini key are set):
    real GitHub and Gemini calls for the GitHub integration, ingestion and the cross-project retrieval leakage check.
- Everything else is verified by the user at STOP 2 with real data.

## Project skills (`.claude/skills/`)
Use the matching skill whenever a task fits its description. These keep the architecture consistent:

| Skill | Use when |
|---|---|
| `feature-slice` | **Every build step**: frontend first, STOP 1 (UI review), API + integration, STOP 2 (real-data testing) |
| `api-design` | Designing or changing **any** backend endpoint (mandatory) |
| `backend-feature` | Adding a NestJS module, endpoint or service |
| `access-control-check` | Touching any project-scoped route, service method or query |
| `prisma-change` | Changing `schema.prisma` or writing a migration |
| `api-contract-sync` | A request/response shape changes on the backend |
| `frontend-feature` | Adding a page, feature, Redux slice, RTK Query endpoint or API call in the frontend |
| `github-integration` | Any code that calls the GitHub API |
| `rag-change` | Changing ingestion, chunking, embeddings, retrieval or prompts |
| `adr` | Making or changing an architecture decision |
| `architecture-review` | Before committing (also run it as `/architecture-review`) |
| `iteration-done` | Before STOP 2: checks, real-data test checklist, then stop (also run it as `/iteration-done`) |

## Contract between the apps
- All backend routes live under `/api/v1` (global prefix + URI versioning). Paths in the plans are relative to it.
- The backend's Swagger (`http://localhost:3000/docs`) is the API contract. When a backend response shape changes,
  update `frontend/src/types/api.ts` in the same step (`api-contract-sync` skill).
- Frontend state: Redux Toolkit. Server data is fetched with RTK Query through a custom axios base query, so every
  HTTP call goes through the single axios instance in `frontend/src/lib/http.ts`. The only exception is chat streaming.
- Auth: **cookie-based sessions**. The access and refresh tokens are httpOnly cookies set by the backend. Frontend code never
  sees or stores a token. axios sends cookies (`withCredentials: true`) and `X-Requested-With: XMLHttpRequest` (CSRF check).
- Errors: `{ statusCode, error, message, details?, requestId }`. Non-members get 404 on project routes.
- Chat streaming uses the Vercel AI SDK UI message stream protocol (backend `streamText` ↔ frontend `useChat`).
