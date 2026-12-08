import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { randomToken, sha256 } from '../common/crypto.js';
import { AppConfigService } from '../config/app-config.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { AccessTokenPayload, AuthUser, SessionTokens } from './auth-user.js';

/** Refresh tokens are 64 random bytes; only their SHA-256 hash is stored. */
export const REFRESH_TOKEN_BYTES = 64;

export function generateRefreshToken(): string {
  return randomToken(REFRESH_TOKEN_BYTES);
}

export function hashRefreshToken(token: string): string {
  return sha256(token);
}

/** Issues, rotates and revokes sessions (access JWT + rotating refresh token). */
@Injectable()
export class TokenService {
  private readonly logger = new Logger(TokenService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: AppConfigService,
  ) {}

  async issueSession(user: AuthUser): Promise<SessionTokens> {
    const refreshToken = generateRefreshToken();
    await this.prisma.refreshToken.create({
      data: { userId: user.id, tokenHash: hashRefreshToken(refreshToken), expiresAt: this.refreshExpiry() },
    });
    return { accessToken: await this.signAccessToken(user), refreshToken };
  }

  /**
   * Swaps a refresh token for a new session. The old token is revoked. Presenting an already revoked token
   * is treated as theft: every session of that user is revoked.
   */
  async rotate(refreshToken: string): Promise<SessionTokens> {
    const now = new Date();
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: hashRefreshToken(refreshToken) },
      include: { user: { select: { id: true, username: true } } },
    });
    if (!stored) throw new UnauthorizedException('Session expired');

    if (stored.revokedAt) {
      await this.revokeAllForUser(stored.userId);
      this.logger.warn(`Revoked refresh token reused for user ${stored.userId}: all sessions revoked`);
      throw new UnauthorizedException('Session expired');
    }
    if (stored.expiresAt <= now) throw new UnauthorizedException('Session expired');

    const next = generateRefreshToken();
    const revoked = await this.prisma.$transaction(async (tx) => {
      // `revokedAt: null` in the filter makes two concurrent rotations of one token impossible.
      const { count } = await tx.refreshToken.updateMany({
        where: { id: stored.id, revokedAt: null },
        data: { revokedAt: now },
      });
      if (count === 1) {
        await tx.refreshToken.create({
          data: { userId: stored.userId, tokenHash: hashRefreshToken(next), expiresAt: this.refreshExpiry() },
        });
      }
      return count === 1;
    });
    if (!revoked) throw new UnauthorizedException('Session expired');

    return { accessToken: await this.signAccessToken(stored.user), refreshToken: next };
  }

  /** Logout: revokes this one refresh token, if it is still active. */
  async revoke(refreshToken: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash: hashRefreshToken(refreshToken), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async revokeAllForUser(userId: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  private signAccessToken(user: AuthUser): Promise<string> {
    const payload: AccessTokenPayload = { sub: user.id, username: user.username };
    return this.jwt.signAsync(payload);
  }

  private refreshExpiry(): Date {
    return new Date(Date.now() + this.config.get('JWT_REFRESH_TTL') * 1000);
  }
}
