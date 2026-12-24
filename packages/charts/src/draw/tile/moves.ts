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
  today: number;
  rows: { id: string; y: number; was: { x: number; w: number }; now: { x: number; w: number } }[];
}

/** The most rows the small drawing holds. The page behind it has them all. */
export const MOST_MOVES = 8;

const ROW = { height: 8, gap: 4.5 } as const;
/** A milestone, and a day too short to see. */
const LEAST = 5;

export function layMoveBars(rows: readonly MoveBarInput[], today: string, width: number): MoveBarsLayout {
  const shown = rows.slice(0, MOST_MOVES);
  const days = [dayNumber(today), ...shown.flatMap(({ was, now }) => [...was, ...now].map(dayNumber))];
  const [first, last] = [Math.min(...days), Math.max(...days) + 1];
  const per = width / (last - first);
  // A bar holds its last day whole.
  const bar = ([from, to]: readonly [string, string]) => {
    const w = Math.max(LEAST, (dayNumber(to) + 1 - dayNumber(from)) * per);
    return { x: round(Math.min((dayNumber(from) - first) * per, width - w)), w: round(w) };
  };
  const each = ROW.height + ROW.gap;
  return {
    height: Math.ceil(Math.max(0, shown.length * each - ROW.gap)),
    today: round((dayNumber(today) - first) * per),
    rows: shown.map(({ id, was, now }, i) => ({ id, y: round(i * each), was: bar(was), now: bar(now) })),
  };
}

export const MOVE_BAR = ROW.height;
