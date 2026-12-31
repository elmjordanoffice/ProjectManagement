/**
 * How far under its place the line of time starts, from where it stood in the window on the page before. Never so far that any of it, or
 * of its words, leaves the room its card has, and never over its place, where the words of the page stand.
 */
export function comesFrom(stood: number, place: { top: number; bottom: number }, end: number): number {
  return Math.max(0, Math.min(stood - place.top, end - place.bottom));
}
