import { round } from '../../geometry';
import { dayNumber } from '../../time';

/** Tasks before and after they are moved: a pale bar where each stood, a strong one where it goes. */

export interface MoveBarInput {
  id: string;
  /** Its first and last day, as planned and as moved. A milestone's two are the same day. */
  was: readonly [from: string, to: string];
  now: readonly [from: string, to: string];
}

export interface MoveBarsLayout {
  height: number;
  /** How thick each bar is. */
  bar: number;
  today: number;
  rows: { id: string; y: number; was: { x: number; w: number }; now: { x: number; w: number } }[];
}

/** The most rows the drawing holds. The page behind it has them all. */
export const MOST_MOVES = 8;

/** A row where there is little room, and as far as one grows: past it a few tasks would look like blocks. One or two stand in the room of `few`, or their bars would be lines. */
const ROW = { each: 10, few: 22, most: 44, bar: 0.64, thickest: 14 } as const;
/** A milestone, and a day too short to see. */
const LEAST = 5;

/** The least height those tasks are drawn in. */
export const moveBarsHeight = (rows: number): number => (rows ? Math.max(ROW.few, Math.min(rows, MOST_MOVES) * ROW.each) : 0);

/** The names of the two bars stand at least this far from today's word. */
const APART = 20;

/**
 * Over the bars is one line: today's word, over today's line as far as the edges let it be, and the names of the two bars at
 * the far side of it. Where that line hasn't the room for both, the names stand under the bars.
 */
export function layMoveHead({ width, today, word, names }: { width: number; today: number; /** How wide its words are. */ word: number; names: number }): { word: number; names: 'end' | 'start' | 'under' } {
  const at = Math.max(0, Math.min(width - word, today - word / 2));
  return { word: round(at), names: at + word + APART + names <= width ? 'end' : names + APART <= at ? 'start' : 'under' };
}

/** Its rows share the height there is, and stand in the middle of what they can't fill. */
export function layMoveBars(rows: readonly MoveBarInput[], today: string, width: number, room = 0): MoveBarsLayout {
  const shown = rows.slice(0, MOST_MOVES);
  const days = [dayNumber(today), ...shown.flatMap(({ was, now }) => [...was, ...now].map(dayNumber))];
  const [first, last] = [Math.min(...days), Math.max(...days) + 1];
  const per = width / (last - first);
  const height = Math.max(room, moveBarsHeight(shown.length));
  const each = shown.length ? Math.min(ROW.most, height / shown.length) : 0;
  const thick = Math.min(ROW.thickest, round(each * ROW.bar));
  const top = (height - each * shown.length + each - thick) / 2;
  // A bar holds its last day whole.
  const bar = ([from, to]: readonly [string, string]) => {
    const w = Math.max(LEAST, (dayNumber(to) + 1 - dayNumber(from)) * per);
    return { x: round(Math.min((dayNumber(from) - first) * per, width - w)), w: round(w) };
  };
  return {
    height,
    bar: thick,
    today: round((dayNumber(today) - first) * per),
    rows: shown.map(({ id, was, now }, i) => ({ id, y: round(top + i * each), was: bar(was), now: bar(now) })),
  };
}
