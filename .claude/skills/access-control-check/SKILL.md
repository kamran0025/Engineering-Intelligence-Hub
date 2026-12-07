---
name: access-control-check
description: Use when adding or changing any backend route, service method or SQL query that touches project-scoped data (projects, members, repositories, document chunks, conversations, messages).
---

# Access control check

Project-level access control is a core MVP feature. A single missed check leaks another team's data. Verify every item.

## Roles
| Action | OWNER | MEMBER | Non-member |
|---|---|---|---|
| View project, repos, insights, sync status | ✅ | ✅ | 404 |
| Ask the assistant; manage **own** conversations | ✅ | ✅ | 404 |
| Update/delete project, manage members | ✅ | 403 | 404 |
| Connect/disconnect repos, trigger sync | ✅ | 403 | 404 |

## Checks
1. **Controller:** `@UseGuards(JwtAuthGuard, ProjectRoleGuard)` on every route containing `:projectId`.
   Owner-only routes add `@ProjectRole(ProjectRole.OWNER)`.
2. **Child resources:** when a route has `:repoId` or `:conversationId`, the service verifies that the child belongs to
   `:projectId` (`where: { id: repoId, projectId }`). Otherwise, 404. Don't trust the URL pairing.
3. **Services:** every Prisma query on project data includes `projectId` in `where`. Conversations and messages also include `userId`.
4. **Raw SQL (vector search):** `WHERE "projectId" = ${projectId}` is **inside** the query, using tagged-template parameters.
   Never filter results in JS afterwards, and never build SQL with string concatenation.
5. **Lists:** `GET /projects` joins through `ProjectMember` for the current user.
6. **Workers:** jobs carry `repositoryId`/`projectId`. Processors only write rows for that project.
7. **GitHub calls:** use the token of the user who connected the repo, only for that repo.
8. **Responses:** no data from other projects or other users' conversations, including inside AI answers or sources.

## Required e2e tests
For each new or changed route, in `backend/test/` (on the test database; the tests create their own users and projects):
- owner → expected success
- member → success, or 403 on owner-only routes
- authenticated non-member → **404**
- no token → 401
- For retrieval/chat: a **live test** (`npm run test:live`) syncs content into two projects with real Gemini embeddings and asserts
  project A's answer sources never include project B's chunks.
- The user also verifies the matrix at STOP 2 with GitHub accounts A and B.

Report the matrix results in your final message.
