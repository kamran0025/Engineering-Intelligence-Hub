import { api } from '@/app/api';
import type { HealthDto } from '@/types/api';

export const healthApi = api.injectEndpoints({
  endpoints: (builder) => ({
    /** `GET /health`: is the API reachable? */
    getHealth: builder.query<HealthDto, void>({
      query: () => ({ url: '/health' }),
      keepUnusedDataFor: 0,
    }),
  }),
});

export const { useGetHealthQuery } = healthApi;
