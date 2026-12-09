import { api } from '@/app/api';
import type { ListReposParams, Paginated, RepoSummaryDto } from '@/types/api';

export const reposApi = api.injectEndpoints({
  endpoints: (builder) => ({
    /** The user's own GitHub repositories (owner or collaborator), read live from GitHub by the backend. */
    getRepos: builder.query<Paginated<RepoSummaryDto>, ListReposParams>({
      query: (params) => ({ url: '/repos', params }),
    }),
  }),
});

export const { useGetReposQuery } = reposApi;
