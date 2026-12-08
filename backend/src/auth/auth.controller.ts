import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import {
  ApiForbiddenResponse,
  ApiFoundResponse,
  ApiNoContentResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { Public } from '../common/decorators/public.decorator.js';
import { ErrorResponseDto } from '../common/errors/error-response.dto.js';
import { AuthCookieService, OAUTH_STATE_COOKIE, REFRESH_COOKIE } from './auth-cookie.service.js';
import { AuthService } from './auth.service.js';
import { parseGithubCallbackQuery } from './github-callback-query.js';
import { TokenService } from './token.service.js';

function readCookie(req: Request, name: string): string | undefined {
  const value = (req.cookies as Record<string, unknown> | undefined)?.[name];
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

@ApiTags('auth')
@Public()
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly tokens: TokenService,
    private readonly cookies: AuthCookieService,
  ) {}

  @Get('github')
  @ApiOperation({ summary: 'Start the GitHub login (browser navigation, not XHR)' })
  @ApiFoundResponse({ description: 'Redirects to GitHub and sets a short-lived oauth_state cookie' })
  startGithubLogin(@Res() res: Response): void {
    const { state, url } = this.auth.startLogin();
    this.cookies.setOAuthState(res, state);
    res.redirect(HttpStatus.FOUND, url);
  }

  @Get('github/callback')
  @ApiOperation({ summary: 'GitHub redirects here after the user approves (or denies) the app' })
  @ApiFoundResponse({
    description:
      'Success: sets the session cookies, redirects to FRONTEND_URL/auth/callback. ' +
      'Failure: redirects to FRONTEND_URL/login?error=access_denied|state_mismatch|github_error|server_error. ' +
      'Unknown query parameters from GitHub are ignored.',
  })
  @ApiQuery({ name: 'code', required: false })
  @ApiQuery({ name: 'state', required: false })
  @ApiQuery({ name: 'error', required: false, example: 'access_denied' })
  @ApiQuery({ name: 'iss', required: false, example: 'https://github.com/login/oauth' })
  async githubCallback(
    // Untyped on purpose: the global ValidationPipe would reject GitHub's extra parameters (see parseGithubCallbackQuery).
    @Query() rawQuery: Record<string, unknown>,
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    const query = parseGithubCallbackQuery(rawQuery);
    const result = await this.auth.completeLogin(query, readCookie(req, OAUTH_STATE_COOKIE));
    this.cookies.clearOAuthState(res);
    if (result.ok) this.cookies.setSession(res, result.session);
    res.redirect(HttpStatus.FOUND, this.auth.frontendRedirect(result));
  }

  @Post('refresh')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Rotate the refresh_token cookie and issue a new access_token cookie' })
  @ApiNoContentResponse({ description: 'New cookies set (no body)' })
  @ApiUnauthorizedResponse({
    type: ErrorResponseDto,
    description: 'Missing, expired or revoked; both cookies cleared',
  })
  @ApiForbiddenResponse({ type: ErrorResponseDto, description: 'CSRF check failed' })
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<void> {
    const refreshToken = readCookie(req, REFRESH_COOKIE);
    try {
      if (!refreshToken) throw new UnauthorizedException('Session expired');
      this.cookies.setSession(res, await this.tokens.rotate(refreshToken));
    } catch (error) {
      this.cookies.clearSession(res);
      throw error;
    }
  }

  /** Public on purpose: logging out must work even when the access token has already expired. */
  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Revoke the refresh token and clear both session cookies' })
  @ApiNoContentResponse({ description: 'Cookies cleared (no body)' })
  @ApiForbiddenResponse({ type: ErrorResponseDto, description: 'CSRF check failed' })
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<void> {
    const refreshToken = readCookie(req, REFRESH_COOKIE);
    if (refreshToken) await this.tokens.revoke(refreshToken);
    this.cookies.clearSession(res);
  }
}
