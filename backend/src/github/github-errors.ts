export type GithubErrorKind = 'unauthorized' | 'rate_limited' | 'not_found' | 'forbidden' | 'unavailable';

/** A failed GitHub call, already classified. Services decide what it means for their endpoint. */
export class GithubError extends Error {
  constructor(
    readonly kind: GithubErrorKind,
    message: string,
    /** Seconds until the rate limit resets (only for `rate_limited`). */
    readonly retryAfterSeconds?: number,
  ) {
    super(message);
    this.name = 'GithubError';
  }
}

/**
 * Classifies a GitHub HTTP response (github-integration skill → "Errors & rate limits"). Pure, so it is unit-tested.
 * `status` 0 means the request never got an answer (network error or timeout).
 */
export function classifyGithubResponse(
  status: number,
  headers: { get(name: string): string | null },
  nowSeconds = Math.floor(Date.now() / 1000),
): GithubError {
  if (status === 401)
    return new GithubError('unauthorized', 'GitHub authorization expired — reconnect GitHub');
  if ((status === 403 || status === 429) && headers.get('x-ratelimit-remaining') === '0') {
    const reset = Number(headers.get('x-ratelimit-reset'));
    const retryAfter = Number.isFinite(reset) && reset > nowSeconds ? reset - nowSeconds : 60;
    return new GithubError('rate_limited', 'GitHub rate limit reached', retryAfter);
  }
  if (status === 403) return new GithubError('forbidden', 'GitHub refused access');
  if (status === 404) return new GithubError('not_found', 'Not found on GitHub or no access');
  return new GithubError('unavailable', 'GitHub is unavailable');
}
