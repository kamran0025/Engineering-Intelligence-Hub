import { Injectable, Logger } from '@nestjs/common';
import { type Paginated, paginated } from '../common/dto/paginated.js';
import { pageWindow } from '../common/dto/pagination-query.dto.js';
import { GithubClientFactory } from '../github/github-client.factory.js';
import { GithubError } from '../github/github-errors.js';
import { githubErrorToHttp } from '../github/github-http-exception.js';
import type { ListReposQueryDto } from './dto/list-repos-query.dto.js';
import type { RepoSummaryDto } from './dto/repo-summary.dto.js';
import { filterRepos, toRepoSummary } from './repos.js';

/** The logged-in user's own GitHub repositories, read live with their token (ADR 0014). */
@Injectable()
export class ReposService {
  private readonly logger = new Logger(ReposService.name);

  constructor(private readonly github: GithubClientFactory) {}

  async listMyRepos(userId: string, query: ListReposQueryDto): Promise<Paginated<RepoSummaryDto>> {
    try {
      const client = await this.github.forUser(userId);
      const { repos, truncated } = await client.listMyRepos();
      if (truncated) this.logger.warn(`User ${userId} has more repositories than the listing cap`);

      const matching = filterRepos(
        repos.map((repo) => toRepoSummary(repo, client.username)),
        query,
      );
      const { skip, take } = pageWindow(query);
      return paginated(matching.slice(skip, skip + take), matching.length, query);
    } catch (error) {
      if (error instanceof GithubError) {
        this.logger.warn(`Listing repositories failed for user ${userId}: ${error.kind}`);
        throw githubErrorToHttp(error);
      }
      throw error;
    }
  }
}
