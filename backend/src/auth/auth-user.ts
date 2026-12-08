/** The authenticated user on a request (from the access token). */
export interface AuthUser {
  id: string;
  username: string;
}

/** The access JWT payload. */
export interface AccessTokenPayload {
  sub: string;
  username: string;
}

/** A freshly issued session: both values go only into httpOnly cookies, never into a body or URL. */
export interface SessionTokens {
  accessToken: string;
  refreshToken: string;
}
