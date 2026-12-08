import { formatDate, formatDateTime } from './format';

describe('formatDate / formatDateTime', () => {
  it('formats ISO dates', () => {
    expect(formatDate('2026-12-08T12:00:00.000Z')).toBe('Dec 8, 2026');
    expect(formatDateTime('2026-12-08T12:00:00.000Z')).toMatch(/^Dec 8, 2026, \d{1,2}:\d{2}\s?[AP]M$/);
  });

  it('shows a dash for null or invalid values', () => {
    expect(formatDate(null)).toBe('—');
    expect(formatDateTime('not a date')).toBe('—');
  });
});
