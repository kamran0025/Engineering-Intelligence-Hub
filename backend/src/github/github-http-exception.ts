import { BadGatewayException, type HttpException, NotFoundException } from '@nestjs/common';
import { TooManyRequestsException } from '../common/errors/too-many-requests.exception.js';
import type { GithubError } from './github-errors.js';

export const REPO_NOT_FOUND = 'Repository not found or no access';

/** `details.reason` of the 502 sent when GitHub rejects the user's stored token: the user must log in with GitHub again. */
export const GITHUB_REAUTH_REQUIRED = 'github_reauth_required';

/**
 * What a failed GitHub call means for our API (github-integration skill → "Errors & rate limits"). Pure, so it is
 * unit-tested. GitHub answers 404 both for "doesn't exist" and "no access", and so do we (ADR 0014).
 */
export function githubErrorToHttp(error: GithubError): HttpException {
  switch (error.kind) {
    case 'unauthorized':
      return new BadGatewayException({
        message: 'Your GitHub access has expired or was revoked. Log in with GitHub again.',
        details: { reason: GITHUB_REAUTH_REQUIRED },
      });
    case 'rate_limited':
      return new TooManyRequestsException('GitHub rate limit reached', error.retryAfterSeconds ?? 60);
    case 'not_found':
    case 'forbidden':
      return new NotFoundException(REPO_NOT_FOUND);
    case 'unavailable':
      return new BadGatewayException('GitHub is unavailable');
  }
}
