import { Injectable, Logger } from '@nestjs/common';
import { AppConfigService } from '../config/app-config.service.js';
import { classifyGithubResponse, GithubError } from './github-errors.js';

const GITHUB_WEB = 'https://github.com';
const GITHUB_API = 'https://api.github.com';
const TIMEOUT_MS = 10_000;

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
 * Repository data arrives in Step 4 through `GithubClientFactory` (github-integration skill). Never logs tokens.
 */
@Injectable()
export class GithubAuthClient {
  private readonly logger = new Logger(GithubAuthClient.name);

  constructor(private readonly config: AppConfigService) {}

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
    const res = await this.send(`${GITHUB_WEB}/login/oauth/access_token`, {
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
    const res = await this.api('/user', token);
    const user = (await res.json()) as GithubUserPayload;
    const remaining = res.headers.get('x-ratelimit-remaining');
    return {
      profile: {
        githubId: user.id,
        username: user.login,
        name: user.name,
        email: user.email,
        avatarUrl: user.avatar_url,
      },
      scopes: parseScopes(res.headers.get('x-oauth-scopes')),
      rateLimitRemaining: remaining === null ? null : Number(remaining),
    };
  }

  /** The primary verified email (needs `user:email`), or null when there isn't one. */
  async getPrimaryEmail(token: string): Promise<string | null> {
    const res = await this.api('/user/emails', token);
    const emails = (await res.json()) as GithubEmailPayload[];
    return emails.find((e) => e.primary && e.verified)?.email ?? null;
  }

  private async api(path: string, token: string): Promise<Response> {
    const res = await this.send(`${GITHUB_API}${path}`, {
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token}`,
        'X-GitHub-Api-Version': '2022-11-28',
      },
    });
    const remaining = Number(res.headers.get('x-ratelimit-remaining'));
    if (Number.isFinite(remaining) && remaining < 100)
      this.logger.warn(`GitHub rate limit low: ${remaining} left`);
    return res;
  }

  /** One fetch with a timeout, retried once on a 5xx or network error. Non-2xx answers become a GithubError. */
  private async send(url: string, init: RequestInit, attempt = 1): Promise<Response> {
    let res: Response;
    try {
      res = await fetch(url, {
        ...init,
        headers: { 'User-Agent': 'engineering-intelligence-hub', ...init.headers },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      if (attempt === 1) return this.send(url, init, 2);
      throw classifyGithubResponse(0, new Headers());
    }
    if (res.ok) return res;
    if (res.status >= 500 && attempt === 1) return this.send(url, init, 2);
    throw classifyGithubResponse(res.status, res.headers);
  }
}
