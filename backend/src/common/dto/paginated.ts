import { applyDecorators, type Type } from '@nestjs/common';
import { ApiExtraModels, ApiOkResponse, getSchemaPath } from '@nestjs/swagger';
import type { PaginationQueryDto } from './pagination-query.dto.js';

/** The envelope of every offset-paginated list: `{ items, page, pageSize, total }`. */
export interface Paginated<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
}

export function paginated<T>(items: T[], total: number, query: PaginationQueryDto): Paginated<T> {
  return { items, page: query.page, pageSize: query.pageSize, total };
}

/** Swagger: a 200 whose body is `Paginated<model>`. */
export function ApiPaginatedResponse(model: Type) {
  return applyDecorators(
    ApiExtraModels(model),
    ApiOkResponse({
      schema: {
        type: 'object',
        required: ['items', 'page', 'pageSize', 'total'],
        properties: {
          items: { type: 'array', items: { $ref: getSchemaPath(model) } },
          page: { type: 'integer', example: 1 },
          pageSize: { type: 'integer', example: 20 },
          total: { type: 'integer', example: 1 },
        },
      },
    }),
  );
}
