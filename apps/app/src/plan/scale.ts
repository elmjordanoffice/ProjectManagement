/** Days as numbers, so that lengths between them are sums; and how far out an exported plan is drawn. */
const DAY_MS = 86_400_000;

export type Zoom = 'weeks' | 'months' | 'quarters';

export function dayNumber(iso: string): number {
  return Math.round(Date.parse(`${iso}T00:00:00Z`) / DAY_MS);
}

export function isoOf(day: number): string {
  return new Date(day * DAY_MS).toISOString().slice(0, 10);
}
