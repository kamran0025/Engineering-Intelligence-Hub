import type { BaseQueryFn } from '@reduxjs/toolkit/query';
import type { Method } from 'axios';
import { type ApiError, toApiError } from './api-error';
import { http } from './http';

export interface AxiosQueryArgs {
  url: string;
  method?: Method;
  data?: unknown;
  params?: unknown;
}

/** RTK Query's base query: every request goes through the shared axios instance; errors become ApiError. */
export const axiosBaseQuery =
  (): BaseQueryFn<AxiosQueryArgs, unknown, ApiError> =>
  async ({ url, method = 'GET', data, params }, { signal }) => {
    try {
      const result = await http.request({ url, method, data, params, signal });
      return { data: result.data };
    } catch (err) {
      return { error: toApiError(err) };
    }
  };
