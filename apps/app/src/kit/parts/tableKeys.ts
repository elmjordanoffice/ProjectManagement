/** What the keyboard does in a table whose rows are one stop for it. Apart from the table, so that it can be tested. */

/** Where it stands: on a row's name, or on one of the row's cells that can be changed. */
export interface At {
  row: string;
  cell: string | null;
}

export interface Shape {
  /** Every row that is shown, in its order. */
  rows: readonly string[];
  /** The cells of a row that can be changed, in the order of their columns. */
  cells: (row: string) => readonly string[];
  rtl: boolean;
}

const NAME = null;

/**
 * Where an arrow, Home or End leads; null for any other key, and where there is nothing further on. Up and down stay in
 * their column and pass a row whose cell there can't be changed. Across, the arrows follow the page: in Arabic the left one
 * goes on. On a name Home and End are the table's ends; in a cell they are the row's, and with Ctrl or Cmd the table's.
 */
export function goesTo(key: string, at: At, { rows, cells, rtl }: Shape, far = false): At | null {
  const row = rows.indexOf(at.row);
  if (row < 0) return null;
  const holds = (id: string) => at.cell === NAME || cells(id).includes(at.cell);
  const [on, back] = rtl ? ['ArrowLeft', 'ArrowRight'] : ['ArrowRight', 'ArrowLeft'];
  const own = [NAME, ...cells(at.row)];
  const across = own.indexOf(at.cell);
  const inRow = (cell: string | null | undefined): At | null => (cell === undefined ? null : { row: at.row, cell });
  const inColumn = (id: string | undefined): At | null => (id === undefined ? null : { row: id, cell: at.cell });
  switch (key) {
    case 'ArrowDown':
      return inColumn(rows.slice(row + 1).find(holds));
    case 'ArrowUp':
      return inColumn(rows.slice(0, row).findLast(holds));
    case on:
      return inRow(own[across + 1]);
    case back:
      return across > 0 ? inRow(own[across - 1]) : null;
    case 'Home':
      return at.cell === NAME || far ? inColumn(rows.find(holds)) : inRow(NAME);
    case 'End':
      return at.cell === NAME || far ? inColumn(rows.findLast(holds)) : inRow(own.at(-1));
    default:
      return null;
  }
}

/** The cell that Tab goes on to from what is being changed, or back to: along the row, then in the next one that has any. */
export function nextCell(at: At, back: boolean, { rows, cells }: Pick<Shape, 'rows' | 'cells'>): At | null {
  const all = rows.flatMap((row) => [NAME, ...cells(row)].map((cell): At => ({ row, cell })));
  const now = all.findIndex((x) => x.row === at.row && x.cell === at.cell);
  const isCell = (x: At) => x.cell !== NAME;
  return now < 0 ? null : ((back ? all.slice(0, now).findLast(isCell) : all.slice(now + 1).find(isCell)) ?? null);
}

/** Where the keyboard goes when the row it was on is gone: to the one that came after it, or else to the last before it. */
export function afterGone(row: string, was: readonly string[], now: readonly string[]): string | null {
  const at = was.indexOf(row);
  return was.slice(at + 1).find((id) => now.includes(id)) ?? was.slice(0, Math.max(0, at)).findLast((id) => now.includes(id)) ?? null;
}

/** Every row from one to another, whichever comes first. */
export function between(from: string, to: string, rows: readonly string[]): string[] {
  const [a, b] = [rows.indexOf(from), rows.indexOf(to)];
  return a < 0 || b < 0 ? [to] : rows.slice(Math.min(a, b), Math.max(a, b) + 1);
}
