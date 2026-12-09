---
name: api-design
description: Use whenever you create, rename or change a backend REST endpoint (route, method, request body, query params, response shape or status code) in the NestJS backend. Mandatory for every new API.
---

# API design standard

> **Applies progressively.** Use only the rules already introduced by the current step (root `CLAUDE.md` →
> "Conventions by step"). For example, Step 1's `GET /health` needs only the `/api/v1` path; DTOs, the error filter,
> Swagger and e2e tests start in Step 2.

Every endpoint in `backend/` must follow these rules. Work through the checklist at the end before calling the endpoint done.

## 1. URL & resource naming
- All routes live under `/api/v1` (global prefix + URI versioning). Controllers declare only the resource path.
- Resources are **plural nouns** in **kebab-case**: `/repos`, `/conversations`, `/sync-status`.
- Repositories are addressed like on GitHub: `/repos/:owner/:name/...` (ADR 0014). Nest at most one level below that:
  `/repos/:owner/:name/conversations/:conversationId`.
  Don't go deeper. If you need to, add a top-level resource with a filter.
- No verbs in paths, **except** action sub-resources for things that aren't CRUD: `POST .../sync`, `POST .../assistant/ask`.
- Path params are named `:owner`, `:name`, `:conversationId` (not `:id` when nested). `:owner`/`:name` are validated
  against GitHub's allowed characters; our own ids (`:conversationId`) with `ParseUUIDPipe`.
- Query params are camelCase: `?state=open&page=2&pageSize=20&sort=-createdAt`.

## 2. HTTP methods & status codes
| Operation | Method | Success |
|---|---|---|
| List | GET | 200 + paginated envelope |
| Read one | GET | 200 |
| Create | POST | **201** + created resource |
| Partial update | PATCH | 200 + updated resource |
| Replace (rare) | PUT | 200 |
| Delete | DELETE | **204** with no body |
| Start an async job | POST (action) | **202** + `{ jobId, status, statusUrl }` |
| Streaming (chat) | POST | 200 streamed (AI SDK UI message stream) |

Errors:
| Code | When |
|---|---|
| 400 | Validation failed (`details` lists field errors) |
| 401 | Missing, invalid or expired `access_token` cookie |
| 403 | Authenticated, can see the repo, but lacks the required GitHub permission (e.g. `write` to start a sync), or the CSRF check failed |
| 404 | Not found **or the user can't see the repo on GitHub** ("Repository not found or no access"; never reveal existence) |
| 409 | Conflict / duplicate (Prisma `P2002`) |
| 429 | Rate limited (include `Retry-After`) |
| 502 | Upstream failure (GitHub or Gemini returned an error) |
| 503 | Dependency down (DB/Redis) |

Never return 200 with an error inside the body. Never return 500 on purpose: unexpected errors are caught by the global filter.

## 3. Request DTOs
- One class per input: `ListReposQueryDto`, `AskQuestionDto`, `ListCommitsQueryDto` (`PartialType(...)` for updates).
- Validate everything with `class-validator`: types, lengths (`@MaxLength`), enums (`@IsEnum`), formats. Cap string sizes.
- Query DTOs use `@Type(() => Number)` for numbers and give defaults in the class.
- Global `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })` is already on. Don't bypass it.
- Never accept `userId`, `permission` or a repository id from the body when they can come from the token, the path or `request.repoAccess`.

## 4. Response DTOs
- **Never return Prisma models or raw GitHub/Gemini payloads.** Define a response class (`RepoSummaryDto`)
  and a mapper function (`toRepoSummary(payload)`) in the module's `mappers/` folder.
- JSON fields are camelCase. Dates are ISO 8601 UTC strings. IDs are UUID strings.
- Never include secrets: tokens, token hashes, encrypted fields, internal error messages.
- Use `null` for "known to be empty". Omit optional fields only when that's documented.

## 5. Pagination, filtering, sorting
- Offset pagination for DB lists: `?page=1&pageSize=20` (default 20, max 100), response
  `{ items: T[], page, pageSize, total }`.
