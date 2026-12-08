---
name: adr
description: Use when making, changing or reversing an architecture or technology decision (new library, auth approach, data model pattern, API convention exception, infrastructure choice), or when asked why something is built a certain way.
---

# Architecture Decision Records

ADRs live in `docs/adr/` at the repo root, named `NNNN-short-title.md` (`0003-github-oauth-app-for-mvp.md`).
Numbers are sequential and never reused.

## When to write one
- Adding a dependency that shapes the architecture (queue, ORM, UI kit, state library).
- Choosing between real alternatives (OAuth App vs GitHub App, offset vs cursor pagination).
- Breaking or bending a rule in `CLAUDE.md` or a skill.
- Changing an earlier ADR → write a new ADR that **supersedes** it, and update the old one's status.

Small, reversible implementation details don't need an ADR.

## Template
```markdown
# NNNN. Title

- Status: Proposed | Accepted | Superseded by NNNN
- Date: YYYY-MM-DD

## Context
What problem or force led to this decision (2–5 sentences).

## Decision
What we chose, stated plainly.

## Alternatives considered
- Option — why not

## Consequences
- Positive:
- Negative / trade-offs:
- Follow-ups (with phase):
```

## Planned ADRs (write each one in the step where the decision first matters)
1. `0001-modular-monolith-nestjs.md`: one NestJS app + a separate worker entry point, no microservices for the POC.
2. `0002-postgres-pgvector-for-vectors.md`: one database for relational data and embeddings; Prisma + raw SQL for vectors.
3. `0003-github-oauth-app-for-mvp.md`: OAuth App with the `repo` scope (broad access) now; GitHub App in Phase 2.
4. `0004-gemini-embedding-768-dims.md`: `gemini-embedding-001` at 768 dims to fit the HNSW index limit; normalize vectors.
5. `0005-cookie-based-session-auth.md`: access and refresh tokens as httpOnly `SameSite=Lax` cookies, CSRF via the
   `X-Requested-With` header + `Origin` check, nothing in URLs or JS. Trade-off: non-browser clients would need a separate token type later.
6. `0006-axios-single-instance-frontend.md`: one axios instance with interceptors; fetch only for chat streaming.
7. `0007-api-v1-prefix-and-conventions.md`: `/api/v1`, error shape, pagination envelopes (points to the `api-design` skill).
8. `0008-light-code-indexing-in-mvp.md`: capped source-file indexing now; AST indexing in Phase 2.
9. `0009-redux-toolkit-and-rtk-query.md`: Redux Toolkit for client state, RTK Query (with an axios base query) for all server
   data; one `createApi`; no TanStack Query/Context for shared state.
10. `0010-small-steps-minimal-build.md`: each step builds only what it needs in both apps, then stops for the user's check
   (real data, two GitHub accounts). No mock data anywhere; testing policy as in the root `CLAUDE.md`.
11. `0011-no-live-updates-in-phase-1.md`: data refreshes on reload, refetch or tag invalidation; Socket.IO in Phase 2.
12. `0012-nestjs-12-esm-vitest-backend.md`: NestJS 12 is ESM-only, so backend tests use Vitest (its default); the frontend uses Jest + RTL.

After writing an ADR, add a one-line entry to `docs/adr/README.md` (index: number, title, status).
