/** The two days the contract gives for a line of a plan, for as long as the line still holds one of them: a day somebody typed in their place is theirs. */
import type { PlanMark, TableRow } from '@almodeer/domain';

export type TwoDays = Extract<PlanMark, { kind: 'two_dates' }>;

export function twoDays(marks: readonly PlanMark[], section: string, row: TableRow, column: string): TwoDays | null {
  const said = marks.find((m): m is TwoDays => m.kind === 'two_dates' && m.section === section && m.entryId === row.id && m.column === column);
  const now = (row.cells[column] ?? '').trim();
  return said && (now === said.due || now === said.other.date) ? said : null;
}
