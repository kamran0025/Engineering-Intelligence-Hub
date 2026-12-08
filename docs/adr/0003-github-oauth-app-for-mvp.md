# 0003. GitHub OAuth App (with the `repo` scope) for the MVP

- Status: Accepted
- Date: 2026-12-08

## Context
GitHub login is the only way into the hub (Phase 1), and from Step 4 the hub reads repositories, including private ones,
for the people who connect them. GitHub offers two integration types: an OAuth App (user tokens with classic scopes)
or a GitHub App (fine-grained permissions, installed per repository, webhooks).

## Decision
Use a GitHub **OAuth App**. The login asks for `read:user user:email repo` (`GITHUB_SCOPES`). The user's GitHub token
is stored only encrypted (AES-256-GCM, `TOKEN_ENCRYPTION_KEY`) in `User.githubTokenEnc`, is never logged and never
returned by the API. All GitHub calls go through `backend/src/github/` (`GithubAuthClient` for login and profile in
Step 2; the repository client arrives in Step 4).

## Alternatives considered
- GitHub App: least-privilege and per-repo installs, but needs app installation flows, installation tokens and webhook
  handling. Too much for the MVP.
- Personal access tokens pasted by users: bad UX and easy to leak.

## Consequences
- Positive: one simple redirect flow; the same token reads the user's repositories in Step 4.
- Negative / trade-offs: the `repo` scope grants broad read/write access to all of the user's repositories, so the
  stored token is sensitive (hence encryption and no exposure).
- Follow-ups (Phase 2): migrate to a GitHub App (fine-grained read-only, webhooks for automatic re-sync).
