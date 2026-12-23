/**
 * Moving an item in the backlog's order (docs/delivery-and-agile.md section 6.2): Move up, Move down,
 * Move to the top and Move to the bottom, within the group the item is listed in, and, for a drag on a
 * pointer, to a place in that group.
 * The database gives the items listed the places they already hold, in the order listed
 * (`app.order_backlog`, `app.order_shared`), so a move names only the items that change places and
 * nothing outside them moves.
 */
import type { BacklogMove } from '@almodeer/domain';

/**
 * The items to list, in their new order, for a move of `id` among `group` (in the backlog's order);
 * null when the item is already where the move would take it.
 */
export function orderFor(group: readonly string[], id: string, move: BacklogMove): string[] | null {
  const at = group.indexOf(id);
  if (at < 0) return null;
  switch (move) {
    case 'up':
      return at === 0 ? null : [id, group[at - 1]!];
    case 'down':
      return at === group.length - 1 ? null : [group[at + 1]!, id];
    case 'top':
      return at === 0 ? null : [id, ...group.slice(0, at)];
    case 'bottom':
      return at === group.length - 1 ? null : [...group.slice(at + 1), id];
  }
}

/**
 * The items to list, in their new order, for `id` dragged to place `to` of `group` (in the backlog's
 * order): the item and those it passes; null when it would stay where it is.
 */
export function placeFor(group: readonly string[], id: string, to: number): string[] | null {
  const at = group.indexOf(id);
  if (at < 0 || to < 0 || to >= group.length || to === at) return null;
  return at < to ? [...group.slice(at + 1, to + 1), id] : [id, ...group.slice(to, at)];
}
