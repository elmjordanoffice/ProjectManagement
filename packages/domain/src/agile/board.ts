/**
 * The board, its columns and limits (docs/delivery-and-agile.md section 9; decision E51). Two to
 * eight columns, the first in category `not_started`, the last in `done`, one of each category. A
 * limit is the most items a column should hold at once; it is soft, as in Jira and Azure Boards:
 * moving an item into a full column asks once, and nothing is ever refused. A column over its limit
 * says so in words and amber, and counts in the resources ring, never against a person.
 */
import type { ColumnCategory } from './model';

/** A board column as the team lead sets it. */
export interface BoardColumn {
  id: string;
  name: string;
  category: ColumnCategory;
  /** 1 to 99, or none. */
  limit: number | null;
}

export const BOARD_LIMITS = { minColumns: 2, maxColumns: 8, name: 40, minLimit: 1, maxLimit: 99 } as const;

/** The default columns, from the templates: their names are nouns of the work, so the Arabic needs no agreement with an item's gender. */
export const DEFAULT_COLUMNS: readonly { key: 'to_do' | 'in_progress' | 'in_review' | 'done'; category: ColumnCategory }[] = [
  { key: 'to_do', category: 'not_started' },
  { key: 'in_progress', category: 'in_progress' },
  { key: 'in_review', category: 'in_progress' },
  { key: 'done', category: 'done' },
];

/** Why a set of columns is refused, as `board_column`'s trigger refuses it. */
export type ColumnsProblem = 'too_few' | 'too_many' | 'first_not_started' | 'last_not_done' | 'missing_category' | 'name' | 'limit';

/** The problems with a set of columns in order, or none. */
export function columnsProblems(columns: readonly BoardColumn[]): ColumnsProblem[] {
  const out: ColumnsProblem[] = [];
  if (columns.length < BOARD_LIMITS.minColumns) out.push('too_few');
  if (columns.length > BOARD_LIMITS.maxColumns) out.push('too_many');
  if (columns.length > 0 && columns[0]!.category !== 'not_started') out.push('first_not_started');
  if (columns.length > 0 && columns.at(-1)!.category !== 'done') out.push('last_not_done');
  if (!(['not_started', 'in_progress', 'done'] as const).every((c) => columns.some((col) => col.category === c))) out.push('missing_category');
  if (columns.some((c) => c.name.trim().length === 0 || c.name.length > BOARD_LIMITS.name)) out.push('name');
  if (columns.some((c) => c.limit !== null && (!Number.isInteger(c.limit) || c.limit < BOARD_LIMITS.minLimit || c.limit > BOARD_LIMITS.maxLimit))) out.push('limit');
  return out;
}

/**
 * A column's count against its limit: "Over its limit: 4 of 3" with the amber edge, "At its limit:
 * 3 of 3" and "2 of 3" neutral, or no limit. The count holds every item in the column, sub-tasks left
 * out, so a story with three sub-tasks counts once.
 */
export type LimitState = 'none' | 'under' | 'at' | 'over';

export function limitState(count: number, limit: number | null): LimitState {
  if (limit === null) return 'none';
  return count > limit ? 'over' : count === limit ? 'at' : 'under';
}

/** Moving an item into a column: whether to ask first, once, because the column is already at or past its limit. Nothing is ever refused. */
export function moveAsks(target: Pick<BoardColumn, 'limit'>, countBefore: number): boolean {
  return target.limit !== null && countBefore >= target.limit;
}

/** What moving an item to a column sets on its task, as the Tasks board does: the column's category as its status, 100% in done and 0% in not started. */
export function moveSets(category: ColumnCategory, percentComplete: number): { status: ColumnCategory; percentComplete: number } {
  return { status: category, percentComplete: category === 'done' ? 100 : category === 'not_started' ? 0 : percentComplete };
}

/** Where a returned item goes (section 8.2): the first column whose category is `in_progress`. */
export function returnColumn(columns: readonly BoardColumn[]): BoardColumn | null {
  return columns.find((c) => c.category === 'in_progress') ?? null;
}

/** The column the phone's board opens on (section 9.3): the first `in_progress` column holding anything, otherwise the first column. */
export function openingColumn(columns: readonly BoardColumn[], counts: ReadonlyMap<string, number>): BoardColumn | null {
  return columns.find((c) => c.category === 'in_progress' && (counts.get(c.id) ?? 0) > 0) ?? columns[0] ?? null;
}

/** Columns a column's items can move to when it is removed: the others of the same category. */
export function columnsToMoveTo(columns: readonly BoardColumn[], removing: string): BoardColumn[] {
  const gone = columns.find((c) => c.id === removing);
  return gone ? columns.filter((c) => c.id !== removing && c.category === gone.category) : [];
}

/** The board's columns over their limit, for the resources ring (section 17.4); null when no column has a limit. */
export function columnsOverLimit(columns: readonly BoardColumn[], counts: ReadonlyMap<string, number>): { id: string; name: string; count: number; limit: number }[] | null {
  if (!columns.some((c) => c.limit !== null)) return null;
  return columns.filter((c) => limitState(counts.get(c.id) ?? 0, c.limit) === 'over').map((c) => ({ id: c.id, name: c.name, count: counts.get(c.id) ?? 0, limit: c.limit! }));
}
