/**
 * How wide each column of a register's full table is (docs/spaces-and-registers.md section 6): no
 * column is narrower than its own heading or than its words can be read in, and when they don't all
 * fit, the table scrolls sideways with its first two columns, the entry's number and name, held.
 */

/** The narrowest a column of words is, and the entry's own name, which is read beside every other column. */
const LEAST = 120;
const NAME_LEAST = 240;
/** Beside a heading's words: the cell's own space, the mark that says which way it sorts, and a little slack for the estimate. */
const HEADING_ROOM = 44;
/** The columns that stay in view while the rest scroll. */
const HELD = 2;

export interface TableFit {
  /** The least width of each column, in order. */
  least: number[];
  /** All of them together. */
  total: number;
  /** How many columns are held while the rest scroll sideways; 0 when every column fits. */
  held: number;
}

export function tableFit(columns: readonly { width?: number; heading: number }[], room: number): TableFit {
  const least = columns.map((c, i) => Math.max(c.width ?? (i === 1 ? NAME_LEAST : LEAST), Math.ceil(c.heading) + HEADING_ROOM));
  const total = least.reduce((sum, w) => sum + w, 0);
  return { least, total, held: total > room ? Math.min(HELD, columns.length) : 0 };
}
