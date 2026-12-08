import { api } from '@/app/api';
import type { GithubStatusDto } from '@/types/api';

export const settingsApi = api.injectEndpoints({
  endpoints: (builder) => ({
    /** `GET /me/github-status`: the stored GitHub token, checked live against GitHub. */
    getGithubStatus: builder.query<GithubStatusDto, void>({
      query: () => ({ url: '/me/github-status' }),
      providesTags: ['Me'],
    }),
  }),
});

export const { useGetGithubStatusQuery } = settingsApi;
