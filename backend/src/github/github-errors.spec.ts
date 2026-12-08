import { parseScopes } from './github-auth.client.js';
import { classifyGithubResponse } from './github-errors.js';

const headers = (values: Record<string, string> = {}) => new Headers(values);

describe('classifyGithubResponse', () => {
  it('401 → unauthorized (reconnect GitHub)', () => {
    const error = classifyGithubResponse(401, headers());
    expect(error.kind).toBe('unauthorized');
    expect(error.message).toBe('GitHub authorization expired — reconnect GitHub');
  });

  it('403 with an exhausted rate limit → rate_limited with seconds until reset', () => {
    const error = classifyGithubResponse(
      403,
      headers({ 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': '1000120' }),
      1_000_000,
    );
    expect(error.kind).toBe('rate_limited');
    expect(error.retryAfterSeconds).toBe(120);
  });

  it('falls back to 60 seconds when the reset header is missing', () => {
    expect(classifyGithubResponse(429, headers({ 'x-ratelimit-remaining': '0' })).retryAfterSeconds).toBe(60);
  });

  it('other 403 → forbidden, 404 → not_found', () => {
    expect(classifyGithubResponse(403, headers({ 'x-ratelimit-remaining': '42' })).kind).toBe('forbidden');
    expect(classifyGithubResponse(404, headers()).kind).toBe('not_found');
  });

  it('5xx and network errors (status 0) → unavailable', () => {
    expect(classifyGithubResponse(502, headers()).kind).toBe('unavailable');
    expect(classifyGithubResponse(0, headers()).kind).toBe('unavailable');
  });
});

describe('parseScopes', () => {
  it('splits comma- and space-separated scopes', () => {
    expect(parseScopes('repo, read:user,user:email')).toEqual(['repo', 'read:user', 'user:email']);
    expect(parseScopes('read:user user:email')).toEqual(['read:user', 'user:email']);
  });

  it('handles empty values', () => {
    expect(parseScopes('')).toEqual([]);
    expect(parseScopes(null)).toEqual([]);
  });
});
