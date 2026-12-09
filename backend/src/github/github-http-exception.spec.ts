import { GithubError } from './github-errors.js';
import { githubErrorToHttp } from './github-http-exception.js';

describe('githubErrorToHttp', () => {
  it('401 from GitHub → 502 with the re-login reason', () => {
    const error = githubErrorToHttp(new GithubError('unauthorized', 'x'));
    expect(error.getStatus()).toBe(502);
    expect(error.getResponse()).toEqual({
      message: 'Your GitHub access has expired or was revoked. Log in with GitHub again.',
      details: { reason: 'github_reauth_required' },
    });
  });

  it('rate limit → 429 with the retry delay', () => {
    const error = githubErrorToHttp(new GithubError('rate_limited', 'x', 120));
    expect(error.getStatus()).toBe(429);
    expect(error.getResponse()).toMatchObject({ details: { retryAfterSeconds: 120 } });
  });

  it('not found and forbidden → the same 404 (existence never leaks)', () => {
    for (const kind of ['not_found', 'forbidden'] as const) {
      const error = githubErrorToHttp(new GithubError(kind, 'x'));
      expect(error.getStatus()).toBe(404);
      expect(error.message).toBe('Repository not found or no access');
    }
  });

  it('unavailable → 502', () => {
    expect(githubErrorToHttp(new GithubError('unavailable', 'x')).getStatus()).toBe(502);
  });
});
