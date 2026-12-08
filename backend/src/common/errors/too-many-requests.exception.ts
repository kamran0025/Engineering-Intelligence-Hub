import { HttpException, HttpStatus } from '@nestjs/common';

/** 429 with a `Retry-After` header (set by AllExceptionsFilter). */
export class TooManyRequestsException extends HttpException {
  constructor(
    message: string,
    readonly retryAfterSeconds: number,
  ) {
    super({ message, details: { retryAfterSeconds } }, HttpStatus.TOO_MANY_REQUESTS);
  }
}
