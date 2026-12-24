import { across, box, down, type Shape } from './shapes';

/** Words at a place in the drawing, which start there, end there or stand round it. */
export interface WeekWords {
  /** Which week they are about. */
  at: number;
  s: number;
  a: 'start' | 'mid' | 'end';
}

export interface WeekCountsDrawn {
  /** The line the weeks stand on. */
  foot: number;
  /** How tall a week's bar is. */
  tall: (count: number) => number;
  shapes: Shape[];
  /** The counts that have room over their bars: a count is written where it begins, not again while it stays. */
  counts: WeekWords[];
  /** The weeks that have room for their day under the line. The first and the last always do. */
  days: WeekWords[];
}

export interface WeekCountsRoom {
  width: number;
  /** The room over the tallest bar for its count. */
  over: number;
  /** How wide a week's count is in words, and its day. */
  countWidth: (week: number) => number;
  dayWidth: (week: number) => number;
}

/** A bar where the bar is the picture, and the most it stands on the page: ten of them are counted, a hundred are compared. */
const WIDE = 10;
const ONE = 16;
const MOST = 96;
const CLEAR = 6;
const MARK = 5;

/** The weeks where the count becomes another one than the week before, the first week among them. */
export function countsBegin(counts: readonly number[]): number[] {
  return counts.flatMap((count, i) => (count === counts[i - 1] ? [] : [i]));
}

/** One bar a week on one scale of whole things, from the first week to this one. A week with none has no bar and still has its place on the line. */
export function weekCounts(counts: readonly number[], { width, over, countWidth, dayWidth }: WeekCountsRoom): WeekCountsDrawn {
  const last = counts.length - 1;
  const top = Math.max(0, ...counts);
  const one = Math.min(ONE, MOST / Math.max(1, top));
  const tall = (count: number) => count * one;
  const foot = over + Math.max(ONE, tall(top));
  const wide = Math.max(1.5, Math.min(WIDE, (width / counts.length) * 0.6));
  const startOf = (week: number) => (last > 0 ? (week * (width - wide)) / last : 0);
  const bars = counts.flatMap((count, i): Shape[] => (count === 0 ? [] : [{ d: box(startOf(i), foot - tall(count), wide, tall(count), Math.min(3, wide / 2)), fill: 'risk' }]));

  const begin = countsBegin(counts);
  /** Where words so wide stand at a week, if they keep clear of what `blocked` says and of the drawing's sides. */
  const place = (week: number, words: number, blocked: (from: number, to: number) => boolean): (WeekWords & { from: number; to: number }) | null => {
    const start = startOf(week);
    const ways = [
      { a: 'mid' as const, s: start + wide / 2, from: start + wide / 2 - words / 2 },
      { a: 'start' as const, s: start, from: start },
      { a: 'end' as const, s: start + wide, from: start + wide - words },
    ];
    const way = ways.find(({ from }) => from >= -0.5 && from + words <= width + 0.5 && !blocked(from, from + words));
    return way ? { at: week, ...way, to: way.from + words } : null;
  };
  const near = (from: number, to: number, of: { from: number; to: number }) => from < of.to + CLEAR && to > of.from - CLEAR;

  // The highest counts are what the drawing is read for, and of two that are the same the later one.
  const heard = [...begin].sort((a, b) => counts[b]! - counts[a]! || b - a);
  const written: (WeekWords & { from: number; to: number })[] = [];
  for (const week of heard) {
    const higher = counts.flatMap((count, i) => (count > counts[week]! ? [{ from: startOf(i), to: startOf(i) + wide }] : []));
    const spot = place(week, countWidth(week), (from, to) => written.some((w) => near(from, to, w)) || higher.some((bar) => from < bar.to + 2 && to > bar.from - 2));
    if (spot) written.push(spot);
  }
  const dated: (WeekWords & { from: number; to: number })[] = [];
  for (const week of [...new Set([last, 0, ...heard])]) {
    const spot = place(week, dayWidth(week), (from, to) => dated.some((d) => near(from, to, d)));
    if (spot) dated.push(spot);
  }
  const inOrder = (all: readonly WeekWords[]) => all.map(({ at, s, a }) => ({ at, s, a })).sort((a, b) => a.at - b.at);
  // Of many thin bars, a mark on the line shows which one a day is about.
  const marks = dated.map(({ at }) => down(startOf(at) + wide / 2, foot, foot + MARK)).join('');
  return { foot, tall, shapes: [{ d: across(0, width, foot) + marks, line: 'planned', width: 1 }, ...bars], counts: inOrder(written), days: inOrder(dated) };
}
