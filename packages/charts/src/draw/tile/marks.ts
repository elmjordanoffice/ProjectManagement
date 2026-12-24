import { clamp, round } from '../../geometry';

/** The small drawings of a tile (docs/design-system.md section 15), from plain data and a width. `x` grows from the reading side. */

/** The most stones a tile counts out. Past it nobody counts, and the same parts are drawn as one bar. */
export const MOST_STONES = 100;

/** How many counting stones stand in a row. It never follows how many there are of one kind, so two tiles count alike. */
export const stonesAcross = (count: number): number => (count <= 56 ? 14 : 20);

export interface LateTick {
  x: number;
  opacity: number;
}

const TICK = { width: 2.5, pitch: 5, closest: 3.6 } as const;

/**
 * How many days late, one tick a day, the oldest faintest, ending at the far edge so that rows compare. More days stand
 * closer; past what can be told apart it is one bar, and the words say the number.
 */
export function lateTicks(days: number, width: number): { ticks: LateTick[]; tick: number; bar: boolean } {
  const pitch = Math.min(TICK.pitch, (width - TICK.width) / Math.max(1, days - 1));
  if (days <= 0) return { ticks: [], tick: TICK.width, bar: false };
  if (pitch < TICK.closest) return { ticks: [], tick: TICK.width, bar: true };
  return {
    ticks: Array.from({ length: days }, (_, i) => ({ x: round(width - TICK.width - (days - 1 - i) * pitch), opacity: days === 1 ? 1 : round(0.35 + (0.65 * i) / (days - 1)) })),
    tick: TICK.width,
    bar: false,
  };
}

/** The least of a bar in parts that is still seen as a part. */
const SEEN = 6;

/**
 * The widths of a bar's parts. Every part that isn't nothing is seen, and what that takes is taken from the largest, so
 * the bar is as long as it is wide.
 */
export function partWidths(shares: readonly number[], width: number, gap: number): number[] {
  const there = shares.filter((share) => share > 0).length;
  const room = Math.max(0, width - gap * Math.max(0, there - 1));
  const sum = shares.reduce((all, share) => all + Math.max(0, share), 0);
  if (sum <= 0) return shares.map(() => 0);
  const raw = shares.map((share) => (share > 0 ? Math.max(SEEN, (share / sum) * room) : 0));
  const over = raw.reduce((all, w) => all + w, 0) - room;
  const largest = raw.indexOf(Math.max(...raw));
  return raw.map((w, i) => round(i === largest ? w - over : w));
}

/** A share of a track, never past its end; what there is of it is seen, however little. */
export function trackWidth(share: number, width: number): number {
  if (share <= 0 || width <= 0) return 0;
  return round(clamp(share * width, Math.min(SEEN, width), width));
}
