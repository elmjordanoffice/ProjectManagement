/** How wide the full table's columns stand in the room it gets. */

/** The least a column of words gets before the table grows past the window instead. */
const REST = 200;
/** The least the first column gets where the rest slide under it: a long word. */
const WORD = 100;
/** Before the window's edge, where the rows go on past it: only their own lines, which fade out over it. */
export const EDGE = 28;

/**
 * How far a table has slid from where it starts. In a line that runs from the right the apps count from the left all
 * the same, so there it starts at its end. `far` is the most it can slide.
 */
export function movedOn(offset: number, far: number, rtl: boolean): number {
  'worklet';
  return Math.min(Math.max(rtl ? far - offset : offset, 0), Math.max(far, 0));
}

/** The columns by what they are parts of, those beside each other together: from which to which, and the name over them. */
export function partsOver(columns: readonly { over?: string }[]): { over: string | undefined; from: number; to: number }[] {
  const parts: { over: string | undefined; from: number; to: number }[] = [];
  columns.forEach(({ over }, i) => {
    const last = parts.at(-1);
    // The first column stays where the rest slide under it, so it is never one with those beside it.
    if (last && last.from > 0 && last.over === over) last.to = i + 1;
    else parts.push({ over, from: i, to: i + 1 });
  });
  return parts;
}

const sum = (all: readonly number[]) => all.reduce((a, b) => a + b, 0);

/**
 * Words are never split to save room. Where the columns need more than there is, the table slides, and those that fit
 * whole take the room, so the window's edge falls between two columns and cuts no word. The first stays in sight while
 * the others slide, so it gives way until the next fits beside it, or until it has half the room.
 * `under` is the column that starts at the window's edge: it is `EDGE` wider, to keep its words from being cut there.
 */
export function columnWidths(columns: readonly (number | 'rest')[], room: number, scale: number): { widths: number[]; slides: boolean; under: number | null } {
  const own = columns.map((width) => (width === 'rest' ? REST : width) * scale);
  if (sum(own) > room && own.length > 1) own[0] = Math.min(own[0]!, Math.max(room - EDGE - own[1]!, room / 2, WORD * scale));
  const slides = sum(own) > room;
  const past = own.findIndex((_, i) => sum(own.slice(0, i + 1)) > room - EDGE);
  const whole = slides ? Math.max(1, past) : columns.length;
  const spare = slides && whole === 1 ? 0 : Math.max(0, (slides ? room - EDGE : room) - sum(own.slice(0, whole)));
  const rest = columns.map((width, i) => width === 'rest' && i < whole);
  const takers = rest.filter(Boolean).length;
  const widths = own.map((width, i) => {
    if (slides && i === whole) return width + EDGE;
    if (takers) return rest[i] ? width + spare / takers : width;
    return slides && i === whole - 1 ? width + spare : width;
  });
  return { widths, slides, under: slides && whole < columns.length ? whole : null };
}

/** How many columns aren't whole in sight before the window's edge, once the rows have slid by `moved`. */
export function pastEdge(widths: readonly number[], moved: number, room: number): number {
  'worklet';
  let [end, past] = [0, 0];
  for (const width of widths) {
    end += width;
    if (end > moved + room + 1) past++;
  }
  return past;
}

/** How far the rows go for the first column past the edge to stand right beside the first one, or as far as they go. */
export function nextOn(widths: readonly number[], past: number, far: number): number {
  return Math.min(far, sum(widths.slice(1, widths.length - past)));
}
