const dateFormat = new Intl.DateTimeFormat('en', { dateStyle: 'medium' });
const dateTimeFormat = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' });

/** `2026-12-08T10:00:00Z` → `Dec 8, 2026`. Null or invalid → `—`. */
export function formatDate(iso: string | null): string {
  const date = iso ? new Date(iso) : null;
  return date && !Number.isNaN(date.getTime()) ? dateFormat.format(date) : '—';
}

/** `2026-12-08T10:00:00Z` → `Dec 8, 2026, 10:00 AM` (local time). Null or invalid → `—`. */
export function formatDateTime(iso: string | null): string {
  const date = iso ? new Date(iso) : null;
  return date && !Number.isNaN(date.getTime()) ? dateTimeFormat.format(date) : '—';
}
