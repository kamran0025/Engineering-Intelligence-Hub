---
name: feature-slice
description: Use for every build step in the root CLAUDE.md build order, or whenever asked to build a feature end to end. It sets the workflow (build the step minimally in backend + frontend → STOP for the user's check), uses no mock data anywhere, and requires the user's explicit approval before the next step.
---

# Feature slice: one small step, both apps, then stop

```
1. Plan → 2. Backend → 3. Frontend → 4. Check → ⛔ STOP (the user checks it) → next step only after approval
```

Start by stating the step number, its feature slice, and the backend/frontend plan sections it covers (root `CLAUDE.md` table).
Create a task list with the phases so the user can follow progress.

## Minimal, add as needed
- Build **only** what this step's plan sections list. Don't scaffold folders, libraries, modules or config for later steps.
- A convention applies from the step that introduces it (root `CLAUDE.md` → "Conventions by step"). When this step is the
  first to need one (e.g., the error filter in Step 2), add it now, following the relevant skill.

## No mock data — anywhere
- No MSW, mock servers, fixture files, hardcoded sample arrays, fake API responses, `jest.mock`/`vi.mock` of HTTP or clients,
  or demo-data seed scripts. This applies to the running app **and** to tests.
- All data the user sees comes from the real backend, which uses real GitHub data and real Gemini responses.
- Testing policy: root `CLAUDE.md` → "Testing policy".

## 1. Plan (short)
- List the endpoints this step adds (method, path, request, response, status codes), designed with the `api-design` skill.
- From Step 2: write/extend the TypeScript contract types in `frontend/src/types/api.ts`. The backend DTOs must match them
  field for field. Only stop to ask if the plan is unclear or contradictory.

## 2. Backend
- Build the endpoints with the `backend-feature` and `api-design` skills (plus `prisma-change`, `access-control-check`,
  `github-integration`, `rag-change` where relevant).
- Tests per the testing policy. Run `npm run lint`, `npm run build`, `npm run test` and (from Step 2) `npm run test:e2e`.

## 3. Frontend
- Build the pages with the `frontend-feature` skill, against the real API. Loading, empty and error states must render;
  with the backend stopped, a page shows its error state (message + Retry), never a blank page or a crash.
- Run `npm run lint`, `npm run typecheck`, `npm run test` and `npm run build` in `frontend/`.

## 4. Check
- Run both apps and call every new endpoint. From Step 2, compare Swagger (`/docs-json`) with `types/api.ts` and fix every
  mismatch (`api-contract-sync` skill).
- Run the `architecture-review` skill on the step and fix the blockers. Update the docs the step changed (CLAUDE.md files,
  plans, `.env.example`, README).

## ⛔ STOP — the user checks the step
Run the `iteration-done` skill, then send this report and **end your turn**:

```
## Step N — <slice> — ready for your check

### What was built
- Backend: endpoints (method + path), schema/migrations, notable setup
- Frontend: pages/components, notable setup

### Checks
| Backend lint / build / tests | ✅ |
| Frontend lint / typecheck / tests / build | ✅ |
| Architecture review | ✅ no blockers |

### Setup before checking
- Env vars / migrations / services needed

### Please check
1. Do X → expect Y
2. ... (one numbered item per "Done when" item that needs a human; from Step 2 use account A and account B)

### Known limitations / decisions
- ...

Reply "approved" to continue to Step N+1, or tell me what to change.
```

**Rules while stopped**
- Don't start, prepare or scaffold the next step. Wait for the user.
- If the user reports issues, fix only those, re-run the checks, and stop again with an updated report.
- Only an explicit approval ("approved", "looks good, continue") unlocks the next step.
