/**
 * An item's history (docs/delivery-and-agile.md sections 6.1 and 21): `item_state` gains a row, by a
 * trigger, on every change of an item's sprint, release, column, status or estimate, with the
 * project's day and the moment it was recorded. The charts are drawn from it, so they show what
 * happened and never what someone later typed. Nothing here names a person.
 */
import type { ColumnCategory } from './model';

/** A backlog item as it stood after one change: the full state, not the change. */
export interface ItemStateRow {
  itemId: string;
  /** The project's day the change was made on. */
  on: string;
  /** When it was recorded, as an ISO timestamp: orders the changes of one day, and against a sprint's start and close. */
  at: string;
  sprintId: string | null;
  releaseId: string | null;
  /** The category of its board column. */
  category: ColumnCategory;
  /** Its board column, which continuous flow counts by (section 14.2); absent where only the category matters. */
  columnId?: string | null;
  estimateTenths: number | null;
  /**
   * The first row of an item brought in from Jira (section 16), dated the day Jira says it was done. It
   * says where the item stood, never that it was finished here: Jira's history is not the team's pace.
   */
  fromJira?: boolean;
}

const time = (at: string) => Date.parse(at);

/** The rows in the order they were recorded; rows of the same moment keep the order given. */
export function inOrder(rows: readonly ItemStateRow[]): ItemStateRow[] {
  return rows.map((r, i) => ({ r, i })).sort((a, b) => time(a.r.at) - time(b.r.at) || a.i - b.i).map(({ r }) => r);
}

/** Each item's latest state among the rows that pass, by recorded order. */
function latest(rows: readonly ItemStateRow[], keep: (r: ItemStateRow) => boolean): Map<string, ItemStateRow> {
  const out = new Map<string, ItemStateRow>();
  for (const r of inOrder(rows)) if (keep(r)) out.set(r.itemId, r);
  return out;
}

/** Every item as it stood at a moment, the changes recorded at that moment included: a sprint's start. */
export const statesAt = (rows: readonly ItemStateRow[], at: string): Map<string, ItemStateRow> => latest(rows, (r) => time(r.at) <= time(at));

/** Every item as it stood just before a moment: a sprint as it stood when it was closed, before its unfinished items moved on. */
export const statesBefore = (rows: readonly ItemStateRow[], at: string): Map<string, ItemStateRow> => latest(rows, (r) => time(r.at) < time(at));

/** Every item as it stood at the end of a day of the project. */
export const statesAtEndOf = (rows: readonly ItemStateRow[], day: string): Map<string, ItemStateRow> => latest(rows, (r) => r.on <= day);

/** Every item as it stands now. */
export const statesNow = (rows: readonly ItemStateRow[]): Map<string, ItemStateRow> => latest(rows, () => true);

/** The items in a sprint among some states, done or not. */
export function inSprint(states: ReadonlyMap<string, ItemStateRow>, sprintId: string): ItemStateRow[] {
  return [...states.values()].filter((s) => s.sprintId === sprintId);
}
