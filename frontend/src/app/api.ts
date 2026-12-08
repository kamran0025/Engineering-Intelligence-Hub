import { createApi } from '@reduxjs/toolkit/query/react';
import { axiosBaseQuery } from '@/lib/axios-base-query';

/**
 * The ONE RTK Query api of the app. Features add endpoints with `api.injectEndpoints` in their own `api.ts`.
 * Tag types are added in the step that first needs them.
 */
export const api = createApi({
  reducerPath: 'api',
  baseQuery: axiosBaseQuery(),
  tagTypes: ['Me'],
  endpoints: () => ({}),
});
