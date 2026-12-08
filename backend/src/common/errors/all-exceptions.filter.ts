import { ArgumentsHost, Catch, ExceptionFilter, Logger } from '@nestjs/common';
import type { Request, Response } from 'express';
import { type ErrorBody, toErrorFields } from './error-body.js';
import { TooManyRequestsException } from './too-many-requests.exception.js';

/** Global filter: every error leaves the API as `{ statusCode, error, message, details, requestId }`. */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const req = http.getRequest<Request>();
    const res = http.getResponse<Response>();

    const body: ErrorBody = { ...toErrorFields(exception), requestId: req.requestId };

    if (body.statusCode >= 500) {
      const detail = exception instanceof Error ? (exception.stack ?? exception.message) : String(exception);
      this.logger.error(`[${req.requestId}] ${req.method} ${req.path} → ${body.statusCode}: ${detail}`);
    }

    if (exception instanceof TooManyRequestsException) {
      res.setHeader('Retry-After', String(exception.retryAfterSeconds));
    }
    res.status(body.statusCode).json(body);
  }
}
