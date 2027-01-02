import { marks } from '@almodeer/tokens';
import { clamp, round } from '../../geometry';
import { stone, type StoneState } from '../marks';
import type { Shape } from '../shapes';

/** The small drawings of a tile (docs/design-system.md section 15), from plain data and a width. `x` grows from the reading side. */

/** The most stones a tile counts out. Past it nobody counts, and the same parts are drawn as one bar. */
export const MOST_STONES = 100;

/** From one counting stone to the next, as it lies. Each has the place of one that lies, so that two rows stand in columns. */
const PLACE = marks.stone.flat[0] + marks.stone.gap;
/** Counting stones grow with their tile, but never to more than this of their size. */
const LARGEST = 1.2;

/** How many counting stones stand in a row. It never follows how many there are of one kind, so two tiles count alike. A wide tile has two such rows in one. */
export function stonesAcross(count: number, width: number): number {
  const across = count <= 56 ? 14 : 20;
  return width + marks.stone.gap >= 2 * across * PLACE ? 2 * across : across;
}

/** A stone for each thing that is counted, in the order given, in rows as wide as the tile lets them be. */
export function countRows(states: readonly StoneState[], width: number): { width: number; height: number; shapes: Shape[] } {
  const across = stonesAcross(states.length, width);
  const k = Math.min(LARGEST, width / (across * PLACE - marks.stone.gap));
  const [place, tall, apart] = [PLACE * k, marks.stone.upright[1] * k, marks.stone.gap * k];
  const rows = Math.ceil(states.length / across);
  return {
    width: Math.ceil(round(Math.min(states.length, across) * place - apart)),
    height: Math.ceil(round(rows * (tall + apart) - apart)),
    shapes: states.map((state, i) => stone(state, (i % across) * place + (marks.stone.flat[0] * k) / 2, Math.floor(i / across) * (tall + apart) + tall, k)),
  };
}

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

const WAITS = { stone: 8, gap: 3, closest: 4 } as const;

/**
 * One small stone for each task that waits, in the reading direction. `most` is the most of any row on the page, so that
 * rows are told apart by their length before their number is read. More of them stand closer; past what can be told apart
 * each row is one bar, as long as its share of the longest.
 */
export function waitStones(count: number, most: number, width: number): { xs: number[]; stone: number; length: number; bar: boolean } {
  const pitch = Math.min(WAITS.stone + WAITS.gap, width / Math.max(1, most));
  if (count <= 0) return { xs: [], stone: 0, length: 0, bar: false };
  if (pitch < WAITS.closest) return { xs: [], stone: 0, length: round(Math.max(SEEN, count * pitch)), bar: true };
  const stone = round((pitch * WAITS.stone) / (WAITS.stone + WAITS.gap));
  return { xs: Array.from({ length: count }, (_, i) => round(i * pitch)), stone, length: round((count - 1) * pitch + stone), bar: false };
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
