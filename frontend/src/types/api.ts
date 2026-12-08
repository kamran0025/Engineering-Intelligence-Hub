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
