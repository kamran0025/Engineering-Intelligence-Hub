import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';
import { toErrorFields } from './error-body.js';
import { TooManyRequestsException } from './too-many-requests.exception.js';

function prismaError(code: string) {
  return new Prisma.PrismaClientKnownRequestError('db error', { code, clientVersion: 'test' });
}

describe('toErrorFields', () => {
  it('maps Nest HTTP exceptions', () => {
    expect(toErrorFields(new NotFoundException('Repository not found or no access'))).toEqual({
      statusCode: 404,
      error: 'Not Found',
      message: 'Repository not found or no access',
      details: null,
    });
    expect(toErrorFields(new ForbiddenException('CSRF check failed'))).toMatchObject({
      statusCode: 403,
      error: 'Forbidden',
      message: 'CSRF check failed',
    });
  });

  it('keeps validation details', () => {
    const details = [{ field: 'name', errors: ['name must be a string'] }];
    expect(toErrorFields(new BadRequestException({ message: 'Validation failed', details }))).toEqual({
      statusCode: 400,
      error: 'Bad Request',
      message: 'Validation failed',
      details,
    });
  });

  it('carries retry info on 429', () => {
    expect(toErrorFields(new TooManyRequestsException('GitHub rate limit reached', 30))).toEqual({
      statusCode: 429,
      error: 'Too Many Requests',
      message: 'GitHub rate limit reached',
      details: { retryAfterSeconds: 30 },
    });
  });

  it('maps Prisma P2002 to 409 and P2025 to 404', () => {
    expect(toErrorFields(prismaError('P2002')).statusCode).toBe(409);
    expect(toErrorFields(prismaError('P2025')).statusCode).toBe(404);
  });

  it('hides the message of unexpected errors', () => {
    expect(toErrorFields(new Error('connection string postgres://secret'))).toEqual({
      statusCode: 500,
      error: 'Internal Server Error',
      message: 'Something went wrong. Please try again.',
      details: null,
    });
  });
});
