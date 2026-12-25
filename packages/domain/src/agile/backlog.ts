/**
 * The backlog (docs/delivery-and-agile.md sections 6 and 13.3): epics, stories and bugs as rows of
 * the plan, in the product owner's order. The order is held as a text key per item (`backlog_rank`,
 * collation C) that sorts between two others, so moving one item writes one row and never renumbers
 * the rest. A client's product owner orders only the items shared with their party, among the places
 * those items already hold, so an item not shared never moves (decision E53).
 */
import type { ColumnCategory, ItemKind } from './model';

/** The ways an item moves without dragging: the row's "⋯" menu and Alt with an arrow (WCAG 2.5.7). */
export const BACKLOG_MOVES = ['up', 'down', 'top', 'bottom'] as const;
export type BacklogMove = (typeof BACKLOG_MOVES)[number];

/** Items in the backlog's order: by rank, then by id so the order is the same every time. */
export function byRank<T extends { id: string; rank: string }>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => (a.rank < b.rank ? -1 : a.rank > b.rank ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/** Who may add which kind of item (section 6.2): team members add bugs, to the foot; the product owner, the team lead and the managers add any kind. */
export function kindsToAdd(who: { manager: boolean; teamLead: boolean; productOwner: boolean; teamMember: boolean }): Exclude<ItemKind, 'epic'>[] {
  if (who.manager || who.teamLead || who.productOwner) return ['story', 'bug', 'task'];
  return who.teamMember ? ['bug'] : [];
}

/** A backlog row as Plan → Backlog lists it. */
export interface BacklogRow {
  id: string;
  rank: string;
  kind: Exclude<ItemKind, 'epic'>;
  sprintId: string | null;
  category: ColumnCategory;
}

/** Plan → Backlog's groups (section 6.2): the current sprint, then the next, then "Not in a sprint", then "Done", folded. */
export interface BacklogGroups<T> {
  current: T[];
  next: T[];
  notInSprint: T[];
  done: T[];
}

/** Every item in its group, each group in the backlog's order. An item in a sprint that is neither current nor next is listed with the rest. */
export function backlogGroups<T extends BacklogRow>(items: readonly T[], sprints: { current: string | null; next: string | null }): BacklogGroups<T> {
  const out: BacklogGroups<T> = { current: [], next: [], notInSprint: [], done: [] };
  for (const item of byRank(items)) {
    if (item.category === 'done') out.done.push(item);
    else if (item.sprintId !== null && item.sprintId === sprints.current) out.current.push(item);
    else if (item.sprintId !== null && item.sprintId === sprints.next) out.next.push(item);
    else out.notInSprint.push(item);
  }
  return out;
}

/**
 * Plan → Backlog's sentence (section 6.2): how many items are not done of how many, and the first
 * release not yet delivered with its likely date when it has one. The counts are of items, whatever
 * the project estimates in.
 */
export type BacklogSentence =
  | { case: 'empty' }
  | { case: 'all_done' }
  | { case: 'open'; open: number; total: number; release: { name: string; likely: string } | null };

export function backlogSentence(items: readonly { category: ColumnCategory }[], firstRelease: { name: string; likely: string | null } | null): BacklogSentence {
  if (items.length === 0) return { case: 'empty' };
  const open = items.filter((i) => i.category !== 'done').length;
  if (open === 0) return { case: 'all_done' };
  return { case: 'open', open, total: items.length, release: firstRelease?.likely ? { name: firstRelease.name, likely: firstRelease.likely } : null };
}
