---
name: architecture-review
description: Use before committing, when asked to review changes, or when invoked as /architecture-review. Reviews the current uncommitted diff against the project's architecture rules and skills and reports violations.
---

# Architecture review

> Review against the rules introduced **up to the current step** (root `CLAUDE.md` → "Conventions by step").
> Something a later step introduces is not a violation when it's missing.

Review the **current changes**, not the whole codebase.

## 1. Collect the diff
```bash
git status --short
git diff
git diff --cached
```
Include untracked new files (`git status` lists them; read them).

## 2. Check each changed area against its rules
| Changed files | Check against |
|---|---|
| `backend/src/**/*.controller.ts`, DTOs | `api-design` checklist, `backend-feature` layering |
| Anything repo-scoped (routes, services, SQL, GitHub calls) | `access-control-check` |
| `schema.prisma`, `migrations/` | `prisma-change` |
| `backend/src/github/**` or any GitHub API call anywhere | `github-integration` |
| `backend/src/ingestion/**`, `backend/src/ai/**` | `rag-change` |
| `frontend/src/**` | `frontend-feature` (Redux Toolkit/RTK Query structure, axios-only HTTP, loading/empty/error states) |
| Backend response/request shape changed | `api-contract-sync`: are frontend types/api/Postman updated? |

## 3. Automatic red flags (grep the diff)
- `from 'axios'` outside `frontend/src/lib/http.ts`; `fetch(` outside `chat-transport.ts`
- Any token in frontend code: `Authorization` headers, token fields in Redux state, `localStorage`/`sessionStorage`, URLs
- Backend returning a token in a response body; a GET endpoint that changes state; a route exempted from `CsrfGuard`
- Cookies set with `res.cookie(...)` outside `AuthCookieService`
- Any mock data: MSW, fixture files, hardcoded sample arrays, fake responses, mocked Prisma/GitHub/Gemini clients, demo seed scripts
- Polling (`pollingInterval`) or other live-update mechanisms in Phase 1
- `createApi(` outside `frontend/src/app/api.ts`; plain `useSelector`/`useDispatch` instead of the typed hooks
- API response data copied into a Redux slice (server data belongs in the RTK Query cache)
- TanStack Query, SWR, Zustand or React Context used for shared state
- `http` imported in a component or slice (only `axios-base-query.ts`, the auth thunk and `http.ts` itself)
- `process.env` outside `backend/src/config/`
- `$queryRawUnsafe`, or string-built SQL
- Prisma calls in a controller; GitHub API called (`fetch` to `api.github.com`) outside `src/github/`
- A controller returning a Prisma result without a mapper
- A route reading stored repo data without `RepoAccessGuard` (from Step 5), or a GitHub call that doesn't use the requesting user's own token
- `any`, `@ts-ignore`, `eslint-disable` without a justification comment
- `console.log` in backend code (use `Logger`)
- Secrets or tokens in logs or tests
- New dependency in `package.json` without an ADR

## 4. Report
Output a table, most severe first:

| Severity | File:line | Rule | Problem | Fix |
|---|---|---|---|---|

Severity levels: **Blocker** (security/access control, data leaks, broken contract), **Major** (layering, missing tests,
missing Swagger), **Minor** (naming, style). End with a verdict: "Ready to commit" or "Fix blockers first".
Offer to fix the findings, and don't fix them unasked.
