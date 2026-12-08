# 0005. Cookie-based session auth

- Status: Accepted
- Date: 2026-12-08

## Context
After the GitHub login the hub needs its own session. Tokens readable by JavaScript (localStorage, URLs, response
bodies) can be stolen by any XSS. The frontend (localhost:5173) and API (localhost:3000) are the same *site*, so
`SameSite=Lax` cookies work between them.

## Decision
- The session is two **httpOnly, `SameSite=Lax`** cookies set only by `AuthCookieService` (identical options for set and
  clear): `access_token` (JWT `{ sub, username }`, HS256, path `/api`, `JWT_ACCESS_TTL`) and `refresh_token`
  (64 random bytes, stored as a SHA-256 hash, path `/api/v1/auth`, `JWT_REFRESH_TTL`). `secure` follows `COOKIE_SECURE`.
- Tokens never appear in a response body, a URL or frontend code. The API reads the access token from the cookie only
  (no `Authorization` header).
- Refresh tokens rotate on every `POST /auth/refresh`. Presenting a revoked one revokes all of that user's sessions.
- **CSRF:** a global `CsrfGuard` requires `X-Requested-With: XMLHttpRequest` on POST/PUT/PATCH/DELETE and, when an
  `Origin` header is sent, that it equals `FRONTEND_URL`. GET never changes state. The OAuth routes (GETs) are protected
  by a random `state` in a short-lived httpOnly cookie, compared in constant time.
- **Default-deny authentication:** `JwtAuthGuard` is a global guard (after `CsrfGuard`). Routes opt out with `@Public()`:
  `/health`, `/auth/github`, `/auth/github/callback`, `/auth/refresh` and `/auth/logout`.
- **Logout is public** (still CSRF-protected): it revokes the refresh token from its cookie, if any, and always clears both
  cookies, so logging out works even after the access token expired.
- **OAuth callback errors redirect** to `FRONTEND_URL/login?error=<code>` (`access_denied`, `state_mismatch`,
  `github_error`, `server_error`) instead of answering with a JSON 400, so the user sees a friendly message.
  The callback query comes from GitHub, not our frontend, so it is **not** validated with a strict DTO: unknown
  parameters are ignored (GitHub added `iss`, which broke a strict whitelist) and known ones are length-capped.
  When GitHub sends `iss` (RFC 9207), it must be `https://github.com/login/oauth`.

## Alternatives considered
- Bearer tokens in localStorage: simple for non-browser clients, but exposed to XSS.
- Per-controller `@UseGuards(JwtAuthGuard)`: forgetting it on a new route silently makes the route public.
- CSRF tokens (double submit): more moving parts; the custom header + Origin check is enough because CORS only allows
  `FRONTEND_URL` to send that header.

## Consequences
- Positive: no token is reachable from JavaScript; new routes are protected by default.
- Negative / trade-offs: non-browser clients (scripts, Postman) must copy cookies from the browser. A future CLI or mobile
  client would need a separate token type. Production needs the frontend and API on the same site (or one domain).
- Follow-ups: rate-limit `/auth/*` with `@nestjs/throttler` (Step 4/7).
