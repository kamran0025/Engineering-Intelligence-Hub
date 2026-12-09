import type { AxiosError } from 'axios';
import { type ErrorBody, GITHUB_REAUTH_REQUIRED } from '@/types/api';

/** Every failed API call, normalized. `statusCode: 0` means the API never answered (network error or timeout). */
export interface ApiError {
  statusCode: number;
  error: string;
  message: string;
  details?: unknown;
  requestId?: string;
}

/** Same check as axios' `isAxiosError`, without importing axios here (only src/lib/http.ts may). */
function isAxiosError(value: unknown): value is AxiosError {
  return (
    typeof value === 'object' && value !== null && (value as { isAxiosError?: unknown }).isAxiosError === true
  );
}

function isErrorBody(value: unknown): value is ErrorBody {
  if (typeof value !== 'object' || value === null) return false;
  const body = value as Record<string, unknown>;
  return typeof body.statusCode === 'number' && typeof body.message === 'string';
}

export function isApiError(value: unknown): value is ApiError {
  if (typeof value !== 'object' || value === null) return false;
  const error = value as Record<string, unknown>;
  return (
    typeof error.statusCode === 'number' &&
    typeof error.message === 'string' &&
    typeof error.error === 'string'
  );
}

/** Turns anything axios (or our code) throws into an ApiError. Pure, so it is unit-tested. */
export function toApiError(err: unknown): ApiError {
  if (isAxiosError(err)) {
    if (err.response) {
      const { data, status } = err.response;
      if (isErrorBody(data)) {
        return {
          statusCode: data.statusCode,
          error: data.error,
          message: data.message,
          details: data.details ?? undefined,
          requestId: data.requestId,
        };
      }
      return { statusCode: status, error: 'Error', message: `The API answered with HTTP ${status}.` };
    }
    if (err.code === 'ECONNABORTED' || err.code === 'ETIMEDOUT') {
      return {
        statusCode: 0,
        error: 'Timeout',
        message: 'The API did not answer in time. Please try again.',
      };
    }
    return { statusCode: 0, error: 'Network Error', message: "Can't reach the API. Is the backend running?" };
  }
  if (isApiError(err)) return err;
  return { statusCode: 0, error: 'Error', message: 'Something went wrong. Please try again.' };
}

/** The message to show for a failed query or mutation (RTK Query's `error` is an ApiError or a SerializedError). */
export function getErrorMessage(
  error: unknown,
  fallback = 'Something went wrong. Please try again.',
): string {
  if (isApiError(error)) return error.message;
  if (
    typeof error === 'object' &&
    error !== null &&
    typeof (error as { message?: unknown }).message === 'string'
  ) {
    return (error as { message: string }).message;
  }
  return fallback;
}

/** True when the API says GitHub rejected the user's stored token: only logging in with GitHub again helps, not Retry. */
export function isGithubReauthError(error: unknown): boolean {
  if (!isApiError(error) || typeof error.details !== 'object' || error.details === null) return false;
  return (error.details as { reason?: unknown }).reason === GITHUB_REAUTH_REQUIRED;
}
