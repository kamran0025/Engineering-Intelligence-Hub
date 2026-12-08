/** The issuer GitHub sends as `iss` (RFC 9207 authorization server issuer identification). */
export const GITHUB_OAUTH_ISSUER = 'https://github.com/login/oauth';

/** The callback query fields the login uses. */
export interface GithubCallbackQuery {
  code?: string;
  state?: string;
  error?: string;
  iss?: string;
}

const MAX_LENGTH: Record<keyof GithubCallbackQuery, number> = { code: 200, state: 200, error: 100, iss: 200 };

/**
 * Reads the query GitHub appends to the callback URL. Pure, so it is unit-tested.
 * This request comes from GitHub, not from our frontend, so unknown parameters (GitHub adds new ones, e.g. `iss`)
 * are ignored instead of rejected. Known ones must be single strings within their length limit, otherwise they are
 * treated as missing (which fails the state check or the login).
 */
export function parseGithubCallbackQuery(raw: Record<string, unknown>): GithubCallbackQuery {
  const query: GithubCallbackQuery = {};
  for (const key of Object.keys(MAX_LENGTH) as (keyof GithubCallbackQuery)[]) {
    const value = raw[key];
    if (typeof value === 'string' && value.length > 0 && value.length <= MAX_LENGTH[key]) query[key] = value;
  }
  return query;
}
