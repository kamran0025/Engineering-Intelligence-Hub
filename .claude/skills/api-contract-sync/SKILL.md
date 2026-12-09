---
name: api-contract-sync
description: Use after any backend change to an endpoint's path, params, request body or response shape, to update the frontend types, RTK Query endpoints and the Postman collection in the same change.
---

# API contract sync

During a build step, the **contract types** written in phase A (`frontend/src/types/api.ts`) come first, and the backend is
built to match them (see the `feature-slice` skill). After integration, the backend's Swagger (`/docs-json`) is the
source of truth. Either way, both apps must match in the same change, so they never drift.

## Steps
1. **List what changed:** new/removed endpoints, renamed fields, new optional/required fields, status code changes.
2. **Frontend types** (`frontend/src/types/api.ts`):
   - Add/update interfaces named exactly like the backend DTOs (`RepoSummaryDto` → `RepoSummaryDto`;
     keep a consistent `...Dto` suffix).
   - Optional backend fields are `field?: T`. Nullable fields are `field: T | null`. Dates are `string` (ISO).
   - Reuse the shared `Paginated<T>` and `CursorPage<T>` types.
3. **RTK Query endpoints** (`frontend/src/features/<feature>/api.ts`, via `api.injectEndpoints`):
   - Update the endpoint's `query` (url, method, `data`, `params`) and its generic types
     (`builder.query<Paginated<RepoSummaryDto>, ListReposParams>`).
   - Paths are relative to `VITE_API_URL` (which already includes `/api/v1`). Requests go through `axiosBaseQuery`.
   - Never import axios or `http` here: endpoints only describe requests.
4. **Cache tags:** check `providesTags` / `invalidatesTags` still match. A new mutation must invalidate everything it changes
   (e.g., deleting a conversation invalidates `{ type: 'Conversation', id: 'LIST' }`; a finished sync invalidates `RepoInsight` and `SyncStatus` for that repo).
   New resource types get a new entry in `tagTypes` in `src/app/api.ts`.
5. **Fix usages:** run `npm run typecheck` in `frontend/` and fix every error. Don't silence them with `as any`.
6. **Postman** (`backend/docs/postman/`): add/update requests, using `{{baseUrl}}` = `http://localhost:3000/api/v1`
   with session cookies in Postman's cookie jar and the `X-Requested-With: XMLHttpRequest` collection header, plus an example response.

## Breaking changes
Removing or renaming a field or changing a status code is a breaking change. In the POC, update both apps together.
Mention it in the commit message (`BREAKING:` line) and record it with the `adr` skill if it reflects a design change.
