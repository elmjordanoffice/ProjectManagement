/** When a phone's two bars make room for the page, and when they come back. */

/** Points down in one go before the bar at the head goes with the finger, and points up before it comes back with it. */
const DOWN = 24;
const UP = 12;
/** They stay whole within `TOP` of the page's top, and are whole again within `END` of its end. */
const TOP = 120;
const END = 40;
/** A page is worth folding them for from this many windows. */
const LONG = 1.5;

/** Marks whatever scrolls a page for as long as the page is brought to a place, so that it isn't taken for a person's scrolling. */
export const PUT = 'data-put';

export interface Folding {
  /** How far down the page is, and how far down it could go. */
  y: number;
  end: number;
  /** Where it last turned, and which way it has gone since. */
  from: number;
  down: boolean;
  /** How much of the bar at the head is out of the window. */
  away: number;
  /** It is to come back by itself now, whatever the finger does next. */
  whole: boolean;
}

export const unfolded = (y: number, end: number): Folding => ({ y, end, from: y, down: true, away: 0, whole: true });

/**
 * After the page has moved to `y`. `height` is the bar's own, `end` how far down the page can go, `seen` how much of it is seen
 * at once. `put` says that nobody scrolled it: it is being brought back to where it was left. Nor did anybody where the page grew or
 * shrank by at least as much as it moved: something above what is read did, and the browser holds the words where they were.
 */
export function folding(was: Folding, { y: at, end, seen, height, put = false }: { y: number; end: number; seen: number; height: number; put?: boolean }): Folding {
  // A browser lets a page be pulled past its ends.
  const y = Math.min(Math.max(at, 0), Math.max(end, 0));
  // A short page, and one that was put somewhere rather than scrolled there: at its top, or back at the place it was left.
  if (put || end + seen < seen * LONG || Math.abs(y - was.y) > seen) return unfolded(y, end);
  const [moved, grew] = [y - was.y, end - was.end];
  if (moved === 0) return { ...was, end };
  if (Math.sign(moved) === Math.sign(grew) && Math.abs(moved) <= Math.abs(grew)) return { ...was, y, end, from: was.from + moved, whole: end - y < END };
  const down = moved > 0;
  const from = down === was.down ? was.from : was.y;
  const since = (place: number) => (down ? Math.max(0, place - Math.max(from + DOWN, TOP)) : -Math.max(0, from - UP - place));
  const away = Math.min(Math.max(was.away + since(y) - since(was.y), 0), height);
  return { y, end, from, down, away, whole: end - y < END };
}

/** Where the bar comes to rest once the page stands still: away, or whole. */
export const rests = ({ away, whole }: Folding, height: number): number => (!whole && away > height / 2 ? height : 0);
