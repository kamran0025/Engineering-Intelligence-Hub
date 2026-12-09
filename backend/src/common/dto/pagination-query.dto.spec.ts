import { paginated } from './paginated.js';
import { pageWindow } from './pagination-query.dto.js';

describe('pagination', () => {
  it('turns a page into skip/take', () => {
    expect(pageWindow({ page: 1, pageSize: 20 })).toEqual({ skip: 0, take: 20 });
    expect(pageWindow({ page: 3, pageSize: 10 })).toEqual({ skip: 20, take: 10 });
  });

  it('builds the envelope', () => {
    expect(paginated(['a'], 21, { page: 2, pageSize: 20 })).toEqual({
      items: ['a'],
      page: 2,
      pageSize: 20,
      total: 21,
    });
  });
});
