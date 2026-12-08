const UNIT_SECONDS = { s: 1, m: 60, h: 3600, d: 86_400 } as const;

/** Parses a TTL such as `900s`, `15m`, `12h` or `7d` into seconds. Returns null when the format is invalid. */
export function parseDurationSeconds(value: string): number | null {
  const match = /^(\d+)([smhd])$/.exec(value.trim());
  if (!match) return null;
  const amount = Number(match[1]);
  if (amount <= 0) return null;
  return amount * UNIT_SECONDS[match[2] as keyof typeof UNIT_SECONDS];
}
