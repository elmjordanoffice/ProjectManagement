/** From one place across the window to another, counted from where a line starts. */
export interface Span {
  start: number;
  end: number;
}

/** What is wider than the room is in sight with its first words. */
const FIRST = 160;

/**
 * How far the page slides for a stop of the keyboard, from how far it `was`. The stop, and where the `name` of its row
 * starts, are where they stand on a page that hasn't moved. It stays where it is while the stop is seen, and what the row
 * is about stays in sight with it wherever the room holds both.
 */
export function asideFor(stop: Span, name: number | null, room: Span, was: number): number {
  const end = stop.end - stop.start > room.end - room.start ? stop.start + FIRST : stop.end;
  const least = Math.max(0, end - room.end);
  const most = Math.max(least, stop.start - room.start);
  const named = name === null ? most : Math.max(0, name - room.start);
  return was >= least && was <= (named < least ? most : Math.min(most, named)) ? was : least;
}
