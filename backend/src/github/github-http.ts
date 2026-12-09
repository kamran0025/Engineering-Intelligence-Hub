import { Injectable, Logger } from '@nestjs/common';
import { classifyGithubResponse } from './github-errors.js';

export const GITHUB_WEB = 'https://github.com';
export const GITHUB_API = 'https://api.github.com';
const TIMEOUT_MS = 10_000;
const LOW_RATE_LIMIT = 100;

export type GithubQuery = Record<string, string | number>;

/**
 * The single HTTP path to GitHub (github-integration skill): timeout, one retry on a 5xx or network error,
 * rate-limit logging, and every non-2xx answer turned into a `GithubError`. Never logs tokens.
 */
@Injectable()
export class GithubHttp {
  private readonly logger = new Logger(GithubHttp.name);

  /** `GET api.github.com{path}` with a user's token. */
  async get<T>(path: string, token: string, query: GithubQuery = {}): Promise<{ data: T; headers: Headers }> {
    const params = new URLSearchParams(Object.entries(query).map(([key, value]) => [key, String(value)]));
    const url = `${GITHUB_API}${path}${params.size ? `?${params.toString()}` : ''}`;
    const res = await this.send(url, {
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token}`,
        'X-GitHub-Api-Version': '2022-11-28',
      },
    });
    const remaining = Number(res.headers.get('x-ratelimit-remaining'));
    if (Number.isFinite(remaining) && remaining < LOW_RATE_LIMIT)
      this.logger.warn(`GitHub rate limit low: ${remaining} left`);
    return { data: (await res.json()) as T, headers: res.headers };
  }

  /** One fetch with a timeout, retried once on a 5xx or network error. Non-2xx answers become a GithubError. */
  async send(url: string, init: RequestInit, attempt = 1): Promise<Response> {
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
