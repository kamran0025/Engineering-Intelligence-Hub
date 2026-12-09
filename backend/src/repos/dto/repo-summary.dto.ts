import { ApiProperty } from '@nestjs/swagger';
import { REPO_PERMISSIONS, type RepoPermission } from '../../github/github-repos.js';

export const REPO_ACCESS = ['owner', 'collaborator'] as const;
export type RepoAccess = (typeof REPO_ACCESS)[number];

/** One repository in `GET /repos`. */
export class RepoSummaryDto {
  @ApiProperty({ description: "GitHub's repository id", example: 1296269 })
  githubId: number;

  @ApiProperty({ example: 'octocat' })
  owner: string;

  @ApiProperty({ example: 'hello-world' })
  name: string;

  @ApiProperty({ example: 'octocat/hello-world' })
  fullName: string;

  @ApiProperty({ type: String, nullable: true })
  description: string | null;

  @ApiProperty()
  private: boolean;

  @ApiProperty({ example: 'https://github.com/octocat/hello-world' })
  htmlUrl: string;

  @ApiProperty({ example: 'main' })
  defaultBranch: string;

  @ApiProperty({ type: String, nullable: true, example: 'TypeScript' })
  language: string | null;

  @ApiProperty()
  stargazersCount: number;

  @ApiProperty()
  forksCount: number;

  @ApiProperty({ description: 'Open issues and pull requests (GitHub counts both)' })
  openIssuesCount: number;

  @ApiProperty({
    enum: REPO_ACCESS,
    enumName: 'RepoAccess',
    description:
      "owner: under your account. collaborator: someone else's repository (a user's or an organization's) you were added to.",
  })
  myAccess: RepoAccess;

  @ApiProperty({ enum: REPO_PERMISSIONS, enumName: 'RepoPermission', description: 'Your role on GitHub' })
  permission: RepoPermission;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  pushedAt: string | null;

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt: string;
}
