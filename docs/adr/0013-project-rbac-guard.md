# 0013. Project-level access control with a guard

- Status: Superseded by 0014 (rejected at the Step 3 check before it was committed)
- Date: 2026-12-08

## Context
Every project-scoped route (projects, members, and later repositories, insights, sync and chat) must check that the caller
belongs to the project and has the right role. One forgotten check leaks another team's data. Some actions are owner-only,
and a project must never end up without an owner.

## Decision
- Two roles in `ProjectMember.role`: `OWNER ⊇ MEMBER`.
- `ProjectRoleGuard` (exported by `ProjectsModule`) guards every route with `:projectId`, after the global `JwtAuthGuard`.
  It looks up the caller's membership: none → **404** "Project not found" (a project's existence never leaks), role too
  low → **403**. It attaches `request.projectMembership` (read with `@CurrentMembership()`).
- The required role is set with **`@RequireProjectRole(ProjectRole.OWNER)`**; without it any member passes. (The decorator
  is not called `@ProjectRole()` because that clashes with the Prisma enum of the same name.)
- Guards run before pipes, so the guard also rejects a malformed `projectId` with **400**, the same as `ParseUUIDPipe`.
- `GET /projects` joins through `ProjectMember` for the caller; services always filter by `projectId`.
- **The last owner can't be removed or demoted (409).** Role changes and removals lock the project row
  (`SELECT … FOR UPDATE`) in a transaction, so two owners demoting each other at once can't leave zero owners.
- Members are added by GitHub username (case-insensitive) and must have logged in once; pending invites are Phase 2.

## Alternatives considered
- Checking membership inside each service method: easy to forget on a new route; the guard makes it declarative.
- 403 for non-members: tells an outsider that the project exists.
- A database constraint for "at least one owner": not expressible as a simple constraint; a trigger would hide the rule.
- Serializable transactions instead of the row lock: needs retry handling for serialization failures.

## Consequences
- Positive: one place enforces project access; new project-scoped modules import the guard.
- Negative / trade-offs: an extra membership query per request; a user can't see or accept an invite before logging in.
- Follow-ups: every new project route needs the owner / member / non-member / no-session e2e matrix (Steps 4–6).
