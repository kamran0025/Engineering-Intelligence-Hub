import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { AppConfigService } from '../../config/app-config.service.js';

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/**
 * The CSRF rule (backend/CLAUDE.md → "Cookie-based session auth"). Pure, so it is unit-tested.
 * State-changing requests need `X-Requested-With: XMLHttpRequest` and, if an Origin is sent, the frontend's origin.
 */
export function passesCsrfCheck(
  method: string,
  headers: { 'x-requested-with'?: string | string[]; origin?: string },
  frontendUrl: string,
): boolean {
  if (!STATE_CHANGING_METHODS.has(method.toUpperCase())) return true;
  if (headers['x-requested-with'] !== 'XMLHttpRequest') return false;
  return headers.origin === undefined || headers.origin === new URL(frontendUrl).origin;
}

/** Global guard, runs before authentication. */
@Injectable()
export class CsrfGuard implements CanActivate {
  constructor(private readonly config: AppConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();
    if (!passesCsrfCheck(req.method, req.headers, this.config.get('FRONTEND_URL'))) {
      throw new ForbiddenException('CSRF check failed');
    }
    return true;
  }
}