- Cursor pagination when proxying GitHub: `{ items: T[], nextCursor: string | null }`.
- Shared `PaginationQueryDto` and `Paginated<T>` generic live in `src/common/dto/`. Reuse them.
- Sorting: `?sort=field` or `?sort=-field`. Validate against an allow-list of fields.
- Filtering: explicit, validated query params (`?state=open`). No free-form filter strings.

## 6. Errors
- Throw Nest exceptions (`NotFoundException`, `ConflictException`, ...) or domain errors mapped in the global filter.
- The global exception filter always returns:
  ```json
  { "statusCode": 404, "error": "Not Found", "message": "Repository not found or no access", "details": null, "requestId": "..." }
  ```
- Prisma errors are mapped in one place: `P2002` → 409, `P2025` → 404.
- GitHub errors are mapped by the GitHub client wrapper (see the `github-integration` skill).
- Never leak stack traces, SQL or upstream raw messages. Log them server-side with the `requestId`.

## 7. Security & cross-cutting
- Auth is cookie-based: `JwtAuthGuard` (reads the `access_token` cookie) on every route except `/health`, `/auth/github`,
  `/auth/github/callback`, `/auth/refresh`.
- **Never return a token in a response body or URL.** Session tokens are set only through `AuthCookieService`.
- **GET must never change state.** State-changing operations are POST/PATCH/PUT/DELETE, which the global `CsrfGuard` protects.
  Don't exempt a route from `CsrfGuard` without an ADR.
- Repo-scoped routes use the caller's own GitHub token; from Step 5, routes that read stored repo data also need
  `RepoAccessGuard` (see the `access-control-check` skill).
- Expensive endpoints (AI, sync, GitHub proxies) get a `@Throttle()` override.
- A request-ID middleware sets `x-request-id` (reuses the incoming header if present). Include it in logs and error bodies.
- Async work (sync, summaries) goes to BullMQ. The endpoint returns 202 and never awaits the job.

## 8. Swagger (required on every endpoint)
- Controller: `@ApiTags('repos')`, `@ApiCookieAuth('access_token')`.
- Method: `@ApiOperation({ summary })`, a success decorator with `type` (`@ApiOkResponse`, `@ApiCreatedResponse`,
  `@ApiNoContentResponse`, `@ApiAcceptedResponse`), and the relevant error responses (`@ApiNotFoundResponse`, ...).
- Paginated responses use a shared `ApiPaginatedResponse(Dto)` decorator.

## 9. Tests (required)
- Unit test for the service logic and the mapper.
- e2e test (supertest) covering: success status + response shape, 400 on invalid input, 401 without token,
  and (from Step 5) the `RepoAccessGuard`/conversation-ownership checks. GitHub access itself is covered by live tests.

## 10. Afterwards
- Run the `api-contract-sync` skill: frontend types, frontend `api.ts` function, Postman collection.
- If this endpoint introduces a new pattern or breaks a rule above for a good reason, record it with the `adr` skill.

## Checklist (copy into your final message and tick each item)
- [ ] Path follows naming rules, is under `/api/v1`, path params validated
- [ ] Correct method and success status (201 create / 204 delete / 202 async)
- [ ] Request DTO with full validation; no identity fields taken from the body
- [ ] Response DTO + mapper; no Prisma/GitHub objects or secrets leaked
- [ ] Pagination/sorting/filtering use the shared DTOs, with limits
- [ ] Errors use Nest exceptions and the standard shape; Prisma/GitHub errors mapped
- [ ] Guards (JWT cookie, `RepoAccessGuard` from Step 5) and throttling where needed; state changes are not GETs (CSRF-protected)
- [ ] No tokens in response bodies or URLs
- [ ] Swagger decorators complete, including error responses
- [ ] Unit + e2e tests written and passing
- [ ] Frontend types, `api.ts` and Postman updated (`api-contract-sync`)
