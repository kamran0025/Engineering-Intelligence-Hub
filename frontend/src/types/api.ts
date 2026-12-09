/**
 * The API contract: request/response types matching the backend's Swagger DTOs (http://localhost:3000/docs).
 * Keep them in sync field for field (api-contract-sync skill). Paths are relative to /api/v1.
 */

/** Every error response: `{ statusCode, error, message, details?, requestId }`. */
export interface ErrorBody {
  statusCode: number;
  error: string;
  message: string;
  details?: unknown;
  requestId: string;
}

/**
 * `details.reason` of the 502 the API sends when GitHub rejects the user's stored token (revoked or expired on GitHub).
 * Logging in with GitHub again stores a fresh token and fixes it.
 */
export const GITHUB_REAUTH_REQUIRED = 'github_reauth_required';

/** `details` of that 502. */
export interface GithubReauthDetails {
  reason: typeof GITHUB_REAUTH_REQUIRED;
}

/** `GET /health` */
export interface HealthDto {
  status: 'ok';
}

/** `GET /me` (backend `MeResponseDto`). Never contains a token. */
export interface MeDto {
  id: string;
  username: string;
  name: string | null;
  email: string | null;
  avatarUrl: string | null;
  githubProfileUrl: string;
  githubConnected: boolean;
  githubScopes: string[];
  /** ISO 8601 */
  lastLoginAt: string | null;
  /** ISO 8601 */
  createdAt: string;
}

/** `GET /me/github-status` (backend `GithubStatusResponseDto`). */
export interface GithubStatusDto {
  connected: boolean;
  scopes: string[];
  rateLimitRemaining: number | null;
}

/**
 * `?error=` on `/login`. The backend sends the first four (backend `LoginErrorCode`);
 * `callback_failed` is set by the frontend when `/me` fails right after the callback.
 */
export type LoginErrorCode =
  'access_denied' | 'state_mismatch' | 'github_error' | 'server_error' | 'callback_failed';

/** Offset-paginated list envelope (backend `Paginated<T>`). */
export interface Paginated<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
}

/** `?page=1&pageSize=20` (pageSize max 100). */
export interface PageParams {
  page?: number;
  pageSize?: number;
}

/** `?type=` of `GET /repos` (backend enum `RepoType`). */
export type RepoType = 'all' | 'owner' | 'collaborator';

/** `GET /repos` query (backend `ListReposQueryDto`). */
export interface ListReposParams extends PageParams {
  /** Case-insensitive match on owner/name and description, up to 100 characters. */
  q?: string;
  type?: RepoType;
}

/**
 * How the user is on the repo (backend enum `RepoAccess`): `owner` (under their account) or
 * `collaborator` (someone else's repo, a user's or an organization's, they were added to).
 */
export type RepoAccess = 'owner' | 'collaborator';

/** The user's role on GitHub (backend enum `RepoPermission`), highest first. */
export type RepoPermission = 'admin' | 'maintain' | 'write' | 'triage' | 'read';

/** `GET /repos` items (backend `RepoSummaryDto`): owned and collaborator repos, read live from GitHub. */
export interface RepoSummaryDto {
  /** GitHub's repository id. */
  githubId: number;
  owner: string;
  name: string;
  fullName: string;
  description: string | null;
  private: boolean;
  htmlUrl: string;
  defaultBranch: string;
  language: string | null;
  stargazersCount: number;
  forksCount: number;
  /** Open issues and pull requests (GitHub counts both). */
  openIssuesCount: number;
  myAccess: RepoAccess;
  permission: RepoPermission;
  /** ISO 8601 */
  pushedAt: string | null;
  /** ISO 8601 */
  updatedAt: string;
}
