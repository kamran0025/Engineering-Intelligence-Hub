import type { User } from '../../generated/prisma/client.js';
import type { MeResponseDto } from '../dto/me-response.dto.js';

/** Stored as `read:user,user:email,repo`. */
export function splitScopes(stored: string | null): string[] {
  return stored ? stored.split(',').filter(Boolean) : [];
}

/** User entity → `GET /me` response. Leaves out `githubTokenEnc` and `githubId` on purpose. */
export function toMeResponse(user: User): MeResponseDto {
  return {
    id: user.id,
    username: user.username,
    name: user.name,
    email: user.email,
    avatarUrl: user.avatarUrl,
    githubProfileUrl: `https://github.com/${user.username}`,
    githubConnected: user.githubTokenEnc !== null,
    githubScopes: splitScopes(user.githubScopes),
    lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
    createdAt: user.createdAt.toISOString(),
  };
}
