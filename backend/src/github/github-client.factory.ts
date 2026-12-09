import { Injectable, UnauthorizedException } from '@nestjs/common';
import { decrypt } from '../common/crypto.js';
import { AppConfigService } from '../config/app-config.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { GithubError } from './github-errors.js';
import { GithubHttp } from './github-http.js';
import { GithubUserClient } from './github-user.client.js';

/** Builds a GitHub client with a user's own stored token (github-integration skill → "Which token"). */
@Injectable()
export class GithubClientFactory {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfigService,
    private readonly http: GithubHttp,
  ) {}

  async forUser(userId: string): Promise<GithubUserClient> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { username: true, githubTokenEnc: true },
    });
    // A valid access token for a user that no longer exists: treat the session as gone.
    if (!user) throw new UnauthorizedException('Not authenticated');
    if (!user.githubTokenEnc)
      throw new GithubError('unauthorized', 'GitHub authorization expired — reconnect GitHub');
    const token = decrypt(user.githubTokenEnc, this.config.tokenEncryptionKey);
    return new GithubUserClient(this.http, token, user.username);
  }
}
