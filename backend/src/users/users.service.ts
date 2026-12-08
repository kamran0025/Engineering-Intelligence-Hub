import { BadGatewayException, Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { decrypt, encrypt } from '../common/crypto.js';
import { TooManyRequestsException } from '../common/errors/too-many-requests.exception.js';
import { AppConfigService } from '../config/app-config.service.js';
import type { User } from '../generated/prisma/client.js';
import { GithubAuthClient, type GithubProfile } from '../github/github-auth.client.js';
import { GithubError } from '../github/github-errors.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { GithubStatusResponseDto } from './dto/github-status-response.dto.js';
import type { MeResponseDto } from './dto/me-response.dto.js';
import { toMeResponse } from './mappers/me.mapper.js';

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfigService,
    private readonly github: GithubAuthClient,
  ) {}

  /** Creates or updates the user after a GitHub login. The GitHub token is stored only encrypted. */
  async upsertFromGithub(profile: GithubProfile, githubToken: string, scopes: string[]): Promise<User> {
    const data = {
      username: profile.username,
      name: profile.name,
      email: profile.email,
      avatarUrl: profile.avatarUrl,
      githubTokenEnc: encrypt(githubToken, this.config.tokenEncryptionKey),
      githubScopes: scopes.join(','),
      lastLoginAt: new Date(),
    };
    return this.prisma.user.upsert({
      where: { githubId: profile.githubId },
      create: { githubId: profile.githubId, ...data },
      update: data,
    });
  }

  async getMe(userId: string): Promise<MeResponseDto> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    // A valid access token for a user that no longer exists: treat the session as gone.
    if (!user) throw new UnauthorizedException('Not authenticated');
    return toMeResponse(user);
  }

  /** Checks the stored token against GitHub. A rejected token means "reconnect", not an error. */
  async getGithubStatus(userId: string): Promise<GithubStatusResponseDto> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new UnauthorizedException('Not authenticated');
    if (!user.githubTokenEnc) return { connected: false, scopes: [], rateLimitRemaining: null };

    try {
      const check = await this.github.checkToken(
        decrypt(user.githubTokenEnc, this.config.tokenEncryptionKey),
      );
      return { connected: true, scopes: check.scopes, rateLimitRemaining: check.rateLimitRemaining };
    } catch (error) {
      if (!(error instanceof GithubError)) throw error;
      if (error.kind === 'unauthorized') return { connected: false, scopes: [], rateLimitRemaining: null };
      if (error.kind === 'rate_limited') {
        throw new TooManyRequestsException('GitHub rate limit reached', error.retryAfterSeconds ?? 60);
      }
      this.logger.warn(`GitHub status check failed for user ${userId}: ${error.kind}`);
      throw new BadGatewayException('GitHub is unavailable');
    }
  }
}
