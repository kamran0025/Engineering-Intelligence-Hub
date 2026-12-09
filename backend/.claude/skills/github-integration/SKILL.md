---
name: github-integration
description: Use when writing or changing backend code that calls the GitHub REST API (repositories, commits, pull requests, reviews, issues, contributors, collaborators, events, git trees, file contents) or the GitHub OAuth flow.
---

# GitHub integration

## Single entry point
- All GitHub calls go through the small `fetch`-based wrapper in `src/github/` (no Octokit):
  - `GithubHttp`: the one shared HTTP client for `api.github.com`. Timeout, one retry on 5xx/network errors,
    rate-limit logging, and error classification via `classifyGithubResponse` (→ `GithubError` with a `kind`).
  - `GithubClientFactory.forUser(userId)` → decrypts the user's stored token → returns a repo client bound to it
    (`listMyRepos`, `getRepo`, `listCommits`, `listPullsWithReviewers`, `listIssues`, `listContributors`,
    `listCollaborators`, `listLanguages`, `listEvents`, `getTree`, `getFileContent`, ... added in the step that needs them).
  - `GithubAuthClient`: the OAuth code exchange and profile calls used by login.
- No other module calls `fetch` on `api.github.com` or builds GitHub URLs.
- `githubErrorToHttp` turns a `GithubError` into our HTTP exception (table below). Controllers never inspect GitHub statuses.

## Which token
- **Always the requesting user's own token** (ADR 0014). GitHub decides what that user can see; the hub never uses another
  user's token or a shared token to read a repo.
- The sync job (Step 5) uses the token of the user who started it (`userId` in the job data).
- Login/profile calls use the logged-in user's own token.

## Responses
- Map every GitHub payload into a small internal type or response DTO (`RepoSummaryDto`, `CommitDto`, `PullRequestDto`, ...).
  Never return raw GitHub JSON to controllers or the frontend.
- Pagination: use GitHub's `per_page` (max 100). `GET /repos` fetches all pages (capped at 10 pages = 1000 repos) and
  paginates in memory; list proxies (Step 4) expose `{ items, nextCursor }` to the frontend.

## Caching (from Step 5, when Redis arrives)
- No caching before Step 5.
- Cache read responses in Redis **per user**: key `gh:{userId}:{owner}/{name}:{endpoint}:{hash(params)}`, TTL
  `GITHUB_CACHE_TTL_SECONDS` (default 300). Never share a cached GitHub response between users: what one user can see,
  another may not.
- The `RepoAccessGuard` access check is cached the same way (~5 min per user + repo).
- Invalidate a repo's cache keys after a sync completes.

## Errors & rate limits
Map errors once in the wrapper:
| GitHub | Our API |
|---|---|
| 401 (bad/revoked token) | 502 "GitHub authorization expired — reconnect GitHub" (logging in again fixes it) |
| 403/429 with `x-ratelimit-remaining: 0` | 429 with `Retry-After` from `x-ratelimit-reset` |
| 403 on collaborators | `{ available: false, reason: 'requires_push_access' }` (not an error) |
| 404 (or 403 on a repo the user can't see) | 404 "Repository not found or no access" |
| 5xx / network / timeout | 502 "GitHub is unavailable", retried once |

- Log `x-ratelimit-remaining` at debug level, and warn below 100.
- In workers, respect rate limits: back off and re-queue the job instead of failing.

## Content fetching (ingestion)
- Use the git tree API with `recursive=1` once per sync. Don't walk directories with many content calls.
- Skip binary files, files over the size limit, and excluded paths (`node_modules`, `dist`, `vendor`, lockfiles).
- Always fetch at the specific commit SHA, and store the SHA so source links are stable.

## Tests
- No recorded fixtures or mocked HTTP. Unit-test the pure functions with small inline inputs: `classifyGithubResponse`,
  `githubErrorToHttp`, payload mappers, filters.
- Real GitHub behaviour (pagination, access, caching) is covered by `npm run test:live` (from Step 4) against a real repo
  using `GITHUB_TEST_TOKEN`, and by the user at the STOP.
- Test the error mapping table above.
