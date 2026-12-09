---
name: access-control-check
description: Use when adding or changing any backend route, service method or SQL query that touches repo-scoped data (GitHub repositories read with a user's token, stored Repository rows, document chunks, conversations, messages).
---

# Access control check

GitHub decides who can see a repository (ADR 0014). The hub has no projects, members or roles of its own, so the only ways
to leak data are: calling GitHub with the wrong token, reading stored repo data without asking GitHub first, or letting
one user see another user's conversations. A single missed check leaks a private repo. Verify every item.

## Who can do what
| Action | Can see the repo on GitHub | `write`+ on GitHub | Can't see it on GitHub |
|---|---|---|---|
| List own repos (`GET /repos`) | only the user's own (owned, collaborator) | — | never listed |
| View repo insights (Step 4, live) | ✅ | ✅ | 404 |
| View sync status, summary, tech stack, structure (Step 5) | ✅ | ✅ | 404 |
| Start a sync (Step 5) | 403 | ✅ | 404 |
| Ask the assistant; manage **own** conversations (Step 6) | ✅ | ✅ | 404 |
| See another user's conversations | 404 | 404 | 404 |

## Checks
1. **Token:** every GitHub call goes through `GithubClientFactory.forUser(request.user.id)`: the **requesting user's own**
   token, never another user's or a shared one. The only exception is the sync job, which uses the token of the user who
   started it (`userId` in the job data).
2. **404 for no access:** a GitHub 404 (or 403 that isn't a rate limit) on a repo call → our **404** "Repository not found
   or no access". Same answer for "doesn't exist" and "no access".
3. **Step 4 (live data, nothing stored):** no guard needed. GitHub's answer to each call is the check, as long as item 1 holds.
4. **From Step 5, stored data:** every route under `/repos/:owner/:name` that reads `Repository`, `DocumentChunk`,
   `Conversation` or `Message` rows has `@UseGuards(RepoAccessGuard)` (`JwtAuthGuard` is global and runs first).
   The guard calls GitHub `GET /repos/{owner}/{name}` with the caller's token (cached in Redis ~5 min per user + repo) and
   attaches `request.repoAccess = { githubId, owner, name, permission }`.
   Routes that change repo data (start a sync) add `@RequireRepoPermission('write')` → 403 below `write`.
5. **Look up by `githubId`:** services find the `Repository` row by `request.repoAccess.githubId`, never by the URL's
   `:owner/:name` alone, and every query on chunks/conversations includes `repositoryId` in `where`.
6. **Conversations:** every query on conversations and messages also includes `userId`. Someone else's conversation → 404.
7. **Raw SQL (vector search):** `WHERE "repositoryId" = ${repositoryId}` is **inside** the query, using tagged-template
   parameters. Never filter results in JS afterwards, and never build SQL with string concatenation.
8. **Workers:** jobs carry `repositoryId` and the starting `userId`. Processors only write rows for that repository.
9. **Responses:** no data from other repositories or other users' conversations, including inside AI answers or sources.
   Never return a token.

## Required tests
For each new or changed route (no mocks: root `CLAUDE.md` → "Testing policy"):
- e2e (`backend/test/`, test database): no session → 401; invalid params → 400; state-changing route without the CSRF
  header → 403; another user's conversation → 404 (the tests create their own users and rows through the real services).
- **Live tests** (`npm run test:live`, `GITHUB_TEST_TOKEN`): a repo the token can't see → 404; the `permission` the guard
  reads for an owned repo; for retrieval/chat, content synced from two repositories with real Gemini embeddings, asserting
  that answers about repo X never cite repo Y's chunks.
- The user also checks access at the STOP with GitHub accounts A and B.

Report the results in your final message.
