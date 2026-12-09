# Implementation Plan — Phase 1 (MVP)

Work through these iterations in order. Each one ends with its "Done when" checklist passing.
Each iteration is part of one build step in the root `CLAUDE.md`. Each step is built in both apps (backend + frontend)
and then stops for the user's check. **Build only what the current iteration lists** (root `CLAUDE.md` →
"Conventions by step"); later iterations add their own infrastructure. When a response shape changes, update
`frontend/src/types/api.ts` and the affected frontend code in the same step (`api-contract-sync` skill).
No mock data anywhere: tests follow the root `CLAUDE.md` → "Testing policy". "Done when" items that need real GitHub/Gemini
data are checked by the user at the STOP.
Backend-wide rules (stack, access control, pgvector, security) live in `backend/CLAUDE.md`.

The frontend (`frontend/`, React + Vite, http://localhost:5173) is built alongside the backend.
Its plan is `frontend/docs/FRONTEND_PLAN.md`. Every endpoint below exists because a frontend page needs it,
so keep response shapes stable and documented in Swagger. The shared build order is in the root `CLAUDE.md`.

**All endpoint paths in this plan are relative to `/api/v1`** (e.g., `GET /repos` is served at `GET /api/v1/repos`).
Every endpoint must pass the `api-design` skill checklist before its iteration counts as done.

### Frontend integration rules
- The frontend uses axios with `withCredentials: true`, so cookies are sent on every call.
- CORS: `origin: FRONTEND_URL`, `credentials: true`, allow the `X-Requested-With` header, expose the `x-request-id` header.
- **Cookie-based session auth** (details in `backend/CLAUDE.md` → "Cookie-based session auth"): after the OAuth callback,
  set the `access_token` and `refresh_token` httpOnly cookies and redirect to `${FRONTEND_URL}/auth/callback`.
  **Tokens never appear in a URL or response body.** The frontend just calls `GET /me`.
  localhost:3000 and localhost:5173 count as the same site, so `sameSite=lax` cookies work in local dev.
  In production, the frontend and API must share a site (`app.example.com` + `api.example.com`) or sit behind one domain.
- Every state-changing request from the frontend carries `X-Requested-With: XMLHttpRequest` (CSRF check).
- List endpoints return `{ items, page, pageSize, total }` (or `{ items, nextCursor }` when proxying GitHub).
- Error shape: `{ statusCode, error, message, details?, requestId }` (see the `api-design` skill).

---

## Data model (Prisma)

The target schema. **Models are added in the iteration that needs them:** `User` + `RefreshToken` in Iteration 1,
`Repository` (+ `SyncStatus`), `DocumentChunk` and the `vector` extension in Iteration 4, `Conversation` + `Message` in
Iteration 5. Iterations 2 and 3 store nothing: they read GitHub live with the user's own token. There are no project,
member or role tables: GitHub decides who can see a repository (ADR 0014). Each addition gets its own migration
(`prisma-change` skill). With Prisma 7, the generator is `prisma-client` (output `../src/generated/prisma`) and the
datasource URL lives in `prisma.config.ts`, not in the schema.

```prisma
generator client {
  provider        = "prisma-client-js"
  previewFeatures = ["postgresqlExtensions"]
}

datasource db {
  provider   = "postgresql"
  url        = env("DATABASE_URL")
  extensions = [vector]
}

model User {
  id             String          @id @default(uuid())
  githubId       Int             @unique
  username       String          @unique
  name           String?
  email          String?
  avatarUrl      String?
  githubTokenEnc String?
  githubScopes   String?         // scopes granted at last login, shown on the Settings page
  lastLoginAt    DateTime?
  refreshTokens  RefreshToken[]
  conversations  Conversation[]
  createdAt      DateTime        @default(now())
  updatedAt      DateTime        @updatedAt
}

model RefreshToken {
  id        String   @id @default(uuid())
  userId    String
  tokenHash String   @unique
  expiresAt DateTime
  revokedAt DateTime?
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  createdAt DateTime @default(now())
}

enum SyncStatus {
  QUEUED
  RUNNING
  READY
  FAILED
}

// One row per GitHub repository, shared by everyone who can see the repo on GitHub.
// Created on the first sync. Access is checked against GitHub (RepoAccessGuard), never stored here.
model Repository {
  id             String          @id @default(uuid())
  githubId       Int             @unique   // GitHub's repo id: survives renames and transfers
  owner          String                    // current owner login (updated on each sync)
  name           String                    // current repo name (updated on each sync)
  defaultBranch  String?
  metadata       Json?           // description, languages, topics, stars, recent commits, open PR/issue counts
  summary        String?         // AI-generated repository summary, produced at the end of each sync
  techStack      Json?           // parsed from manifests: { languages, frameworks, dependencies[], devDependencies[] }
  fileTree       Json?           // depth-limited directory structure for the repository page
  syncStatus     SyncStatus      @default(QUEUED)
  syncError      String?
  lastSyncedAt   DateTime?
  lastSyncedById String?         // the user whose token ran the last sync
  chunks         DocumentChunk[]
  conversations  Conversation[]
  createdAt      DateTime        @default(now())
  updatedAt      DateTime        @updatedAt

  @@index([owner, name])
}

model DocumentChunk {
  id           String     @id @default(uuid())
  repositoryId String
  sourceType   String     // readme | doc | code | manifest | file_tree | commit | pull_request | issue | repo_metadata
  sourceRef    String     // file path or PR/issue number — used for incremental sync
  sourceUrl    String
  title        String?
  chunkIndex   Int
  content      String
  contentHash  String
  tokenCount   Int?
  embedding    Unsupported("vector(768)")?
  repository   Repository @relation(fields: [repositoryId], references: [id], onDelete: Cascade)
  createdAt    DateTime   @default(now())
  updatedAt    DateTime   @updatedAt

  @@unique([repositoryId, sourceRef, chunkIndex])
  @@index([repositoryId])
}

model Conversation {
  id           String     @id @default(uuid())
  repositoryId String
  userId       String
  title        String?
  messages     Message[]
  repository   Repository @relation(fields: [repositoryId], references: [id], onDelete: Cascade)
  user         User       @relation(fields: [userId], references: [id], onDelete: Cascade)
  createdAt    DateTime   @default(now())
  updatedAt    DateTime   @updatedAt

  @@index([repositoryId, userId])
}

model Message {
  id             String       @id @default(uuid())
  conversationId String
  role           String       // user | assistant
  content        String
  sources        Json?        // [{ sourceUrl, sourceType, title }]
  inputTokens    Int?
  outputTokens   Int?
  conversation   Conversation @relation(fields: [conversationId], references: [id], onDelete: Cascade)
  createdAt      DateTime     @default(now())
}
```

Hand-edited migration in Iteration 4 (after `DocumentChunk` is added):
```sql
CREATE INDEX IF NOT EXISTS document_chunk_embedding_idx
  ON "DocumentChunk" USING hnsw (embedding vector_cosine_ops);
```

---

## Iteration 0 — Skeleton (Step 1) ✅

Keep it minimal: a NestJS app that starts and answers one request. No database, Redis, auth, Swagger or worker yet.

**Tasks**
- `nest new` (NestJS 12, TypeScript strict, ESM), without the scaffold's `@nestjs/observe` telemetry module.
- `app.setGlobalPrefix('api')` + `app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' })`.
- CORS: `origin: FRONTEND_URL`, `credentials: true` (so the frontend can call the API).
- `PORT` (default 3000) and `FRONTEND_URL` (default http://localhost:5173) from `.env` via `@nestjs/config`; `.env.example`.
- `GET /health` → `200 { "status": "ok" }`.
- ESLint + Prettier, Vitest; one unit test for the health controller.

**Endpoints**
| Method | Path | Response |
|---|---|---|
| GET | `/health` | `200 { status: "ok" }` (public) |

**Done when**
- [ ] `npm run start:dev` starts and logs the URL; `curl http://localhost:3000/api/v1/health` returns `{"status":"ok"}`.
- [ ] `npm run lint`, `npm run build` and `npm run test` pass.

---

## Iteration 1 — GitHub OAuth login (Step 2) ✅

**Endpoints**
| Method | Path | Notes |
|---|---|---|
| GET | `/auth/github` | Generate `state`, set httpOnly cookie, redirect to `https://github.com/login/oauth/authorize` |
| GET | `/auth/github/callback` | Verify state → exchange code at `https://github.com/login/oauth/access_token` → fetch `/user` + `/user/emails` → upsert user (store `githubScopes`, `lastLoginAt`) → store encrypted GitHub token → set `access_token` + `refresh_token` cookies → redirect to `${FRONTEND_URL}/auth/callback` (on error: `${FRONTEND_URL}/login?error=<code>`) |
| POST | `/auth/refresh` | Reads the `refresh_token` cookie, rotates it, sets new `access_token` + `refresh_token` cookies → **204** (no body). Invalid/expired → 401 and both cookies cleared |
| POST | `/auth/logout` | Revokes the refresh token, clears both cookies → 204 |
| GET | `/me` | `{ id, username, name, email, avatarUrl, githubProfileUrl, githubConnected, githubScopes, lastLoginAt, createdAt }` (never includes the token) |
| GET | `/me/github-status` | Checks the stored token against GitHub (`GET /user`) → `{ connected, scopes, rateLimitRemaining }`, for the Settings page |

**Foundations this iteration introduces** (first iteration that needs them, root `CLAUDE.md` → "Conventions by step")
- `config/`: zod-validated env (`DATABASE_URL`, `DATABASE_URL_TEST`, `GITHUB_*`, `JWT_*`, `COOKIE_SECURE`, `TOKEN_ENCRYPTION_KEY`);
  the app refuses to start with a missing variable and names it.
- Prisma + PostgreSQL: `PrismaService` (global), the `User` and `RefreshToken` models (see "Data model"), migration
  `add_users_and_refresh_tokens`, and `npm run prisma:migrate:test` for the test database.
- Global exception filter (standard error shape), request-id middleware (`x-request-id`), `ValidationPipe`, `helmet`,
  `cookie-parser`, Swagger at `/docs`, the Postman collection in `docs/postman/`.
- e2e test setup against `DATABASE_URL_TEST`.

**Notes**
- Access JWT payload: `{ sub: userId, username }`, signed with `JWT_SECRET`, TTL from env, delivered only as the `access_token` cookie.
- Refresh token: random 64 bytes, SHA-256 hash stored in `RefreshToken`, rotated on every refresh. Reuse of a revoked token
  revokes all of the user's refresh tokens.
- `AuthCookieService` sets and clears both cookies with identical options (see `backend/CLAUDE.md`).
- `CsrfGuard` (global) and the CORS config are part of this iteration.
- `common/crypto.ts`: `encrypt(plain)` / `decrypt(cipher)` with AES-256-GCM (iv + authTag + ciphertext, base64).
- Postman: log in once through the browser, then copy the `access_token` / `refresh_token` cookies into Postman's cookie jar
  for `localhost`, and add `X-Requested-With: XMLHttpRequest` to the collection headers. No JSON-token dev mode.
- e2e tests use a supertest agent that keeps cookies, plus a test helper that creates a user in the test database and issues session cookies through the real `AuthCookieService`.

**Done when**
- [ ] Browser login via `/auth/github` creates a user and sets both httpOnly cookies (check DevTools → Application → Cookies).
- [ ] `/me` works with the cookie; 401 without it. No endpoint ever returns a token in its body.
- [ ] Refresh rotates the cookies; the old refresh token is rejected (and its reuse revokes all sessions).
- [ ] A POST without `X-Requested-With`, or with a foreign `Origin`, gets 403.
- [ ] Logout clears both cookies and revokes the refresh token.
- [ ] Tampered or missing `state` → no session; redirect to `${FRONTEND_URL}/login?error=state_mismatch` (ADR 0005). Unknown callback parameters from GitHub (e.g. `iss`) are ignored.
- [ ] GitHub token is encrypted in DB and never appears in any response or log.
- [ ] Unit tests for crypto util and token service.

---

## Iteration 2 — My repositories (Step 3) — built, waiting for the user's check

A logged-in user sees **their own GitHub repositories**: the ones they own or are a collaborator on, fetched live from
GitHub with their own token (ADR 0014). Nothing is stored. The first version of this step (hub projects with members and
roles, ADR 0013) was replaced.

**Endpoints**
| Method | Path | Response |
|---|---|---|
| GET | `/repos?q=&type=all\|owner\|collaborator&page=1&pageSize=20` | `200 { items: RepoSummaryDto[], page, pageSize, total }` |

- Query: `q` (optional, case-insensitive match on `fullName` and `description`), `type` (default `all`), `page` (default 1),
  `pageSize` (default 20, max 100).
- `RepoSummaryDto`:
  `{ githubId: number, owner, name, fullName, description: string | null, private: boolean, htmlUrl, defaultBranch,
  language: string | null, stargazersCount, forksCount, openIssuesCount, myAccess: 'owner' | 'collaborator',
  permission: 'admin' | 'maintain' | 'write' | 'triage' | 'read', pushedAt: string | null, updatedAt: string }`.
- Errors: 401 no session; 400 validation; 429 GitHub rate limit (with `Retry-After`); 502 with
  `details.reason: "github_reauth_required"` (token revoked on GitHub: logging in again fixes it; the frontend shows a
  "Log in with GitHub again" button); 502 "GitHub is unavailable".

**Foundations this iteration introduces** (root `CLAUDE.md` → "Conventions by step")
- The GitHub client wrapper in `src/github/` (`github-integration` skill): one shared `GithubHttp` (`fetch` with a timeout,
  one retry on 5xx/network errors, rate-limit logging, error classification via `classifyGithubResponse`) and
  `GithubClientFactory.forUser(userId)`, which decrypts the user's stored token and returns a client bound to it. No Octokit.
- Pagination envelopes: `PaginationQueryDto` + `Paginated<T>` in `src/common/dto/`.

**Notes**
- The backend calls GitHub `GET /user/repos?affiliation=owner,collaborator&sort=pushed&per_page=100` page by page
  (capped at 10 pages = 1000 repos) with the requesting user's token, maps each repo to `RepoSummaryDto` (`myAccess` =
  `owner` when the user owns it, otherwise `collaborator`; `permission` = the highest of GitHub's `permissions` flags),
  filters by `q` and `type`, then paginates in memory.
- Only repos the user owns or was added to as a collaborator are listed. Repos seen only through organization
  membership are left out (the user's choice at the Step 3 check).
- No caching in Step 3 (Redis arrives in Step 5).

**Done when**
- [ ] Unit tests: repo mapper (`myAccess`, `permission`), `q`/`type` filter, in-memory pagination, GitHub error mapping.
- [ ] e2e: `GET /repos` without a session → 401; invalid `type`, `page` or `pageSize` → 400.
- [ ] Swagger documents the endpoint, its DTOs and error responses; the Postman collection has the request.
- [ ] 👤 At the STOP: accounts A and B each see only their own repos (owned and collaborator, no organization-only
  repos), including private ones; search and the Owner / Collaborator filter work.

---

## Iteration 3 — Repository details (Step 4)

Repository insights are **proxied live from GitHub with the requesting user's own token**. Nothing is stored and no guard
is needed: GitHub's answer to each call is the access check (ADR 0014). A GitHub 404 (repo doesn't exist or the user
can't see it) → our **404** "Repository not found or no access".

**Endpoints** (all under `/repos/:owner/:name`, all need a session, paginated where it makes sense)
| Method | Path | Source (GitHub REST) | Returns |
|---|---|---|---|
| GET | `/repos/:owner/:name` | `/repos/{o}/{n}` | overview: description, stars, forks, watchers, open issues, default branch, created/pushed dates, topics, license, private, `htmlUrl`, the caller's `permission` |
| GET | `.../commits?page=` | `/repos/{o}/{n}/commits` | sha, message, author (login, avatar), date, url |
| GET | `.../pulls?state=&page=` | `/pulls` + `/pulls/{n}/reviews` + `requested_reviewers` | number, title, author, state, created/merged, **reviewers** (requested + reviewed, with review state), url |
| GET | `.../issues?state=&page=` | `/issues` (skip items that are PRs) | number, title, author, state, labels, comments, created/closed, url |
| GET | `.../contributors` | `/contributors` | login, avatar, contributions |
| GET | `.../collaborators` | `/collaborators` | login, avatar, permission. **Needs push access on the repo**: if GitHub returns 403, respond `{ available: false, reason: 'requires_push_access' }` instead of an error |
| GET | `.../languages` | `/languages` | `{ language: bytes }` + percentages |
| GET | `.../activity?page=` | `/repos/{o}/{n}/events` | normalized feed: type (push, PR opened/merged, issue, review, release), actor, title, url, timestamp |

**Foundations this iteration introduces:** `@nestjs/throttler` (a sensible global default per user), live tests
(`npm run test:live`, run only when `GITHUB_TEST_TOKEN` is set).

**Notes**
- Every call goes through `GithubClientFactory.forUser(userId)`: the requesting user's own token, never another user's.
- Normalize GitHub payloads into small DTOs. Never return raw GitHub JSON to the frontend.
- GitHub list endpoints don't return totals: use `{ items, nextCursor }` (or `{ items, page, hasNextPage }` from the `Link` header).
- Rate limits: a 403/429 with `x-ratelimit-remaining: 0` → 429 with `Retry-After`.
- No caching yet (Redis arrives in Step 5).

**Done when**
- [ ] Unit tests for every mapper (PR reviewers, issues without PRs, activity normalization, language percentages) and the
  collaborators 403 → `{ available: false }` mapping.
- [ ] e2e: every route → 401 without a session; invalid query params → 400.
- [ ] Live tests: a public repo returns overview, commits and PRs; a repo the test token can't see → 404.
- [ ] 👤 At the STOP: open a real repo and explore it; opening a repo you can't access on GitHub shows "not found".

---

## Iteration 4 — Sync & insights: ingestion pipeline (BullMQ worker) (Step 5)

**Foundations this iteration introduces:** Redis (`REDIS_URL`, now also checked by `GET /health`, which returns
`{ status, db, redis, timestamp }` and 503 with `details` when one is down), BullMQ + the worker entry point
(`src/worker.ts`, `npm run start:worker`), the `Repository` model, the `vector` extension and the `DocumentChunk` model
with its HNSW index, the `RepoAccessGuard`, and a short Redis cache for GitHub responses
(`gh:{userId}:{owner}/{name}:{endpoint}:{hash}`, `GITHUB_CACHE_TTL_SECONDS`).

**`RepoAccessGuard`** (ADR 0014) on every repo route that reads stored data:
- Calls GitHub `GET /repos/{owner}/{name}` with the caller's token, cached in Redis ~5 min per user + repo.
- Attaches `request.repoAccess = { githubId, owner, name, permission }`. No access (GitHub 404/403) → **404**
  "Repository not found or no access".
- Stored rows are looked up by `githubId` (from `request.repoAccess`), never by the `:owner/:name` in the URL alone.
- `@RequireRepoPermission('write')` → 403 when the caller's permission is below `write` (owner or a collaborator with push access).

**Queue**: `ingestion`, job `sync-repo { repositoryId, userId }`, attempts 3, exponential backoff, `jobId = repositoryId`
to dedupe concurrent syncs. **The job uses the token of the user who started it** (`userId`), stored as `lastSyncedById`.

**Endpoints**
| Method | Path | Access |
|---|---|---|
| POST | `/repos/:owner/:name/sync` | `RepoAccessGuard` + `@RequireRepoPermission('write')`. Creates the `Repository` row (keyed by `githubId`) on first sync, enqueues the job → 202 |
| GET | `/repos/:owner/:name/sync-status` | `RepoAccessGuard` → `{ status, stage, progress, lastSyncedAt, error }` (`status: 'NOT_SYNCED'` when there's no row yet) |
| GET | `/repos/:owner/:name/summary` | `RepoAccessGuard` → AI summary (null until the first sync) |
| GET | `/repos/:owner/:name/tech-stack` | `RepoAccessGuard` → languages, frameworks, dependencies, devDependencies |
| GET | `/repos/:owner/:name/structure` | `RepoAccessGuard` → depth-limited file tree (default depth 3) |

**Processor steps**
1. Set `syncStatus = RUNNING`; update `owner`/`name`/`defaultBranch` from GitHub (renames are followed through `githubId`).
2. Fetch sources via GitHub REST with the starting user's token:
   - Tree of default branch (`git/trees/{branch}?recursive=1`) → pick `README*`, `docs/**`, `**/*.md`, `**/*.mdx`, `ADR*/**`, plus `package.json` / top-level config (skip `node_modules`, `vendor`, `dist`, files > 200 KB).
   - Last N (e.g., 50) PRs and issues: title + body + labels + reviewers (skip PRs from the issues endpoint).
   - Last N (e.g., 100) commit messages, grouped into chunks of ~20 commits ("commit" source type).
   - Repo metadata as one synthetic "repo_metadata" document.
   - **Manifests** (`package.json`, `requirements.txt`, `pyproject.toml`, `go.mod`, `pom.xml`, `build.gradle`, `Gemfile`, `composer.json`):
     parse them into `Repository.techStack`, and index them as "manifest" chunks.
   - **File tree**: save a depth-limited tree to `Repository.fileTree` and index a text rendering of it as a "file_tree" chunk,
     so the chat can answer "how is this repository structured?".
   - **Source code (light indexing, needed for codebase/API questions in the chat)**: source files with allowed extensions
     (`.ts .tsx .js .jsx .py .go .java .kt .rb .php .cs .rs`). Skip tests, generated files, lockfiles and files over 100 KB.
     Cap at `MAX_CODE_FILES` (default 300), prioritizing entry points, routes/controllers, services, models/schemas and configs.
     Chunk code by ~80–120 lines with ~15 lines of overlap, with each chunk prefixed by its file path and starting line.
     Use the line range in `sourceUrl` (`.../blob/{sha}/{path}#L10-L120`). Full AST-aware indexing stays in Phase 2.
3. Chunk (`src/ingestion/chunker.ts`, exporting a `CHUNKER_VERSION` constant that is included in each chunk's hash): split markdown by headings, then by size (~500–800 tokens, ~100 overlap). Prefix each chunk with its context (`repo / path / heading`).
4. Compute `contentHash` (SHA-256) per chunk; skip unchanged chunks; delete chunks whose `sourceRef` no longer exists.
5. `embedMany` in batches (e.g., 50), `outputDimensionality: 768`, `taskType: RETRIEVAL_DOCUMENT`, L2-normalize.
6. Upsert chunks via raw SQL with `::vector`.
7. **Generate the repository summary**: one Gemini call (`generateText`) over the README, repo metadata, tech stack and file tree,
   which produces a 150–250 word summary (purpose, main components, stack, how to run). Save it to `Repository.summary`.
   Run it only when those inputs changed.
8. Set `syncStatus = READY`, `lastSyncedAt = now()`, `lastSyncedById`; on final failure `FAILED` + `syncError`.
   Report progress (`job.updateProgress({ stage, processed, total })`) so `GET /sync-status` can return
   `{ status, stage, progress, lastSyncedAt, error }` for the frontend's progress indicator.

**Done when**
- [ ] Syncing a real repo results in `READY` with chunks in DB.
- [ ] Re-sync with no changes performs 0 embedding calls.
- [ ] Editing one doc re-embeds only that doc's chunks.
- [ ] A failing job ends `FAILED` with an error message after retries.
- [ ] Unit tests for chunker, hash/diff logic and the permission comparison (`read` < `triage` < `write` < `maintain` < `admin`).
- [ ] e2e: every new route → 401 without a session; `POST /sync` without the CSRF header → 403.
- [ ] Live tests: `RepoAccessGuard` → 404 for a repo the test token can't see; `permission` read correctly for an owned repo.
- [ ] 👤 At the STOP: sync a real repo, refresh to see status and results; a user without write access can't start a sync.

---

## Iteration 5 — AI repository assistant (Step 6)

**Endpoints** (all behind `JwtAuthGuard` + `RepoAccessGuard`; conversations are the caller's own only)
| Method | Path | Notes |
|---|---|---|
| POST | `/repos/:owner/:name/assistant/ask` `{ question, conversationId? }` | streams; the repo must have been synced (otherwise 409 "Repository not synced yet") |
| GET | `/repos/:owner/:name/conversations` | the caller's conversations for this repo |
| GET | `/repos/:owner/:name/conversations/:id` | own only (someone else's → 404) |
| DELETE | `/repos/:owner/:name/conversations/:id` | own only (someone else's → 404) |

**Flow**
1. Guards (JWT + `RepoAccessGuard`), then load the `Repository` row by `request.repoAccess.githubId`.
2. Embed question (`taskType: RETRIEVAL_QUERY`, 768 dims, normalized).
3. Retrieval (raw SQL):
   ```sql
   SELECT id, "sourceType", "sourceUrl", title, content,
          1 - (embedding <=> $1::vector) AS score
   FROM "DocumentChunk"
   WHERE "repositoryId" = $2 AND embedding IS NOT NULL
   ORDER BY embedding <=> $1::vector
   LIMIT 8;
   ```
   Drop results under a minimum score threshold (configurable).
4. Build prompt: system rules + repo metadata summary + numbered context chunks + last few conversation messages + question.
5. `streamText` with `google(CHAT_MODEL)`. Stream to the client using the **AI SDK UI message stream protocol**,
   so the frontend's `useChat` hook from `@ai-sdk/react` consumes it directly. Check the installed `ai` version's docs for the
   exact helper that pipes the UI message stream to a Node/Express response. Send the retrieved chunks as **source parts**
   (url + title + sourceType) at the start of the stream. Return the `conversationId` (new or existing) in message metadata
   or a response header. On finish, persist the user and assistant messages with `sources` and token usage.
6. If no chunks pass the threshold, answer that the indexed docs don't cover it (still log it).

**System prompt (starting point)**
> You are an engineering assistant for the repository "{owner}/{name}". Answer only using the context below.
> Cite sources inline as [1], [2] matching the numbered context. If the context does not contain the
> answer, say "I couldn't find this in the repository's indexed documentation" and suggest where to look.
> Never invent file names, APIs, or decisions.

**Done when**
- [ ] Streaming answer with citations for a question covered by the README.
- [ ] Unanswerable question → explicit "couldn't find" response.
- [ ] Live test (`npm run test:live`): chunks from repo X never appear in answers about repo Y.
- [ ] e2e: another user's conversation → 404; conversation routes → 401 without a session.
- [ ] 👤 At the STOP: account B can't see account A's conversations, and can't chat about a repo B can't access on GitHub.
- [ ] Token usage logged per message.

---

## Iteration 6 — Hardening (Step 7)

- Throttle `/assistant/ask` (e.g., 20/min/user) and `/sync` (e.g., 5/hour/repo).
- Audit log table/entries: logins, syncs started, questions asked.
- Eval set: `docs/eval/questions.json` (10–20 Q&A with expected source paths) + `npm run eval` script reporting hit-rate@8 and answer-has-citation rate.
- `npm run reindex:all` script that queues a full re-sync of every repository (used by the `rag-change` skill), each with
  the token of the user who last synced it.
- Postman collection + environment in `docs/postman/`.
- README: local setup (Postgres + pgvector, Redis, GitHub OAuth App, Gemini key), scripts, architecture diagram.

**Done when**
- [ ] All tests green; eval script runs; README lets a new dev run the app from scratch without Docker.

---

## Phase 2 backlog (do not build in Phase 1)
- Grouping repositories into projects/workspaces (and asking the assistant across several repos).
- Migrate GitHub OAuth App → GitHub App (fine-grained read-only, per-repo installation tokens, webhooks for auto re-sync).
- Jira integration (OAuth 2.0 3LO), PR ↔ ticket linking.
- Onboarding / handover document generation.
- Activity tracking + Socket.IO live feed and sync-status push.
- File uploads (local → Cloudinary/S3) as additional knowledge sources.
- Full code-level indexing (AST-aware chunking, whole repo, symbol graph). Phase 1 only does the light, capped indexing above.
