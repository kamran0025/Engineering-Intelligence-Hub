import { isAxiosError } from 'axios';

/** A short, user-facing explanation of why a request failed. Pure, so it's unit-tested. */
export function describeHttpError(error: unknown): string {
  if (isAxiosError(error)) {
    if (error.response) return `The API answered with HTTP ${error.response.status}.`;
    if (error.code === 'ECONNABORTED') return 'The API did not answer in time.';
    return "Can't reach the API. Is the backend running?";
  }
  return 'Something went wrong.';
}
