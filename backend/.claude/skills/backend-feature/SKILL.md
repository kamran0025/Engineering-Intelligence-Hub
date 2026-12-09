---
name: backend-feature
description: Use when adding a new NestJS module, controller, service, endpoint or background job to the backend, to keep the folder layout and layering consistent.
---

# Backend feature

> **Applies progressively.** Use only the rules already introduced by the current step (root `CLAUDE.md` →
> "Conventions by step"). Don't add modules (Redis, worker, GitHub client, AI) before their step.

## 1. Plan first
- Find the feature in `backend/docs/IMPLEMENTATION_PLAN.md`. If it isn't there, say so and ask before building it.
- List the endpoints you'll add and design each one with the `api-design` skill.
- If the database changes, follow the `prisma-change` skill first.

## 2. Module layout
```
src/<feature>/
  <feature>.module.ts
  <feature>.controller.ts        # HTTP only: guards, params, DTOs, status codes, Swagger
  <feature>.service.ts           # business logic, transactions, authorization-aware queries
  dto/
    create-<thing>.dto.ts
    update-<thing>.dto.ts
    list-<things>-query.dto.ts
    <thing>-response.dto.ts
  mappers/
    <thing>.mapper.ts            # entity → response DTO, pure functions
  <feature>.service.spec.ts
test/<feature>.e2e-spec.ts
```
Background work: `src/ingestion/processors/<job>.processor.ts`, with job names and payload types in `src/ingestion/jobs.ts`.

## 3. Layering rules
- **Controllers** never touch Prisma, the GitHub client or the AI SDK. They call one service method and return its DTO.
- **Services** own the logic. They use `PrismaService`, `GithubClientFactory`, `EmbeddingService`, `ChatService`.
  No `Request`/`Response` objects in services.
- Cross-module access goes through the other module's exported **service**, never its Prisma tables directly.
  Export only what other modules need.
- Multi-write operations use `prisma.$transaction`.
- Config comes from the typed config service, never `process.env` outside `src/config/`.
- No circular module imports. If two modules need each other, extract the shared part.

## 4. Implementation order
1. DTOs (request + response) and the mapper.
2. Service methods + unit tests for their pure logic only (no mocked Prisma, GitHub or Gemini; see "Testing policy" in the root `CLAUDE.md`).
3. Controller with guards, pipes and Swagger decorators.
4. Register the module in `AppModule` (or the worker module for processors).
5. e2e tests on the test database, including the access checks (`access-control-check`). Live tests (`test:live`) for real GitHub/Gemini paths.
6. `api-contract-sync` for the frontend and Postman.

## 5. Naming
- Files kebab-case (`repo-insights.service.ts`), classes PascalCase, methods camelCase verbs (`listRepos`, `listCommits`).
- Services return response DTOs or domain objects, never `any`.
- Logger: `private readonly logger = new Logger(ReposService.name)`. Never log tokens, secrets or full prompts.

## 6. Done means
- `npm run lint`, `npm run test`, `npm run test:e2e` pass.
- The `api-design` checklist is pasted and ticked in your final message.
