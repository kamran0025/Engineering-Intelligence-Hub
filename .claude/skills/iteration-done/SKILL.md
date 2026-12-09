---
name: iteration-done
description: Use before the STOP of a build step (see the feature-slice skill), when finishing a build step or iteration, or when invoked as /iteration-done. Verifies the definition of done, prepares the commit, and stops for the user's check.
---

# Iteration done

## 1. Identify the step
State which build-order step (root `CLAUDE.md`) and which backend/frontend iterations it covers.

## 2. Automated checks (run them, don't assume)
Backend (`backend/`):
```bash
npm run lint && npm run build && npm run test
npm run test:e2e   # from Step 2
```
Frontend (`frontend/`):
```bash
npm run lint && npm run typecheck && npm run test && npm run build
```
If a check fails, fix it or report it. Never mark the step done with failing checks.

## 3. "Done when" checklist
Copy the iteration's "Done when" items from the plan files. For each one, say **how it was verified**
(test name, command output or manual step for the user to try). Mark items that need the user's manual check
(e.g., a real GitHub login) as "👤 verify manually" with exact steps.

## 4. Review
Run the `architecture-review` skill on the full step's changes and fix the blockers.

## 5. Docs
- From Step 2: Swagger complete for new endpoints; Postman collection updated.
- README updated if setup, scripts or env vars changed (and `.env.example` matches the config schema).
- ADRs written for any decisions made during the step.
- Tick the completed iteration in the plan file (add `✅` next to its heading).

## 6. Commit
Propose (don't run unless asked) a Conventional Commit:
```
feat(repos): list the user's own GitHub repositories

- GithubHttp wrapper + GithubClientFactory (user's own token)
- GET /repos with search, owner/collaborator filter and pagination
- Repositories dashboard page with search, filter and pagination

Refs: Step 3 (backend Iteration 2, frontend F2)
```
Types: `feat`, `fix`, `refactor`, `test`, `docs`, `chore`. Scope = module or feature.

## 7. Stop for verification
Send the STOP report in the format from the `feature-slice` skill: what was built, the checks table, setup steps,
the numbered check steps (from Step 2 as account A and account B) with expected results, and known limitations. End with:
"Reply "approved" to continue to Step N+1, or tell me what to change."

Then **end your turn**. Don't start, prepare or scaffold the next step until the user explicitly approves.
If they report issues: fix only those, re-run the checks, and stop again.
