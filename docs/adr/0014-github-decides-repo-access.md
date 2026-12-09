# 0014. GitHub decides repository access (no projects or members)

- Status: Accepted
- Date: 2026-12-08
- Supersedes: 0013

## Context
Step 3 first built hub "projects" with their own members and roles (ADR 0013). The user reviewed it and rejected the idea:
the hub exists to get details about repositories, and the people who matter are the ones GitHub already knows about
(owner, collaborators, reviewers). A second membership list inside the hub duplicated GitHub's access model, and users found it confusing.

## Decision
- **No projects, members or hub roles.** The `Project` / `ProjectMember` tables, `ProjectRoleGuard` and the members UI
  are removed.
- **A logged-in user works with their own GitHub repositories:** the ones they **own** or were added to as a
  **collaborator** (`GET /user/repos?affiliation=owner,collaborator`). Repos visible only through organization
  membership are not listed. GitHub doesn't say per repo why it was listed, so the hub labels each one by its owner:
  `owner` (under the user's account), otherwise `collaborator`.
- **GitHub decides access.** Every repository call is made with the **requesting user's own token** (stored encrypted).
  If GitHub doesn't let the user see a repo, the hub answers **404** "Repository not found or no access", the same answer
  for "doesn't exist" and "no access".
- Repositories are addressed by `/repos/:owner/:name`, like on GitHub.
- **Step 4** (live GitHub data, nothing stored) needs no guard: GitHub's answer to each call is the access check.
- **From Step 5** the hub stores data per repository: a `Repository` row keyed by GitHub's repo id, plus its
  `DocumentChunk`s, which are shared by everyone who can see the repo. A `RepoAccessGuard` checks access on every repo route
  that reads stored data. It calls `GET /repos/{owner}/{name}` with the caller's token (cached briefly in Redis) and attaches
  `request.repoAccess` (`githubId`, `owner`, `name`, `permission`).
  Starting a sync needs `write` permission or higher (owner or a collaborator with push access).
- **Vector search filters by `repositoryId` inside the SQL.** Conversations belong to `(repositoryId, userId)` and are only
  visible to their user.

## Alternatives considered
- Hub projects with members and roles (ADR 0013): more control, but it duplicates GitHub's access and confused the users.
- Hub projects as private folders of repos: no sharing problem, but it adds a concept without adding value for the POC.

## Consequences
- Positive: no access rules of our own to keep in sync. Users see exactly what GitHub lets them see, and an access change
  on GitHub (a collaborator removed) applies on the next request (or after the short cache from Step 5).
- Negative / trade-offs: every page costs GitHub API calls on the user's own rate limit. Users with very many repos
  hit the listing cap (it reads at most 1000).
  Grouping several repos into one "project" (and asking the assistant across them) is gone; it could come back in Phase 2.
- Follow-ups: Step 4 adds `@nestjs/throttler` and the repository insight endpoints. Step 5 adds `RepoAccessGuard` with a
  Redis access cache.
