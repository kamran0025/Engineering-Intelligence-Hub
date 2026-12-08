import { Injectable, Logger } from '@nestjs/common';
import { timingSafeEqual } from 'node:crypto';
import { randomToken } from '../common/crypto.js';
import { AppConfigService } from '../config/app-config.service.js';
import { GithubAuthClient } from '../github/github-auth.client.js';
import { GithubError } from '../github/github-errors.js';
import { UsersService } from '../users/users.service.js';
import type { SessionTokens } from './auth-user.js';
import { GITHUB_OAUTH_ISSUER, type GithubCallbackQuery } from './github-callback-query.js';
import { TokenService } from './token.service.js';

/** Sent to the frontend as `/login?error=<code>`. Keep in sync with `LoginErrorCode` in frontend/src/types/api.ts. */
export type LoginErrorCode = 'access_denied' | 'state_mismatch' | 'github_error' | 'server_error';

export type LoginResult = { ok: true; session: SessionTokens } | { ok: false; error: LoginErrorCode };

/** True when the state GitHub sent back equals the one in our cookie (constant-time compare). */
export function statesMatch(fromGithub: string | undefined, fromCookie: string | undefined): boolean {
  if (!fromGithub || !fromCookie) return false;
  const a = Buffer.from(fromGithub);
  const b = Buffer.from(fromCookie);
  return a.length === b.length && timingSafeEqual(a, b);
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly github: GithubAuthClient,
    private readonly users: UsersService,
    private readonly tokens: TokenService,
    private readonly config: AppConfigService,
  ) {}

  /** Step 1 of the login: a fresh `state` and the GitHub URL to send the browser to. */
  startLogin(): { state: string; url: string } {
    const state = randomToken(32);
    return { state, url: this.github.authorizeUrl(state) };
  }

  /** Step 2: GitHub sent the browser back. Verifies `state`, exchanges the code, upserts the user, opens a session. */
  async completeLogin(query: GithubCallbackQuery, stateCookie: string | undefined): Promise<LoginResult> {
    if (query.error)
      return { ok: false, error: query.error === 'access_denied' ? 'access_denied' : 'github_error' };
    if (!statesMatch(query.state, stateCookie)) return { ok: false, error: 'state_mismatch' };
    // RFC 9207: when GitHub says who issued the code, it must be GitHub's OAuth server.
    if (query.iss !== undefined && query.iss !== GITHUB_OAUTH_ISSUER)
      return { ok: false, error: 'github_error' };
    if (!query.code) return { ok: false, error: 'github_error' };

    try {
      const { accessToken, scopes } = await this.github.exchangeCode(query.code);
      const { profile } = await this.github.checkToken(accessToken);
      const email = await this.github.getPrimaryEmail(accessToken).catch(() => profile.email);
      const user = await this.users.upsertFromGithub({ ...profile, email }, accessToken, scopes);
      this.logger.log(`User ${user.username} logged in`);
      return { ok: true, session: await this.tokens.issueSession({ id: user.id, username: user.username }) };
    } catch (error) {
      if (error instanceof GithubError) {
        this.logger.warn(`GitHub login failed: ${error.kind}`);
        return { ok: false, error: 'github_error' };
      }
      this.logger.error(`Login failed: ${error instanceof Error ? error.message : String(error)}`);
      return { ok: false, error: 'server_error' };
    }
  }

  /** Where the browser lands after the callback. */
  frontendRedirect(result: LoginResult): string {
    const base = this.config.get('FRONTEND_URL');
    return result.ok ? `${base}/auth/callback` : `${base}/login?error=${result.error}`;
  }
}
