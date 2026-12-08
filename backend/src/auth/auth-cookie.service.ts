import { Injectable } from '@nestjs/common';
import type { CookieOptions } from 'express';
import { AppConfigService } from '../config/app-config.service.js';
import type { SessionTokens } from './auth-user.js';

export const ACCESS_COOKIE = 'access_token';
export const REFRESH_COOKIE = 'refresh_token';
export const OAUTH_STATE_COOKIE = 'oauth_state';

/** Cookie paths follow the global prefix + version (`/api/v1`). */
const ACCESS_PATH = '/api';
const REFRESH_PATH = '/api/v1/auth'; // only sent to /auth/refresh and /auth/logout
const OAUTH_STATE_PATH = '/api/v1/auth/github';
const OAUTH_STATE_TTL_SECONDS = 10 * 60;

/** The part of an express Response this service uses. */
export interface CookieWriter {
  cookie(name: string, value: string, options: CookieOptions): unknown;
  clearCookie(name: string, options: CookieOptions): unknown;
}

/**
 * The only place that sets or clears auth cookies, so set and clear always use identical options
 * (otherwise the browser silently keeps the old cookie).
 */
@Injectable()
export class AuthCookieService {
  constructor(private readonly config: AppConfigService) {}

  setSession(res: CookieWriter, session: SessionTokens): void {
    res.cookie(ACCESS_COOKIE, session.accessToken, {
      ...this.options(ACCESS_PATH),
      maxAge: this.config.get('JWT_ACCESS_TTL') * 1000,
    });
    res.cookie(REFRESH_COOKIE, session.refreshToken, {
      ...this.options(REFRESH_PATH),
      maxAge: this.config.get('JWT_REFRESH_TTL') * 1000,
    });
  }

  clearSession(res: CookieWriter): void {
    res.clearCookie(ACCESS_COOKIE, this.options(ACCESS_PATH));
    res.clearCookie(REFRESH_COOKIE, this.options(REFRESH_PATH));
  }

  setOAuthState(res: CookieWriter, state: string): void {
    res.cookie(OAUTH_STATE_COOKIE, state, {
      ...this.options(OAUTH_STATE_PATH),
      maxAge: OAUTH_STATE_TTL_SECONDS * 1000,
    });
  }

  clearOAuthState(res: CookieWriter): void {
    res.clearCookie(OAUTH_STATE_COOKIE, this.options(OAUTH_STATE_PATH));
  }

  private options(path: string): CookieOptions {
    return { httpOnly: true, sameSite: 'lax', secure: this.config.get('COOKIE_SECURE'), path };
  }
}
