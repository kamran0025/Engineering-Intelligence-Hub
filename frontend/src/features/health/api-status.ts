export type ApiStatus =
  { state: 'checking' } | { state: 'reachable' } | { state: 'unreachable'; message: string };
