/** What is left free over the line once it has come. */
const ROOM = 24;

interface Span {
  top: number;
  bottom: number;
}

/** How far up the page goes, as less than nothing: until the line is whole, and no further than what was pressed stays in sight. */
export const upTo = (line: Span, pressed: Span, room: Span): number => Math.min(0, Math.max(line.top - ROOM - room.top, pressed.bottom - room.bottom));
