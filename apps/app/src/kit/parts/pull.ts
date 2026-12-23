/** Where a phone's sheet comes to rest when the finger lets go of it. */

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
