/** An item moved to another column of the board, a sprint's or continuous flow's. */
import { limitState } from '@almodeer/domain';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { refreshFromPlan } from '../../../plan/refresh';
import type { Drawn, Kind } from '../types';

export interface ColumnInput {
  projectId: string;
  taskId: string;
  columnId: string;
}

type BoardPath = 'sprints.board' | 'flow.board';
type Column = Drawn[BoardPath]['columns'][number];

/**
 * The board with the item in its new column, where the backlog's order puts it, with both counts as they then are. A
 * column is always in that order, so nothing in it moves again under the hand once the server has answered.
 */
export function withItemIn<C extends Column>(columns: readonly C[], { taskId, columnId }: Pick<ColumnInput, 'taskId' | 'columnId'>): C[] {
  const from = columns.find((c) => c.items.some((i) => i.id === taskId));
  const to = columns.find((c) => c.id === columnId);
  if (!from || !to || from === to) return [...columns];
  const item = { ...from.items.find((i) => i.id === taskId)!, columnId, status: to.category };
  const counted = (c: C, items: C['items'], by: number): C => ({ ...c, items, count: c.count + by, holds: c.holds + by, state: limitState(c.count + by, c.limit) });
  const after = to.items.findIndex((i) => i.rank > item.rank);
  const placed = after < 0 ? [...to.items, item] : [...to.items.slice(0, after), item, ...to.items.slice(after)];
  return columns.map((c) => (c === from ? counted(c, c.items.filter((i) => i.id !== taskId), -1) : c === to ? counted(c, placed, 1) : c));
}

const itemOf = (columns: readonly Column[], id: string) => columns.flatMap((c) => c.items).find((i) => i.id === id);

const moved = <P extends BoardPath>(home: P): Kind<ColumnInput, AppRouterOutputs['sprints']['moveItem'], P> => ({
  record: ({ taskId }) => taskId,
  home,
  draw: (board, input) => ({ ...board, columns: withItemIn(board.columns, input) }),
  see: (board, { taskId }) => {
    const item = itemOf(board.columns, taskId);
    return item ? { version: item.version, set: item.columnId } : null;
  },
  send: (client, input, version) => client.sprints.moveItem.mutate({ ...input, version }),
  reached: ({ version }) => version,
  back: (board, input) => {
    const from = itemOf(board.columns, input.taskId)?.columnId;
    return from ? { ...input, columnId: from } : null;
  },
  reread: refreshFromPlan,
  refusals: (m) => m.sprints.errors,
});

export const sprintColumn = moved('sprints.board');
export const flowColumn = moved('flow.board');
