/** When a phone's card shows all of what it rests on, and when a part of it with the way to the rest. */

/** The way to the rest of it, under what is left. */
export const WAY = 44;
/** The least of a proof that can still be read, in letters of the usual size. */
const LEAST = 56;
/** The first of a proof, where the card is as tall as what is in it: its first row. */
const FIRST = 72;

export const firstOf = (scale: number) => Math.round(FIRST * scale);

export interface Measured {
  /** The proof's own height. */
  needs: number;
  /** What it has, and what cutting it had taken from that when it was measured; null where it wasn't cut. */
  has: { height: number; taken: number | null };
  /** The card is as tall as what is in it, so the proof's height is ours to give. */
  flows: boolean;
  scale: number;
}

/** Whether the proof is cut, and whether what is left of it is too little to read. A hair more than its room is a rounding. */
export function cutOf({ needs, has, flows, scale }: Measured): { cut: boolean; tooShort: boolean } {
  // Cutting off less than the way to it would take makes nothing shorter.
  if (flows) return { cut: needs > firstOf(scale) + WAY, tooShort: false };
  const cut = needs > has.height + (has.taken ?? 0) + 1;
  return { cut, tooShort: cut && has.height < LEAST * scale };
}

/** What is brought up stands this far over what covers the foot of the page. */
const OVER = 16;

/** How far a page has to scroll for a part of it to stand whole between `from` and `to`. Its start is never scrolled out of sight for its end. */
export function missing({ top, bottom, from, to }: { top: number; bottom: number; from: number; to: number }): number {
  return bottom <= to ? 0 : Math.max(0, Math.min(bottom - to + OVER, top - from - OVER));
}
