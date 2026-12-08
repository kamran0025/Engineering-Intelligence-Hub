import { HttpException, HttpStatus } from '@nestjs/common';
import { STATUS_CODES } from 'node:http';
import { Prisma } from '../../generated/prisma/client.js';

/** The one error shape every endpoint returns (api-design skill → "Errors"). */
export interface ErrorBody {
  statusCode: number;
  error: string;
  message: string;
  details: unknown;
  requestId: string;
}

/** Error fields without the request id, which the filter adds. */
export type ErrorFields = Omit<ErrorBody, 'requestId'>;

function fields(statusCode: number, message: string, details: unknown = null): ErrorFields {
  return { statusCode, error: STATUS_CODES[statusCode] ?? 'Error', message, details };
}

/**
 * Maps anything thrown by a handler to the standard error fields. Pure, so it is unit-tested.
 * Unknown errors become a generic 500: their message never reaches the client.
 */
export function toErrorFields(exception: unknown): ErrorFields {
  if (exception instanceof HttpException) {
    const status = exception.getStatus();
    const response = exception.getResponse();
    if (typeof response === 'string') return fields(status, response);
    const body = response as { message?: unknown; details?: unknown };
    const message = Array.isArray(body.message)
      ? body.message.join('; ')
      : typeof body.message === 'string'
        ? body.message
        : exception.message;
    return fields(status, message, body.details ?? null);
  }

  if (exception instanceof Prisma.PrismaClientKnownRequestError) {
    if (exception.code === 'P2002') return fields(HttpStatus.CONFLICT, 'Resource already exists');
    if (exception.code === 'P2025') return fields(HttpStatus.NOT_FOUND, 'Resource not found');
  }

  return fields(HttpStatus.INTERNAL_SERVER_ERROR, 'Something went wrong. Please try again.');
}
