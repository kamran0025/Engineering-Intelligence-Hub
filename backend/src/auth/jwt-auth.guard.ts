import { ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { IS_PUBLIC_KEY } from '../common/decorators/public.decorator.js';
import type { AuthUser } from './auth-user.js';

/** Global guard: every route needs a valid `access_token` cookie unless it is marked `@Public()`. */
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private readonly reflector: Reflector) {
    super();
  }

  canActivate(context: ExecutionContext) {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    return isPublic ? true : super.canActivate(context);
  }

  // Passport's signature; the user is ours, the error is replaced by a uniform 401.
  handleRequest<TUser = AuthUser>(_err: unknown, user: TUser | false): TUser {
    if (!user) throw new UnauthorizedException('Not authenticated');
    return user;
  }
}
