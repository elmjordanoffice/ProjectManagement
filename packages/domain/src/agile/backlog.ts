/**
 * The backlog (docs/delivery-and-agile.md sections 6 and 13.3): epics, stories and bugs as rows of
 * the plan, in the product owner's order. The order is held as a text key per item (`backlog_rank`,
 * collation C) that sorts between two others, so moving one item writes one row and never renumbers
 * the rest. A client's product owner orders only the items shared with their party, among the places
 * those items already hold, so an item not shared never moves (decision E53).
 */
import type { ColumnCategory, ItemKind } from './model';

/** The digits of a rank, in the byte order collation C sorts them in. */
const DIGITS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
const ZERO = DIGITS[0]!;

/** Whether a text is a rank Almodeer writes: base-62 digits, not ending in the lowest digit. */
export function isRank(key: string): boolean {
  return key.length > 0 && [...key].every((c) => DIGITS.includes(c)) && !key.endsWith(ZERO);
}

/** A key strictly between a and b, a before b ('' is the start, null the end), as short as it can be. */
function midpoint(a: string, b: string | null): string {
  if (b !== null) {
    let n = 0;
    while ((a[n] ?? ZERO) === b[n]) n++;
    if (n > 0) return b.slice(0, n) + midpoint(a.slice(n), b.slice(n));
  }
  const low = a ? DIGITS.indexOf(a[0]!) : 0;
  const high = b !== null ? DIGITS.indexOf(b[0]!) : DIGITS.length;
  if (high - low > 1) return DIGITS[Math.round((low + high) / 2)]!;
  if (b !== null && b.length > 1) return b.slice(0, 1);
  return DIGITS[low]! + midpoint(a.slice(1), null);
}

/**
 * A rank that sorts after `before` and before `after`; null for either end. Throws when the two are
 * not in order, which would mean the backlog's order was read wrong.
 */
export function rankBetween(before: string | null, after: string | null): string {
  if (before !== null && !isRank(before)) throw new RangeError(`Not a rank: ${before}`);
  if (after !== null && !isRank(after)) throw new RangeError(`Not a rank: ${after}`);
  if (before !== null && after !== null && before >= after) throw new RangeError(`Ranks out of order: ${before}, ${after}`);
  return midpoint(before ?? '', after);
}

/** Ranks for `count` items in order, as an import or a template lays them out. */
export function ranksFor(count: number): string[] {
  const out: string[] = [];
  for (let i = 0; i < count; i++) out.push(rankBetween(out.at(-1) ?? null, null));
  return out;
}

/** The ways an item moves without dragging: the row's "⋯" menu and Alt with an arrow (WCAG 2.5.7). */
export const BACKLOG_MOVES = ['up', 'down', 'top', 'bottom'] as const;
export type BacklogMove = (typeof BACKLOG_MOVES)[number];

/** Items in the backlog's order: by rank, then by id so the order is the same every time. */
export function byRank<T extends { id: string; rank: string }>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => (a.rank < b.rank ? -1 : a.rank > b.rank ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/** The new rank of an item moved up, down, to the top or to the bottom; null when it is already there. */
export function movedRank(items: readonly { id: string; rank: string }[], id: string, move: BacklogMove): string | null {
  const ordered = byRank(items);
  const at = ordered.findIndex((i) => i.id === id);
  if (at < 0) throw new RangeError(`Not in the backlog: ${id}`);
  const rank = (i: number) => ordered[i]?.rank ?? null;
  switch (move) {
    case 'up':
      return at === 0 ? null : rankBetween(rank(at - 2), rank(at - 1));
    case 'down':
      return at === ordered.length - 1 ? null : rankBetween(rank(at + 1), rank(at + 2));
    case 'top':
      return at === 0 ? null : rankBetween(null, rank(0));
    case 'bottom':
      return at === ordered.length - 1 ? null : rankBetween(rank(ordered.length - 1), null);
  }
}

/**
 * A client's product owner's order of the shared items (`app.order_shared`): the items listed take,
 * in the new order, the same set of ranks they held, so they move only among their own places and no
 * other row changes. Throws when the list is not exactly the items given as shared.
 */
export function sharedOrder(shared: readonly { id: string; rank: string }[], order: readonly string[]): { id: string; rank: string }[] {
  const ids = new Set(shared.map((s) => s.id));
  if (order.length !== ids.size || new Set(order).size !== order.length || order.some((id) => !ids.has(id))) throw new RangeError('The order must list each shared item once');
  const ranks = byRank(shared).map((s) => s.rank);
  return order.map((id, i) => ({ id, rank: ranks[i]! })).filter((r) => shared.find((s) => s.id === r.id)!.rank !== r.rank);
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
