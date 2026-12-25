/** What is brought up stands this far over what covers the foot of the page. */
const OVER = 16;

/** How far a page has to scroll for a part of it to stand whole between `from` and `to`. Its start is never scrolled out of sight for its end. */
export function missing({ top, bottom, from, to }: { top: number; bottom: number; from: number; to: number }): number {
  return bottom <= to ? 0 : Math.max(0, Math.min(bottom - to + OVER, top - from - OVER));
}
