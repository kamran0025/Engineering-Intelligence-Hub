import { api } from '@/app/api';
import type { ApiError } from '@/lib/api-error';
import type { MeDto } from '@/types/api';

type Result<T> = { data: T } | { error: ApiError };

export const authApi = api.injectEndpoints({
  endpoints: (builder) => ({
    /**
     * The session check. A 401 means the access cookie expired: try `POST /auth/refresh` once, then `/me` again.
     * (The axios interceptor skips `/me` so this single retry is the only one.)
     */
    getMe: builder.query<MeDto, void>({
      async queryFn(_arg, _api, _extra, baseQuery): Promise<Result<MeDto>> {
        const toResult = (r: { data?: unknown; error?: ApiError }): Result<MeDto> =>
          r.error ? { error: r.error } : { data: r.data as MeDto };

        const first = await baseQuery({ url: '/me' });
        if (first.error?.statusCode !== 401) return toResult(first);

        const refreshed = await baseQuery({ url: '/auth/refresh', method: 'POST' });
        if (refreshed.error) return toResult(first);
        return toResult(await baseQuery({ url: '/me' }));
      },
      providesTags: ['Me'],
    }),

    /** `POST /auth/logout`: the backend revokes the refresh token and clears both cookies (204). */
    logout: builder.mutation<void, void>({
      query: () => ({ url: '/auth/logout', method: 'POST' }),
    }),
  }),
});

export const { useGetMeQuery, useLogoutMutation } = authApi;
