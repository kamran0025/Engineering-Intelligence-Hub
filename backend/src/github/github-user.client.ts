import type { GithubHttp } from './github-http.js';
import { type GithubRepo, type GithubRepoPayload, toGithubRepo } from './github-repos.js';

/** GitHub's largest page. */
const PER_PAGE = 100;
/** At most 1000 repositories are listed (10 calls). */
export const MAX_REPO_PAGES = 10;

/**
 * GitHub calls made as one hub user, with their own token (ADR 0014: GitHub decides access).
 * Created only by `GithubClientFactory.forUser()`.
 */
export class GithubUserClient {
  constructor(
    private readonly http: GithubHttp,
    private readonly token: string,
    /** The user's GitHub login. */
    readonly username: string,
  ) {}

  /**
   * Every repository the user owns or was added to as a collaborator, most recently pushed first. Repositories seen
   * only through organization membership are left out (the user's choice at the Step 3 check).
   */
  async listMyRepos(): Promise<{ repos: GithubRepo[]; truncated: boolean }> {
    const repos: GithubRepo[] = [];
    for (let page = 1; page <= MAX_REPO_PAGES; page++) {
      const { data } = await this.http.get<GithubRepoPayload[]>('/user/repos', this.token, {
        affiliation: 'owner,collaborator',
        sort: 'pushed',
        per_page: PER_PAGE,
        page,
      });
      repos.push(...data.map(toGithubRepo));
      if (data.length < PER_PAGE) return { repos, truncated: false };
    }
    return { repos, truncated: true };
  }
}
