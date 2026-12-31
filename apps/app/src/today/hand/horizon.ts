import { calendarDaysBetween } from '@almodeer/domain';
import { ownDay } from '@almodeer/i18n';
import type { GoLive } from '../standing';

export interface CalmDate {
  id: string;
  on: string;
  /** The other day the contract gives for the same thing. */
  or: string | null;
  name: string;
  done: boolean;
}

/** The project's own line, from its first day to its last, with today on it. */
export interface Horizon {
  first: string;
  last: string;
  /** Where the contract has go-live, or its last date, and where it lands. */
  contract: string;
  ends: string;
  /** Every date on the line, a second day the contract gives for one among them. */
  marks: { id: string; on: string; done: boolean }[];
}

const later = (a: string, b: string) => (a > b ? a : b);

/** Null where there is no line to draw: no date and no go-live, or all of it is behind today. `starts`: the project's first day, for a reader who has few of its dates. */
export function horizonOf(dates: readonly CalmDate[], goLive: GoLive | null, today: string, starts: string | null = null): Horizon | null {
  const inOrder = [...dates].sort((a, b) => a.on.localeCompare(b.on));
  const marks = inOrder.flatMap(({ id, on, or, done }) => [{ id, on, done }, ...(or ? [{ id: `${id}-or`, on: or, done }] : [])]);
  const end = marks.reduce<string | null>((most, { on }) => (most === null ? on : later(most, on)), null);
  const asked = (goLive?.is === 'lands' || goLive?.is === 'asked') && goLive.contract ? ownDay({ on: goLive.contract, off: goLive.off }) : null;
  const lands = goLive?.is === 'lands' ? goLive.on : null;
  const contract = asked ?? end ?? lands;
  if (contract === null) return null;
  const ends = lands ?? contract;
  const last = [contract, ends, end ?? ends].reduce(later);
  if (last <= today) return null;
  const first = [starts, inOrder[0]?.on].reduce<string>((least, on) => (on && on < least ? on : least), today);
  return { first, last, contract, ends, marks };
}

/** Where a day stands on the line, from 0 at its start to 1 at its end. */
export const along = ({ first, last }: Pick<Horizon, 'first' | 'last'>, on: string): number => calendarDaysBetween(first, on) / calendarDaysBetween(first, last);

interface DayLabel {
  id: string;
  words: string;
  /** From the drawing's own left edge, whichever way the language runs. */
  edge: number;
  width: number;
  align: 'start' | 'center' | 'end';
}
interface Asked {
  id: string;
  words: string;
  /** Where its day stands, from the drawing's own left edge. */
  x: number;
}

/** Between two of them, at the least. */
const AIR = 12;

/**
 * The days there is room to say under the line, those that matter most first: each stands under its own day, or where that is too
 * near an edge, at the edge. One that would run into another before it isn't said.
 */
export function labelsUnder(asked: readonly Asked[], { width, edge, rtl, widthOf }: { width: number; edge: number; rtl: boolean; widthOf: (words: string) => number }): DayLabel[] {
  const all: (DayLabel & { from: number; to: number })[] = [];
  for (const { id, words, x } of asked) {
    const wide = widthOf(words);
    const from = Math.max(edge, Math.min(width - edge - wide, x - wide / 2));
    const to = from + wide;
    if (all.some((one) => from < one.to + AIR && one.from < to + AIR)) continue;
    // At an edge the words keep to it, whatever room their letters really take.
    const [low, high] = [x - wide / 2 < edge, x + wide / 2 > width - edge];
    const box = wide + 40;
    const align = low === high ? 'center' : low === rtl ? 'end' : 'start';
    all.push({ id, words, align, from, to, width: box, edge: low === high ? from - 20 : low ? edge : width - edge - box });
  }
  return all.map(({ from: _from, to: _to, ...label }) => label);
}
