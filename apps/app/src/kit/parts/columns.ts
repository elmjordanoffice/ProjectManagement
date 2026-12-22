/** How wide the full table's columns stand in the room it gets. */

/** The least a column of words gets before the table grows past the window instead. */
const REST = 200;
/** Before the window's edge, where the rows go on under it: only their own lines. */
const EDGE = 28;

const sum = (all: readonly number[]) => all.reduce((a, b) => a + b, 0);

/**
 * Words are never split to save room. Where the columns need more than there is, the table slides, and those that fit
 * whole take the room, so the window's edge falls between two columns and cuts no word.
 */
export function columnWidths(columns: readonly (number | 'rest')[], room: number, scale: number): { widths: number[]; slides: boolean } {
  const own = columns.map((width) => (width === 'rest' ? REST : width) * scale);
  const slides = sum(own) > room;
  const past = own.findIndex((_, i) => sum(own.slice(0, i + 1)) > room - EDGE);
  const whole = slides ? Math.max(1, past) : columns.length;
  const spare = Math.max(0, (slides ? room - EDGE : room) - sum(own.slice(0, whole)));
  const rest = columns.map((width, i) => width === 'rest' && i < whole);
  const takers = rest.filter(Boolean).length;
  const widths = own.map((width, i) => {
    if (slides && i === whole) return width + EDGE;
    if (takers) return rest[i] ? width + spare / takers : width;
    return slides && i === whole - 1 ? width + spare : width;
  });
  return { widths, slides };
}
