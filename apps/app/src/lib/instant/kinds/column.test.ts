import { describe, expect, it } from 'vitest';
import type { Drawn } from '../types';
import { sprintColumn, withItemIn } from './column';

type Board = Drawn['sprints.board'];
const column = (id: string, category: 'not_started' | 'in_progress' | 'done', limit: number | null, ids: string[]) =>
  ({ id, category, limit, name: null, preset: null, version: 1, count: ids.length, holds: ids.length, state: 'none', items: ids.map((item) => ({ id: item, columnId: id, status: category, version: 4 })) }) as unknown as Board['columns'][number];
const board = () => ({ columns: [column('todo', 'not_started', null, ['a', 'b']), column('doing', 'in_progress', 1, ['c']), column('done', 'done', null, [])] }) as unknown as Board;

describe('an item moved on the board, drawn before the server has answered', () => {
  it('stands last in its new column, in what that column holds, and both counts follow', () => {
    const [todo, doing] = withItemIn(board().columns, { taskId: 'a', columnId: 'doing' });
    expect([todo!.items.map((i) => i.id), todo!.count]).toEqual([['b'], 1]);
    expect([doing!.items.map((i) => i.id), doing!.count, doing!.state]).toEqual([['c', 'a'], 2, 'over']);
    expect(doing!.items[1]).toMatchObject({ columnId: 'doing', status: 'in_progress', version: 4 });
  });

  it('goes nowhere when it is let go over its own column, or over none that is there', () => {
    expect(withItemIn(board().columns, { taskId: 'a', columnId: 'todo' })).toEqual(board().columns);
    expect(withItemIn(board().columns, { taskId: 'a', columnId: 'gone' })).toEqual(board().columns);
  });

  it('is put back in the column it came from', () => {
    const input = { projectId: 'p', taskId: 'a', columnId: 'done' };
    expect(sprintColumn.back(board(), input)).toEqual({ ...input, columnId: 'todo' });
    expect(sprintColumn.see(board(), input)).toEqual({ version: 4, set: 'todo' });
    expect(sprintColumn.see(sprintColumn.draw(board(), input), input)).toEqual({ version: 4, set: 'done' });
  });
});
