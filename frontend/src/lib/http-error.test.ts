import { AxiosError, AxiosHeaders } from 'axios';
import { describeHttpError } from './http-error';

const config = { headers: new AxiosHeaders() };

describe('describeHttpError', () => {
  it('reports the status code when the API answered', () => {
    const error = new AxiosError('Request failed', 'ERR_BAD_RESPONSE', config, null, {
      status: 503,
      statusText: 'Service Unavailable',
      headers: {},
      config,
      data: null,
    });
    expect(describeHttpError(error)).toBe('The API answered with HTTP 503.');
  });

  it('reports a timeout', () => {
    expect(describeHttpError(new AxiosError('timeout', 'ECONNABORTED', config))).toBe(
      'The API did not answer in time.',
    );
  });

  it('reports an unreachable API', () => {
    expect(describeHttpError(new AxiosError('Network Error', 'ERR_NETWORK', config))).toBe(
      "Can't reach the API. Is the backend running?",
    );
  });

  it('falls back for non-HTTP errors', () => {
    expect(describeHttpError(new Error('boom'))).toBe('Something went wrong.');
  });
});
