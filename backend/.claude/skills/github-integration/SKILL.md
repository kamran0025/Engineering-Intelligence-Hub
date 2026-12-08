---
name: github-integration
description: Use when writing or changing backend code that calls the GitHub REST API (repositories, commits, pull requests, reviews, issues, contributors, collaborators, events, git trees, file contents) or the GitHub OAuth flow.
---

# GitHub integration

## Single entry point
- All GitHub calls go through `src/github/`:
  - `GithubClientFactory.forUser(userId)` → decrypts the stored token → returns an Octokit instance.
  - `GithubRepoService` methods (`getRepo`, `listCommits`, `listPullsWithReviewers`, `listContributors`,
    `listCollaborators`, `listEvents`, `getTree`, `getFileContent`, ...).
- No other module creates Octokit instances or calls `api.github.com`.

## Which token
- Repo data uses the token of the user stored in `Repository.connectedById`, not the requesting member's token
  (members may not have GitHub access to the repo). This is an MVP decision: keep it in one place.
- Login/profile calls use the logged-in user's own token.

## Responses
- Map every GitHub payload into a small internal type or response DTO (`CommitDto`, `PullRequestDto`, ...).
  Never return raw GitHub JSON to controllers or the frontend.
- Pagination: use GitHub's `per_page` (max 100) and expose cursor pagination (`nextCursor`) to the frontend.

## Caching
- Cache read responses in Redis: key `gh:{repoId}:{endpoint}:{hash(params)}`, TTL `GITHUB_CACHE_TTL_SECONDS` (default 300).
- Invalidate a repo's cache keys after a sync completes or the repo is disconnected.

## Errors & rate limits
Map errors once in the wrapper:
| GitHub | Our API |
|---|---|
| 401 (bad/revoked token) | 502 with message "GitHub authorization expired — reconnect GitHub"; mark the user's token invalid |
| 403 with `x-ratelimit-remaining: 0` | 429 with `Retry-After` from `x-ratelimit-reset` |
| 403 on collaborators | `{ available: false, reason: 'requires_push_access' }` (not an error) |
| 404 | 404 "Repository not found or no access" |
| 5xx / network | 502 "GitHub is unavailable", retried once |

- Log `x-ratelimit-remaining` at debug level, and warn below 100.
- In workers, respect rate limits: back off and re-queue the job instead of failing.

## Content fetching (ingestion)
- Use the git tree API with `recursive=1` once per sync. Don't walk directories with many content calls.
- Skip binary files, files over the size limit, and excluded paths (`node_modules`, `dist`, `vendor`, lockfiles).
- Always fetch at the specific commit SHA, and store the SHA so source links are stable.

## Tests
- No recorded fixtures or mocked Octokit. Unit-test the pure error-mapping function with small inline error objects.
- Real GitHub behaviour (mappers, pagination, caching) is covered by `npm run test:live` against a real repo using
  `GITHUB_TEST_TOKEN`, and by the user at the STOP.
- Test the error mapping table above.
