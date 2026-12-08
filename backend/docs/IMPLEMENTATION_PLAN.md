# Implementation Plan — Phase 1 (MVP)

Work through these iterations in order. Each one ends with its "Done when" checklist passing.
Each iteration is part of one build step in the root `CLAUDE.md`. Each step is built in both apps (backend + frontend)
and then stops for the user's check. **Build only what the current iteration lists** (root `CLAUDE.md` →
"Conventions by step"); later iterations add their own infrastructure. When a response shape changes, update
`frontend/src/types/api.ts` and the affected frontend code in the same step (`api-contract-sync` skill).
No mock data anywhere: tests follow the root `CLAUDE.md` → "Testing policy". "Done when" items that need real GitHub/Gemini
data are checked by the user at the STOP.
Project-wide rules (stack, access control, pgvector, security) live in `backend/CLAUDE.md`.

The frontend (`frontend/`, React + Vite, http://localhost:5173) is built alongside the backend.
Its plan is `frontend/docs/FRONTEND_PLAN.md`. Every endpoint below exists because a frontend page needs it,
so keep response shapes stable and documented in Swagger. The shared build order is in the root `CLAUDE.md`.

**All endpoint paths in this plan are relative to `/api/v1`** (e.g., `GET /projects` is served at `GET /api/v1/projects`).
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
`Project` + `ProjectMember` (+ `ProjectRole`) in Iteration 2, `Repository` (+ `SyncStatus`) in Iteration 3,
`DocumentChunk` + the `vector` extension in Iteration 4, `Conversation` + `Message` in Iteration 5. Each addition gets
its own migration (`prisma-change` skill). With Prisma 7, the generator is `prisma-client` (output `../src/generated/prisma`)
and the datasource URL lives in `prisma.config.ts`, not in the schema.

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
  memberships    ProjectMember[]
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

model Project {
  id           String          @id @default(uuid())
  name         String
  description  String?
  members      ProjectMember[]
  repositories Repository[]
  chunks       DocumentChunk[]
  conversations Conversation[]
  createdAt    DateTime        @default(now())
  updatedAt    DateTime        @updatedAt
}

enum ProjectRole {
  OWNER
  MEMBER
}

model ProjectMember {
  userId    String
  projectId String
  role      ProjectRole
  user      User    @relation(fields: [userId], references: [id], onDelete: Cascade)
  project   Project @relation(fields: [projectId], references: [id], onDelete: Cascade)
  createdAt DateTime @default(now())

  @@id([userId, projectId])
  @@index([projectId])
}

enum SyncStatus {
  QUEUED
  RUNNING
  READY
  FAILED
}

model Repository {
  id            String          @id @default(uuid())
  projectId     String
  owner         String
  name          String
  defaultBranch String?
  metadata      Json?           // description, languages, topics, stars, recent commits, open PR/issue counts
  summary       String?         // AI-generated project summary, produced at the end of each sync
  techStack     Json?           // parsed from manifests: { languages, frameworks, dependencies[], devDependencies[] }
  fileTree      Json?           // depth-limited directory structure for the Project Details page
  syncStatus    SyncStatus      @default(QUEUED)
  syncError     String?
  lastSyncedAt  DateTime?
  connectedById String
  project       Project         @relation(fields: [projectId], references: [id], onDelete: Cascade)
  chunks        DocumentChunk[]
  createdAt     DateTime        @default(now())

  @@unique([projectId, owner, name])
}

model DocumentChunk {
  id           String     @id @default(uuid())
  projectId    String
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
  project      Project    @relation(fields: [projectId], references: [id], onDelete: Cascade)
  repository   Repository @relation(fields: [repositoryId], references: [id], onDelete: Cascade)
  createdAt    DateTime   @default(now())
  updatedAt    DateTime   @updatedAt

  @@unique([repositoryId, sourceRef, chunkIndex])
  @@index([projectId])
}

model Conversation {
  id        String    @id @default(uuid())
  projectId String
  userId    String
  title     String?
  messages  Message[]
  project   Project   @relation(fields: [projectId], references: [id], onDelete: Cascade)
  user      User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  createdAt DateTime  @default(now())
  updatedAt DateTime  @updatedAt

  @@index([projectId, userId])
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

## Iteration 1 — GitHub OAuth login (Step 2)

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

## Iteration 2 — Projects & RBAC (Step 3)

**Endpoints**
| Method | Path | Role |
|---|---|---|
| POST | `/projects` | any authenticated user (creator becomes OWNER) |
| GET | `/projects` | lists only projects the user is a member of. Each item: `{ id, name, description, myRole, memberCount, repositories: [{ id, fullName, syncStatus, lastSyncedAt }] }` (feeds the Projects Dashboard) |
| GET | `/projects/:projectId` | MEMBER+ |
| PATCH | `/projects/:projectId` | OWNER |
| DELETE | `/projects/:projectId` | OWNER |
| GET | `/projects/:projectId/members` | MEMBER+ |
| POST | `/projects/:projectId/members` `{ githubUsername, role }` | OWNER |
| PATCH | `/projects/:projectId/members/:userId` `{ role }` | OWNER |
| DELETE | `/projects/:projectId/members/:userId` | OWNER |

**Notes**
- `@ProjectRole(ProjectRole.OWNER)` decorator + `ProjectRoleGuard` reading `projectId` from route params; attaches `request.projectMembership`.
- Role hierarchy: OWNER ⊇ MEMBER.
- Adding a member: the user must have logged in at least once (exists in `User`); otherwise 404 with a clear message. (Pending invites are a Phase 2 feature.)
- Prevent removing/demoting the last OWNER.

**Done when**
- [ ] e2e: owner / member / non-member matrix for every route above (non-member → 404, member on owner route → 403).
- [ ] Cannot remove the last owner.
- [ ] `GET /projects` never returns projects the user isn't in.

---

## Iteration 3 — Connect a GitHub repository (Step 4)

**Endpoints**
| Method | Path | Role |
|---|---|---|
| POST | `/projects/:projectId/repositories` `{ owner, name }` or `{ url }` | OWNER |
| GET | `/projects/:projectId/repositories` | MEMBER+ |
| GET | `/projects/:projectId/repositories/:repoId` | MEMBER+ |
| GET | `/projects/:projectId/repositories/:repoId/pulls?state=open` | MEMBER+ |
| GET | `/projects/:projectId/repositories/:repoId/issues?state=open` | MEMBER+ |
| DELETE | `/projects/:projectId/repositories/:repoId` | OWNER |

**Repository insights endpoints (feed the Project Details page)**. All are MEMBER+ and paginated where it makes sense.

| Method | Path | Source (GitHub REST) | Returns |
|---|---|---|---|
| GET | `.../repositories/:repoId/overview` | DB snapshot + `/repos/{o}/{r}` | stars, forks, watchers, open issues/PRs, default branch, created/pushed dates, topics, license, AI `summary` |
| GET | `.../repositories/:repoId/commits?page=` | `/repos/{o}/{r}/commits` | sha, message, author (login, avatar), date, url |
| GET | `.../repositories/:repoId/pulls?state=&page=` | `/pulls` + `/pulls/{n}/reviews` + `requested_reviewers` | number, title, author, state, created/merged, **reviewers** (requested + reviewed, with review state), url |
| GET | `.../repositories/:repoId/contributors` | `/contributors` | login, avatar, contributions |
| GET | `.../repositories/:repoId/collaborators` | `/collaborators` | login, avatar, permission. **Needs push access on the repo**: if GitHub returns 403, respond `{ available: false, reason }` instead of an error |
| GET | `.../repositories/:repoId/languages` | `/languages` | `{ language: bytes }` + percentages |
| GET | `.../repositories/:repoId/tech-stack` | DB `techStack` (parsed during sync) | languages, frameworks, dependencies, devDependencies |
| GET | `.../repositories/:repoId/structure` | DB `fileTree` | depth-limited tree (default depth 3) |
| GET | `.../repositories/:repoId/activity?page=` | `/repos/{o}/{r}/events` | normalized feed: type (push, PR opened/merged, issue, review, release), actor, title, url, timestamp |

Also add **project members**, the people with access in this app (distinct from GitHub collaborators), to `GET /projects/:projectId`.

**Insights notes**
- Cache GitHub proxy responses in Redis for 5 minutes per `(repoId, endpoint, params)` to stay inside GitHub rate limits.
- Normalize GitHub payloads into small DTOs. Never return raw GitHub JSON to the frontend.
- When the project has several repos, the frontend picks one with a repo switcher. Every endpoint is per repo.

**Notes**
- `GithubClientFactory.forUser(userId)` → decrypts token → returns Octokit instance.
- On connect: verify access with `GET /repos/{owner}/{repo}` using the connecting owner's token; on 404/403 return a clear error.
- Snapshot into `metadata`: description, topics, languages (`/languages`), default branch, stars, last 10 commits, open PR/issue counts.
- PR/issue list endpoints proxy GitHub live using the connecting owner's token (members don't need their own repo access in MVP — document this decision).
- Handle GitHub rate limits: read `x-ratelimit-remaining`, return 429 with retry info when exhausted.
- Connecting a repo enqueues a `sync-repo` job (processor implemented in Iteration 4; stub it here).

**Done when**
- [ ] Owner can connect a public and a private repo they can access.
- [ ] Inaccessible repo → clear 4xx error.
- [ ] Members can view metadata/PRs/issues; non-members get 404.
- [ ] Duplicate connect → 409.

---

## Iteration 4 — Ingestion pipeline (BullMQ worker) (Step 5)

**Foundations this iteration introduces:** Redis (`REDIS_URL`, now also checked by `GET /health`, which returns
`{ status, db, redis, timestamp }` and 503 with `details` when one is down), BullMQ + the worker entry point
(`src/worker.ts`, `npm run start:worker`), the `vector` extension and the `DocumentChunk` model with its HNSW index.

**Queue**: `ingestion`, job `sync-repo { repositoryId }`, attempts 3, exponential backoff, `jobId = repositoryId` to dedupe concurrent syncs.

**Endpoints**
| Method | Path | Role |
|---|---|---|
| POST | `/projects/:projectId/repositories/:repoId/sync` | OWNER |
| GET | `/projects/:projectId/repositories/:repoId/sync-status` | MEMBER+ |

**Processor steps**
1. Set `syncStatus = RUNNING`.
2. Fetch sources via GitHub REST:
   - Tree of default branch (`git/trees/{branch}?recursive=1`) → pick `README*`, `docs/**`, `**/*.md`, `**/*.mdx`, `ADR*/**`, plus `package.json` / top-level config (skip `node_modules`, `vendor`, `dist`, files > 200 KB).
   - Last N (e.g., 50) PRs and issues: title + body + labels + reviewers (skip PRs from the issues endpoint).
   - Last N (e.g., 100) commit messages, grouped into chunks of ~20 commits ("commit" source type).
   - Repo metadata as one synthetic "repo_metadata" document.
   - **Manifests** (`package.json`, `requirements.txt`, `pyproject.toml`, `go.mod`, `pom.xml`, `build.gradle`, `Gemfile`, `composer.json`):
     parse them into `Repository.techStack`, and index them as "manifest" chunks.
   - **File tree**: save a depth-limited tree to `Repository.fileTree` and index a text rendering of it as a "file_tree" chunk,
     so the chat can answer "how is this project structured?".
   - **Source code (light indexing, needed for codebase/API questions in the chat)**: source files with allowed extensions
     (`.ts .tsx .js .jsx .py .go .java .kt .rb .php .cs .rs`). Skip tests, generated files, lockfiles and files over 100 KB.
     Cap at `MAX_CODE_FILES` (default 300), prioritizing entry points, routes/controllers, services, models/schemas and configs.
     Chunk code by ~80–120 lines with ~15 lines of overlap, with each chunk prefixed by its file path and starting line.
     Use the line range in `sourceUrl` (`.../blob/{sha}/{path}#L10-L120`). Full AST-aware indexing stays in Phase 2.
3. Chunk (`src/ingestion/chunker.ts`, exporting a `CHUNKER_VERSION` constant that is included in each chunk's hash): split markdown by headings, then by size (~500–800 tokens, ~100 overlap). Prefix each chunk with its context (`repo / path / heading`).
4. Compute `contentHash` (SHA-256) per chunk; skip unchanged chunks; delete chunks whose `sourceRef` no longer exists.
5. `embedMany` in batches (e.g., 50), `outputDimensionality: 768`, `taskType: RETRIEVAL_DOCUMENT`, L2-normalize.
6. Upsert chunks via raw SQL with `::vector`.
7. **Generate the project summary**: one Gemini call (`generateText`) over the README, repo metadata, tech stack and file tree,
   which produces a 150–250 word summary (purpose, main components, stack, how to run). Save it to `Repository.summary`.
   Run it only when those inputs changed.
8. Set `syncStatus = READY`, `lastSyncedAt = now()`; on final failure `FAILED` + `syncError`.
   Report progress (`job.updateProgress({ stage, processed, total })`) so `GET /sync-status` can return
   `{ status, stage, progress, lastSyncedAt, error }` for the frontend's progress indicator.

**Done when**
- [ ] Connecting a real repo results in `READY` with chunks in DB.
- [ ] Re-sync with no changes performs 0 embedding calls.
- [ ] Editing one doc re-embeds only that doc's chunks.
- [ ] A failing job ends `FAILED` with an error message after retries.
- [ ] Unit tests for chunker and hash/diff logic.

---

## Iteration 5 — AI project assistant (Step 6)

**Endpoints**
| Method | Path | Role |
|---|---|---|
| POST | `/projects/:projectId/assistant/ask` `{ question, conversationId? }` | MEMBER+ (streams) |
| GET | `/projects/:projectId/conversations` | MEMBER+ (own only) |
| GET | `/projects/:projectId/conversations/:id` | MEMBER+ (own only) |
| DELETE | `/projects/:projectId/conversations/:id` | MEMBER+ (own only) |

**Flow**
1. Guards (JWT + project membership).
2. Embed question (`taskType: RETRIEVAL_QUERY`, 768 dims, normalized).
3. Retrieval (raw SQL):
   ```sql
   SELECT id, "sourceType", "sourceUrl", title, content,
          1 - (embedding <=> $1::vector) AS score
   FROM "DocumentChunk"
   WHERE "projectId" = $2 AND embedding IS NOT NULL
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
> You are an engineering assistant for the project "{projectName}". Answer only using the context below.
> Cite sources inline as [1], [2] matching the numbered context. If the context does not contain the
> answer, say "I couldn't find this in the project's indexed documentation" and suggest where to look.
> Never invent file names, APIs, or decisions.

**Done when**
- [ ] Streaming answer with citations for a question covered by the README.
- [ ] Unanswerable question → explicit "couldn't find" response.
- [ ] Live test (`npm run test:live`): a user in project A never gets chunks from project B in answer sources.
- [ ] 👤 At the STOP: account B can't open account A's project chat or conversations.
- [ ] Conversations are private to their user.
- [ ] Token usage logged per message.

---

## Iteration 6 — Hardening (Step 7)

- Throttle `/assistant/ask` (e.g., 20/min/user) and `/sync` (e.g., 5/hour/repo).
- Audit log table/entries: logins, member changes, repo connect/disconnect, questions asked.
- Eval set: `docs/eval/questions.json` (10–20 Q&A with expected source paths) + `npm run eval` script reporting hit-rate@8 and answer-has-citation rate.
- `npm run reindex:all` script that queues a full re-sync of every repository (used by the `rag-change` skill).
- Postman collection + environment in `docs/postman/`.
- README: local setup (Postgres + pgvector, Redis, GitHub OAuth App, Gemini key), scripts, architecture diagram.

**Done when**
- [ ] All tests green; eval script runs; README lets a new dev run the project from scratch without Docker.

---

## Phase 2 backlog (do not build in Phase 1)
- Migrate GitHub OAuth App → GitHub App (fine-grained read-only, per-repo installation tokens, webhooks for auto re-sync).
- Jira integration (OAuth 2.0 3LO), PR ↔ ticket linking.
- Onboarding / handover document generation.
- Activity tracking + Socket.IO live feed and sync-status push.
- File uploads (local → Cloudinary/S3) as additional knowledge sources.
- Full code-level indexing (AST-aware chunking, whole repo, symbol graph). Phase 1 only does the light, capped indexing above.
- Pending invites for users who haven't logged in yet.
