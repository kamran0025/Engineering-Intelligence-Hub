# Engineering Intelligence Hub — Backend

## What this project is
A POC "Engineering Intelligence Hub" that helps developers understand their existing GitHub repositories.
Phase 1 (MVP) scope:
1. **GitHub login** — developers sign in with GitHub OAuth 2.0.
2. **GitHub integration** — list the user's own repositories (owned and collaborator) and fetch their info
   (metadata, docs, commits, PRs, issues, people).
3. **AI repository assistant** — RAG-based Q&A over a repository's documentation + GitHub data, with source citations.
4. **Access control** — GitHub decides: every repository call uses the requesting user's own token, and a repo the user
   can't see on GitHub is a 404 in the hub (ADR 0014). No hub projects, members or roles.

Out of scope for Phase 1 (do NOT build yet): Jira, onboarding/handover doc generation,
Socket.IO real-time, file uploads (Cloudinary/S3), full AST code indexing, Docker.

The full iteration plan with acceptance criteria is in `docs/IMPLEMENTATION_PLAN.md`. Work follows the build order in
`../CLAUDE.md`: each step is built in both apps (the `feature-slice` skill), then we stop for the user's check.
Never start the next step without approval.

**Minimal, add as needed.** The sections below describe the target architecture. Each rule applies only from the step
that introduces it (root `CLAUDE.md` → "Conventions by step"). Don't build Redis, the worker, pgvector, Gemini or
GitHub API code before their step.

This is the `backend/` folder of a two-app repo. The React frontend lives in `../frontend` (plan: `../frontend/docs/FRONTEND_PLAN.md`).
The backend API is the frontend's only data source. Never let the frontend call GitHub or Gemini directly.

