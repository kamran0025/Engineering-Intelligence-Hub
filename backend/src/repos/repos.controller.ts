import { Controller, Get, Query } from '@nestjs/common';
import {
  ApiBadGatewayResponse,
  ApiBadRequestResponse,
  ApiCookieAuth,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { AuthUser } from '../auth/auth-user.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import { ApiPaginatedResponse, type Paginated } from '../common/dto/paginated.js';
import { ErrorResponseDto } from '../common/errors/error-response.dto.js';
import { ListReposQueryDto } from './dto/list-repos-query.dto.js';
import { RepoSummaryDto } from './dto/repo-summary.dto.js';
import { ReposService } from './repos.service.js';

@ApiTags('repos')
@ApiCookieAuth('access_token')
@ApiUnauthorizedResponse({
  type: ErrorResponseDto,
  description: 'Missing, invalid or expired access_token cookie',
})
@Controller('repos')
export class ReposController {
  constructor(private readonly repos: ReposService) {}

  @Get()
  @ApiOperation({
    summary: 'Your GitHub repositories',
    description:
      'Repositories you own, or were added to as a collaborator, read live from GitHub ' +
      'with your own token, most recently pushed first. At most 1000 are read from GitHub.',
  })
  @ApiPaginatedResponse(RepoSummaryDto)
  @ApiBadRequestResponse({ type: ErrorResponseDto, description: 'Invalid query parameters' })
  @ApiTooManyRequestsResponse({
    type: ErrorResponseDto,
    description: 'GitHub rate limit reached (Retry-After)',
  })
  @ApiBadGatewayResponse({
    type: ErrorResponseDto,
    description:
      'GitHub is unavailable, or GitHub rejected your stored token: then details is { reason: "github_reauth_required" } and you must log in with GitHub again',
  })
  listMyRepos(
    @CurrentUser() user: AuthUser,
    @Query() query: ListReposQueryDto,
  ): Promise<Paginated<RepoSummaryDto>> {
    return this.repos.listMyRepos(user.id, query);
  }
}
