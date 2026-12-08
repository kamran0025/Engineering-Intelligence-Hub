# 0007. `/api/v1` prefix and API conventions

- Status: Accepted
- Date: 2026-12-08

## Context
Two apps share one HTTP contract. The frontend needs predictable paths, error bodies and status codes, and the contract
must be documented so both sides stay in sync.

## Decision
- All routes are served under `/api/v1` (`setGlobalPrefix('api')` + URI versioning, default version `1`).
  Swagger is at `/docs` (JSON at `/docs-json`) and is the contract; `frontend/src/types/api.ts` mirrors it.
- Every error is `{ statusCode, error, message, details, requestId }`, produced by one global `AllExceptionsFilter`
  (Prisma `P2002` → 409, `P2025` → 404, unknown errors → a generic 500 without internal details; 429s carry
  `Retry-After`). Validation errors are 400 with `details: [{ field, errors }]` from the global `ValidationPipe`
  (`whitelist`, `forbidNonWhitelisted`, `transform`).
- Every request gets an `x-request-id` (an incoming sane one is reused), returned as a header and in error bodies.
- Responses always go through response DTOs and mappers; never Prisma models or raw GitHub payloads.
- The detailed rules (naming, methods, pagination envelopes from Step 3) live in the `api-design` skill.

## Alternatives considered
- Header-based versioning: invisible in URLs and logs, harder to try in a browser.
- Nest's default error body: has no request id and differs between validation and other errors.

## Consequences
- Positive: one predictable contract; errors can be traced across both apps by request id.
- Negative / trade-offs: every endpoint needs DTOs, a mapper and Swagger decorators (more boilerplate).
