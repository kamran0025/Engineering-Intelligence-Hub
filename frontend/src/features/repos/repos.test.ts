import { pageRange, parseReposSearch, toReposSearch } from './repos';

describe('parseReposSearch', () => {
  it('reads q, type and page from the URL', () => {
    expect(parseReposSearch(new URLSearchParams('q=%20api%20&type=collaborator&page=3'))).toEqual({
      q: 'api',
      type: 'collaborator',
      page: 3,
    });
  });

  it('falls back to the defaults for missing or bad values', () => {
    expect(parseReposSearch(new URLSearchParams())).toEqual({ q: '', type: 'all', page: 1 });
    expect(parseReposSearch(new URLSearchParams('type=everything&page=-2'))).toEqual({
      q: '',
      type: 'all',
      page: 1,
    });
    expect(parseReposSearch(new URLSearchParams('page=1.5')).page).toBe(1);
    expect(parseReposSearch(new URLSearchParams('type=organization')).type).toBe('all'); // removed filter, old links
  });

  it('caps q at 100 characters (the backend limit)', () => {
    expect(parseReposSearch(new URLSearchParams(`q=${'a'.repeat(150)}`)).q).toHaveLength(100);
  });
});

describe('toReposSearch', () => {
  it('leaves out the defaults', () => {
    expect(toReposSearch({ q: '', type: 'all', page: 1 })).toEqual({});
    expect(toReposSearch({ q: '', type: 'collaborator', page: 1 })).toEqual({ type: 'collaborator' });
    expect(toReposSearch({ q: 'api', type: 'owner', page: 2 })).toEqual({
      q: 'api',
      type: 'owner',
      page: '2',
    });
  });
});

describe('pageRange', () => {
  it('computes the visible range and the page buttons', () => {
    expect(pageRange(1, 20, 57)).toEqual({ from: 1, to: 20, pageCount: 3, hasPrev: false, hasNext: true });
    expect(pageRange(3, 20, 57)).toEqual({ from: 41, to: 57, pageCount: 3, hasPrev: true, hasNext: false });
  });

  it('handles an empty list', () => {
    expect(pageRange(1, 20, 0)).toEqual({ from: 0, to: 0, pageCount: 1, hasPrev: false, hasNext: false });
  });
});
