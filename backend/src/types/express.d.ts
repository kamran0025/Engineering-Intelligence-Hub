import type { AuthUser } from '../auth/auth-user.js';

declare global {
  namespace Express {
    // `user` is set by JwtStrategy (passport) on authenticated requests. Declaration merging needs an interface
    // that only extends AuthUser, which this rule would flag.
    // eslint-disable-next-line @typescript-eslint/no-empty-object-type
    interface User extends AuthUser {}

    interface Request {
      /** Set by requestIdMiddleware on every request. */
      requestId: string;
    }
  }
}

export {};
