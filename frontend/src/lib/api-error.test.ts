import { AxiosError, AxiosHeaders } from 'axios';
import { getErrorMessage, isApiError, isGithubReauthError, toApiError } from './api-error';

const config = { headers: new AxiosHeaders() };

function responseError(status: number, data: unknown) {
  return new AxiosError('Request failed', 'ERR_BAD_RESPONSE', config, null, {
    status,
    statusText: '',
    headers: {},
    config,
    data,
  });
}

describe('toApiError', () => {
  it("parses the backend's standard error body", () => {
    const error = responseError(404, {
      statusCode: 404,
      error: 'Not Found',
      message: 'Repository not found or no access',
      details: null,
      requestId: 'req-1',
    });
    expect(toApiError(error)).toEqual({
      statusCode: 404,
      error: 'Not Found',
      message: 'Repository not found or no access',
      details: undefined,
      requestId: 'req-1',
    });
  });

  it('keeps validation details', () => {
    const details = [{ field: 'name', errors: ['name must be a string'] }];
    const error = responseError(400, {
      statusCode: 400,
      error: 'Bad Request',
      message: 'Validation failed',
      details,
      requestId: 'req-2',
    });
    expect(toApiError(error).details).toEqual(details);
  });

  it('handles a response that is not in the standard shape', () => {
    expect(toApiError(responseError(502, '<html>Bad gateway</html>'))).toEqual({
      statusCode: 502,
      error: 'Error',
      message: 'The API answered with HTTP 502.',
    });
  });

  it('turns network errors and timeouts into statusCode 0', () => {
    expect(toApiError(new AxiosError('Network Error', 'ERR_NETWORK', config))).toMatchObject({
      statusCode: 0,
      message: "Can't reach the API. Is the backend running?",
    });
    expect(toApiError(new AxiosError('timeout', 'ECONNABORTED', config))).toMatchObject({
      statusCode: 0,
      error: 'Timeout',
    });
  });

  it('falls back for anything else', () => {
    expect(toApiError(new Error('boom'))).toEqual({
      statusCode: 0,
      error: 'Error',
      message: 'Something went wrong. Please try again.',
    });
  });
});

describe('isApiError / getErrorMessage', () => {
  it('recognizes an ApiError', () => {
    expect(isApiError({ statusCode: 401, error: 'Unauthorized', message: 'Not authenticated' })).toBe(true);
    expect(isApiError({ message: 'x' })).toBe(false);
    expect(isApiError(null)).toBe(false);
  });

  it('reads the message of an ApiError or a serialized error, with a fallback', () => {
    expect(getErrorMessage({ statusCode: 401, error: 'Unauthorized', message: 'Not authenticated' })).toBe(
      'Not authenticated',
    );
    expect(getErrorMessage({ name: 'Error', message: 'Serialized' })).toBe('Serialized');
    expect(getErrorMessage(undefined, 'Fallback')).toBe('Fallback');
  });
});

describe('isGithubReauthError', () => {
  const base = { statusCode: 502, error: 'Bad Gateway', message: 'Log in with GitHub again.' };

  it('is true for the 502 whose details.reason asks for a new GitHub login', () => {
    expect(isGithubReauthError({ ...base, details: { reason: 'github_reauth_required' } })).toBe(true);
  });

  it('is false for other errors', () => {
    expect(isGithubReauthError({ ...base, message: 'GitHub is unavailable' })).toBe(false);
    expect(isGithubReauthError({ ...base, details: { reason: 'something_else' } })).toBe(false);
    expect(isGithubReauthError({ ...base, details: null })).toBe(false);
    expect(isGithubReauthError(new Error('boom'))).toBe(false);
  });
});
