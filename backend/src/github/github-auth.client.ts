import { Injectable, Logger } from '@nestjs/common';
import { AppConfigService } from '../config/app-config.service.js';
import { GithubError } from './github-errors.js';
import { GITHUB_WEB, GithubHttp } from './github-http.js';

/** The GitHub profile fields the app keeps. */
export interface GithubProfile {
  githubId: number;
  username: string;
  name: string | null;
  email: string | null;
  avatarUrl: string | null;
}

export interface GithubTokenCheck {
  profile: GithubProfile;
  /** Scopes GitHub reports for the token (`x-oauth-scopes`). */
  scopes: string[];
  rateLimitRemaining: number | null;
}

interface GithubUserPayload {
  id: number;
  login: string;
  name: string | null;
  email: string | null;
  avatar_url: string | null;
}

interface GithubEmailPayload {
  email: string;
  primary: boolean;
  verified: boolean;
}

interface TokenExchangePayload {
  access_token?: string;
  scope?: string;
  error?: string;
  error_description?: string;
}

export function parseScopes(header: string | null | undefined): string[] {
  return (header ?? '')
    .split(/[\s,]+/)
    .map((scope) => scope.trim())
    .filter(Boolean);
}

/**
 * The GitHub OAuth flow and the logged-in user's own profile calls (Step 2).
 * Repository data goes through `GithubClientFactory` (github-integration skill). Never logs tokens.
 */
@Injectable()
export class GithubAuthClient {
  private readonly logger = new Logger(GithubAuthClient.name);

  constructor(
    private readonly config: AppConfigService,
    private readonly http: GithubHttp,
  ) {}

  /** Where the browser goes to approve the app. */
  authorizeUrl(state: string): string {
    const params = new URLSearchParams({
      client_id: this.config.get('GITHUB_CLIENT_ID'),
      redirect_uri: this.config.get('GITHUB_CALLBACK_URL'),
      scope: this.config.get('GITHUB_SCOPES'),
      state,
      allow_signup: 'false',
    });
    return `${GITHUB_WEB}/login/oauth/authorize?${params.toString()}`;
  }

  /** Exchanges the callback `code` for a user access token. */
  async exchangeCode(code: string): Promise<{ accessToken: string; scopes: string[] }> {
    const res = await this.http.send(`${GITHUB_WEB}/login/oauth/access_token`, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_id: this.config.get('GITHUB_CLIENT_ID'),
        client_secret: this.config.get('GITHUB_CLIENT_SECRET'),
        code,
        redirect_uri: this.config.get('GITHUB_CALLBACK_URL'),
      }),
    });
    const payload = (await res.json()) as TokenExchangePayload;
    if (!payload.access_token) {
      // GitHub answers 200 with `error` for a bad or expired code. Its description is safe to log (no secrets).
      this.logger.warn(
        `GitHub token exchange failed: ${payload.error ?? 'no token'} ${payload.error_description ?? ''}`,
      );
      throw new GithubError('unauthorized', 'GitHub did not issue a token');
    }
    return { accessToken: payload.access_token, scopes: parseScopes(payload.scope) };
  }

  /** `GET /user` with the token: the profile, granted scopes and remaining rate limit. */
  async checkToken(token: string): Promise<GithubTokenCheck> {
    const { data: user, headers } = await this.http.get<GithubUserPayload>('/user', token);
    const remaining = headers.get('x-ratelimit-remaining');
    return {
      profile: {
        githubId: user.id,
        username: user.login,
        name: user.name,
        email: user.email,
        avatarUrl: user.avatar_url,
      },
      scopes: parseScopes(headers.get('x-oauth-scopes')),
      rateLimitRemaining: remaining === null ? null : Number(remaining),
    };
  }

  /** The primary verified email (needs `user:email`), or null when there isn't one. */
  async getPrimaryEmail(token: string): Promise<string | null> {
    const { data: emails } = await this.http.get<GithubEmailPayload[]>('/user/emails', token);
    return emails.find((e) => e.primary && e.verified)?.email ?? null;
  }
}
