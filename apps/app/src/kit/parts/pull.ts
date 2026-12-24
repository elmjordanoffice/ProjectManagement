/** What a finger does to a phone's sheet, and where it comes to rest when the finger lets go of it. */

export type Rest = 'part' | 'whole' | 'closed';

/** Points in a millisecond: faster than this, it goes on the way it was thrown. */
const THROWN = 0.8;

export interface LetGo {
  /** How much of it stands on the screen where it opened, and at its tallest. */
  part: number;
  whole: number;
  from: Exclude<Rest, 'closed'>;
  /** How much of it stands there now. */
  at: number;
  /** Down is positive. */
  speed: number;
}

export function letGo({ part, whole, from, at, speed }: LetGo): Rest {
  if (at < part * 0.75) return 'closed';
  if (speed > THROWN) return from === 'whole' && at > part ? 'part' : 'closed';
  if (speed < -THROWN) return 'whole';
  return at > (part + whole) / 2 ? 'whole' : 'part';
}

/** Points a finger goes before it is plain what it is doing. */
const PLAIN = 8;

/**
 * A finger on the body of a sheet, `dx` and `dy` from where it came down: it pulls the sheet, it scrolls what the sheet holds
 * or does something else there, or it hasn't said yet. Only from the top of what it holds does a finger going down pull.
 */
export function pulls({ dx, dy, top }: { dx: number; dy: number; /** What it stands on was at its top as it came down. */ top: boolean }): 'pull' | 'not' | 'wait' {
  if (!top || dy < 0) return 'not';
  if (Math.hypot(dx, dy) < PLAIN) return 'wait';
  return dy > Math.abs(dx) * 1.2 ? 'pull' : 'not';
}

/** How long a sheet takes to its rest, `far` points away: as fast as it was thrown, and never longer than `most`. */
export const takes = (far: number, speed: number, most: number): number => (Math.abs(speed) > THROWN ? Math.min(most, Math.abs(far / speed)) : most);
