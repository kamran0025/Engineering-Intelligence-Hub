import { Controller, Get } from '@nestjs/common';
import {
  ApiBadGatewayResponse,
  ApiCookieAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { AuthUser } from '../auth/auth-user.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import { ErrorResponseDto } from '../common/errors/error-response.dto.js';
import { GithubStatusResponseDto } from './dto/github-status-response.dto.js';
import { MeResponseDto } from './dto/me-response.dto.js';
import { UsersService } from './users.service.js';

@ApiTags('me')
@ApiCookieAuth('access_token')
@ApiUnauthorizedResponse({
  type: ErrorResponseDto,
  description: 'Missing, invalid or expired access_token cookie',
})
@Controller('me')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  @ApiOperation({ summary: 'The logged-in user' })
  @ApiOkResponse({ type: MeResponseDto })
  getMe(@CurrentUser() user: AuthUser): Promise<MeResponseDto> {
    return this.users.getMe(user.id);
  }

  @Get('github-status')
  @ApiOperation({ summary: "Check the user's stored GitHub token against GitHub (Settings page)" })
  @ApiOkResponse({ type: GithubStatusResponseDto })
  @ApiTooManyRequestsResponse({ type: ErrorResponseDto, description: 'GitHub rate limit reached' })
  @ApiBadGatewayResponse({ type: ErrorResponseDto, description: 'GitHub is unavailable' })
  getGithubStatus(@CurrentUser() user: AuthUser): Promise<GithubStatusResponseDto> {
    return this.users.getGithubStatus(user.id);
  }
}
