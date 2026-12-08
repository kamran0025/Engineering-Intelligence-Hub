import { ApiProperty } from '@nestjs/swagger';

/** `GET /me/github-status`: the stored GitHub token checked live against GitHub. */
export class GithubStatusResponseDto {
  @ApiProperty({ description: 'False when no token is stored or GitHub rejects it (reconnect needed).' })
  connected: boolean;

  @ApiProperty({ type: [String], description: 'Scopes GitHub reports for the token.' })
  scopes: string[];

  @ApiProperty({ type: Number, nullable: true, description: 'Remaining GitHub API calls this hour.' })
  rateLimitRemaining: number | null;
}