## Tech stack
| Area | Choice |
|---|---|
| Runtime / language | Node.js (LTS) + TypeScript (strict mode) |
| Framework | NestJS 12 (ESM-only: `"type": "module"`, relative imports end in `.js`, `import.meta.dirname` instead of `__dirname`) |
| Database | PostgreSQL (Step 2) + `pgvector` extension (Step 5) |
| ORM | Prisma 7 (`prisma-client` generator → `src/generated/prisma`, `prisma.config.ts`, `@prisma/adapter-pg`) |
| Auth | GitHub OAuth 2.0 (OAuth App) → own session as **httpOnly cookies** (JWT access cookie + rotating refresh cookie) |
| Authorization | GitHub decides repository access (user's own token, ADR 0014); `RepoAccessGuard` + `@RequireRepoPermission()` on routes reading stored repo data (from Step 5) |
| AI SDK | Vercel AI SDK (`ai`, `@ai-sdk/google`) |
| Chat model | Gemini (model ID from env `CHAT_MODEL`) |
| Embeddings | `gemini-embedding-001`, **768 dimensions** (env `EMBEDDING_MODEL`, `EMBEDDING_DIMS`) |
| Vector search | pgvector, HNSW index, cosine distance |
| Background jobs | BullMQ + Redis (Step 5) |
| GitHub API | Small `fetch`-based wrapper in `src/github/` (`GithubHttp`: timeout, one retry, rate-limit logging, error classification; `GithubClientFactory.forUser()`), no Octokit |
| API docs / testing | Swagger (`@nestjs/swagger`) at `/docs`, **Vitest** (the NestJS 12 default: pure-logic unit tests, e2e on a test DB, opt-in live tests), Postman collection |
| Security | `helmet`, `@nestjs/throttler` (Step 4), `cookie-parser`, AES-256-GCM for stored tokens |
| Config | `@nestjs/config` with zod validation — app must fail fast on missing env vars |

## Local environment (no Docker)
The developer runs everything manually on their machine:
- PostgreSQL running locally (from Step 2). This machine: Postgres 14 on port **5433** (5432 is Postgres 12), with pgvector installed.
  `CREATE EXTENSION IF NOT EXISTS vector;` goes into the Step 5 migration; on Postgres 14 it must be created by a superuser first.
- Redis running locally (from Step 5).
- Processes from the same codebase:
  - API: `npm run start:dev` (entry `src/main.ts`)
  - Worker (from Step 5): `npm run start:worker` (entry `src/worker.ts`, runs only BullMQ processors)
- Never add Dockerfiles or docker-compose.

### Environment variables (`.env`, provide `.env.example`)
Add each variable (to the zod schema and `.env.example`) in the step that first uses it: Step 1 needs only `PORT` and
`FRONTEND_URL`; Step 2 adds the database, GitHub OAuth, JWT, cookie and encryption variables; Redis comes in Step 5, Gemini in Step 6.
```
PORT=3000
NODE_ENV=development
DATABASE_URL=postgresql://user:pass@localhost:5432/eng_hub
DATABASE_URL_TEST=postgresql://user:pass@localhost:5432/eng_hub_test   # e2e tests only
GITHUB_TEST_TOKEN=             # optional: enables `npm run test:live` (real GitHub calls)
REDIS_URL=redis://localhost:6379
GITHUB_CLIENT_ID=
GITHUB_CLIENT_SECRET=
GITHUB_CALLBACK_URL=http://localhost:3000/api/v1/auth/github/callback
GITHUB_SCOPES=read:user user:email repo
FRONTEND_URL=http://localhost:5173
JWT_SECRET=
JWT_ACCESS_TTL=15m
JWT_REFRESH_TTL=7d
COOKIE_SECURE=false            # true in production (HTTPS)
TOKEN_ENCRYPTION_KEY=           # 32-byte base64 key for AES-256-GCM
MAX_CODE_FILES=300
GITHUB_CACHE_TTL_SECONDS=300
GOOGLE_GENERATIVE_AI_API_KEY=
CHAT_MODEL=gemini-2.5-flash     # configurable; never hardcode
EMBEDDING_MODEL=gemini-embedding-001
EMBEDDING_DIMS=768
```

## Module layout
The target layout. Folders appear in the step that needs them (Step 1 has only `main.ts`, `app.module.ts` and `health/`).
```
src/
  health/        GET /health (Step 1)
  config/        env schema (zod) + typed config service
  prisma/        PrismaService (global module)
  common/        guards, decorators, filters, interceptors, crypto util
  auth/          GitHub OAuth flow, cookie JWT strategy, JwtAuthGuard, CsrfGuard, refresh/logout
  users/         /me
  github/        GithubHttp (fetch wrapper) + GithubClientFactory (per-user token), repo/PR/issue/content fetchers
  repos/         GET /repos (Step 3), repo insights (Step 4), RepoAccessGuard + Repository data (Step 5)
  ingestion/     BullMQ queue producer + processor: fetch → chunk → embed → store
  ai/            EmbeddingService, RetrievalService (raw SQL vector search), ChatService
  assistant/     ask endpoint (streaming), conversations/messages
  main.ts        API bootstrap
  worker.ts      worker bootstrap (ingestion processors only)
test/            e2e tests (auth, validation, RepoAccessGuard from Step 5) + live tests (from Step 4)
docs/            IMPLEMENTATION_PLAN.md
```

## Non-negotiable rules

### API design (every endpoint)
- All routes are served under **`/api/v1`**: `app.setGlobalPrefix('api')` + `app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' })`.
  Swagger stays at `/docs`. Endpoint paths in the plan are relative to `/api/v1`.
- **Before creating or changing any endpoint, follow the `api-design` skill** (`.claude/skills/api-design/SKILL.md` in this folder)
  and complete its checklist: naming, methods, status codes, request/response DTOs, pagination, error shape,
  validation, guards, Swagger and tests. New modules follow the `backend-feature` skill.
- Never return Prisma models directly. Every response goes through an explicit response DTO and mapper.

### Access control
GitHub decides who can see a repository (ADR 0014). The hub has no projects, members or roles of its own.
- Every repository call to GitHub uses the **requesting user's own token** (decrypted from the DB), never another user's
  token or a shared one. The sync job uses the token of the user who started it.
- A repo the user can't see on GitHub → **404** "Repository not found or no access": the same answer for
  "doesn't exist" and "no access", so existence is not leaked.
- Step 4 (live data, nothing stored) needs no guard: GitHub's answer to each call is the access check.
- From Step 5, **every repo-scoped route that reads stored data** (`Repository`, `DocumentChunk`, conversations) goes
  through `JwtAuthGuard` **and** `RepoAccessGuard` (calls `GET /repos/{owner}/{name}` with the caller's token, cached in Redis
  ~5 min per user+repo, attaches `request.repoAccess`). Starting a sync also needs `@RequireRepoPermission('write')`.
- **Vector search must filter by `repositoryId` inside the SQL query** (`WHERE "repositoryId" = $1`), never filter results afterwards.
- A user's conversations are visible only to that user (`Conversation` belongs to `repositoryId` + `userId`).
- Every new repo-scoped endpoint needs e2e tests for 401 and validation (no GitHub mocks, so e2e can't fake GitHub's
  answer), and a live test (`npm run test:live`, from Step 4) that a repo the test token can't see returns 404.

### Prisma + pgvector
- Prisma has no native vector type: declare `embedding Unsupported("vector(768)")?`.
- Insert/search embeddings with `$executeRaw` / `$queryRaw` using tagged templates (parameterized — never string-concatenate SQL).
- Vector literal format: `'[0.1,0.2,...]'::vector`.
- Create the HNSW index in a hand-edited migration:
  `CREATE INDEX IF NOT EXISTS document_chunk_embedding_idx ON "DocumentChunk" USING hnsw (embedding vector_cosine_ops);`
- Use `<=>` (cosine distance) for search.
- Whenever `prisma/schema.prisma` changes (adding or updating models, fields, enums or indexes), run a migration right away with a meaningful snake_case name that describes the change, e.g. `npx prisma migrate dev --name add_repository_table`. Never leave a schema change without its migration (see the `prisma-change` skill).

### Embeddings (Gemini)
- Use `embedMany` from `ai` for batches, `embed` for the query.
- Pass `providerOptions.google.outputDimensionality = 768`.
- Task type: `RETRIEVAL_DOCUMENT` when indexing, `RETRIEVAL_QUERY` when embedding a question.
- **L2-normalize vectors** before storing/searching (only full 3072-dim output is pre-normalized).
- Max input is 2048 tokens per text; chunks target ~500–800 tokens with ~100 token overlap.
- Wrap embedding calls behind an `EmbeddingService` interface so the provider can be swapped.

### Secrets & tokens
- GitHub access tokens stored encrypted (AES-256-GCM, `TOKEN_ENCRYPTION_KEY`); never logged, never returned by any API.
- OAuth flow uses a random `state` stored in a short-lived httpOnly cookie and verified on callback.

### Cookie-based session auth
- The browser never sees a token. Both session tokens are **httpOnly cookies**, and the API never returns tokens in a body or URL.
  | Cookie | Contents | Path | Max-Age |
  |---|---|---|---|
  | `access_token` | signed JWT `{ sub, username }` | `/api` | `JWT_ACCESS_TTL` (15m) |
  | `refresh_token` | random 64 bytes (SHA-256 hash stored in DB) | `/api/v1/auth` (only sent to refresh/logout) | `JWT_REFRESH_TTL` (7d) |
- All cookies: `httpOnly: true`, `sameSite: 'lax'`, `secure: COOKIE_SECURE`. Set and clear them only via a shared
  `AuthCookieService`, so the options are identical everywhere (otherwise clearing silently fails).
- `JwtStrategy` reads the token from the `access_token` cookie (`ExtractJwt.fromExtractors([req => req.cookies?.access_token])`).
  No `Authorization` header support in Phase 1.
- Refresh tokens rotate on every `POST /auth/refresh`. Reusing an old (revoked) refresh token revokes all of that user's sessions.
- **CSRF protection** (needed because the browser sends cookies automatically). A global `CsrfGuard` checks every
  POST/PUT/PATCH/DELETE request:
  1. The `X-Requested-With: XMLHttpRequest` header must be present (browsers won't let other sites send it without a CORS preflight,
     and CORS only allows `FRONTEND_URL`).
  2. If an `Origin` header is present, it must equal `FRONTEND_URL`.
  Failing either → **403** `{ error: "Forbidden", message: "CSRF check failed" }`.
  GET requests must never change state. The OAuth routes are GETs and are protected by the `state` check instead.
- CORS: `origin: FRONTEND_URL`, `credentials: true`, `allowedHeaders: ['Content-Type', 'X-Requested-With']`.

### AI assistant behaviour
- System prompt: answer **only** from provided context; if context is insufficient, say so explicitly.
- Every answer returns the list of sources (`sourceUrl`, `sourceType`, title) used.
- Stream responses (`streamText` → SSE / `pipeDataStreamToResponse` or equivalent for Nest).
- Log token usage per request.

### Code conventions
- TypeScript strict; no `any` unless justified with a comment.
- DTOs with `class-validator`; global `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })`.
- Controllers thin, logic in services. One module per domain.
- Consistent error shape via a global exception filter.
- Swagger decorators on every controller/DTO.
- Use `Logger` from `@nestjs/common`; never log secrets or full tokens.
- After each step: run `npm run lint`, `npm run build`, `npm run test` and (from Step 2) `npm run test:e2e`, and update the Postman collection in `docs/postman/` (from Step 2).
