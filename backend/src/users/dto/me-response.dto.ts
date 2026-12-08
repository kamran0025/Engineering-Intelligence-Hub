import { ApiProperty } from '@nestjs/swagger';

/** `GET /me`: the logged-in user's profile. Never contains a token. */
export class MeResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'octocat' })
  username: string;

  @ApiProperty({ type: String, nullable: true })
  name: string | null;

  @ApiProperty({ type: String, nullable: true })
  email: string | null;

  @ApiProperty({ type: String, nullable: true })
  avatarUrl: string | null;

  @ApiProperty({ example: 'https://github.com/octocat' })
  githubProfileUrl: string;

  @ApiProperty({
    description: 'True when a GitHub token is stored for the user (not checked against GitHub).',
  })
  githubConnected: boolean;

  @ApiProperty({ type: [String], example: ['read:user', 'user:email', 'repo'] })
  githubScopes: string[];

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  lastLoginAt: string | null;

  @ApiProperty({ format: 'date-time' })
  createdAt: string;
}
