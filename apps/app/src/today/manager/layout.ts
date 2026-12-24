import type { Matter } from '@almodeer/domain';
import { isNear } from './leading';

/** As many kinds of undated work as the tile shows; the rest are behind its button. */
const KINDS = 4;

/** What the tile of undated work shows of it. One kind more takes the place of the button to it, so nothing is ever alone behind that. */
export const kindsShown = <T>(rows: readonly T[]): readonly T[] => (rows.length > KINDS + 1 ? rows.slice(0, KINDS) : rows);

/** A page has nine tiles at the most: how the project stands takes three, and what can wait two. */
const MOST = 9;
/** The first group, whatever else the page has. */
const FIRST = 4;

export interface FirstGroup {
  /** Each in a tile of its own, in the page's order. */
  own: Matter[];
  /** The rest in one tile, one in front of the other, when they are more than the group has room for. What has a day on it is in front. */
  stacked: Matter[];
}

/** What is drawn, or asks several things at once, has a tile of its own before what one press answers. */
const DRAWN: readonly Matter['kind'][] = ['chain', 'late', 'replan'];

/**
 * What needs the person after the lead and the client's questions, a tile each, in the list's order. What there is no
 * room for stands in one tile together. A day that has passed, or an answer due within the week, is in sight before what
 * can be done any day.
 */
export function firstGroup(rest: readonly Matter[], taken: number, today: string): FirstGroup {
  // The pile always has its place, whatever stands before it.
  const room = Math.max(1, FIRST - taken);
  if (rest.length <= room) return { own: [...rest], stacked: [] };
  const drawn = rest.filter((m) => DRAWN.includes(m.kind)).slice(0, room - 1);
  const presses = (m: Matter) => m.state === 'late' || isNear(m, today);
  const others = rest.filter((m) => !drawn.includes(m)).sort((a, b) => Number(presses(b)) - Number(presses(a)));
  const beside = room - 1 - drawn.length;
  const own = new Set([...drawn, ...others.slice(0, beside)]);
  return { own: rest.filter((m) => own.has(m)), stacked: others.slice(beside) };
}

interface Calm {
  /** The next date the contract asks for. */
  date: boolean;
  /** What is under way, or can begin. */
  goesOn: boolean;
}

/** What a day with nothing late has room for beside its other tiles: the next date first, then what goes on. */
export function quietRoom(tiles: number, there: Calm): Calm {
  const date = there.date && tiles < MOST;
  return { date, goesOn: there.goesOn && tiles + Number(date) < MOST };
}
