import { describe, expect, it } from 'vitest';
import { afterGone, between, goesTo, nextCell, type At, type Shape } from './tableKeys';

const CELLS: Record<string, readonly string[]> = { r1: ['owner', 'response', 'cause'], r2: ['owner', 'response', 'cause'], a1: ['owner'], i1: ['owner', 'response'], draft: [] };
const table = (rtl = false): Shape => ({ rows: ['r1', 'r2', 'a1', 'i1', 'draft'], cells: (row) => CELLS[row]!, rtl });
const name = (row: string): At => ({ row, cell: null });

describe('the keys of a table', () => {
  it('go down and up its names, and stay at its ends', () => {
    expect(goesTo('ArrowDown', name('r1'), table())).toEqual(name('r2'));
    expect(goesTo('ArrowUp', name('r2'), table())).toEqual(name('r1'));
    expect(goesTo('ArrowUp', name('r1'), table())).toBeNull();
    expect(goesTo('ArrowDown', name('draft'), table())).toBeNull();
    expect(goesTo('End', name('r1'), table())).toEqual(name('draft'));
    expect(goesTo('Home', name('i1'), table())).toEqual(name('r1'));
  });

  it('go along the cells that can be changed, the way the page is read, and back to the name', () => {
    for (const [rtl, on, back] of [[false, 'ArrowRight', 'ArrowLeft'], [true, 'ArrowLeft', 'ArrowRight']] as const) {
      const shape = table(rtl);
      expect(goesTo(on, name('r1'), shape)).toEqual({ row: 'r1', cell: 'owner' });
      expect(goesTo(on, { row: 'r1', cell: 'owner' }, shape)).toEqual({ row: 'r1', cell: 'response' });
      expect(goesTo(back, { row: 'r1', cell: 'owner' }, shape)).toEqual(name('r1'));
      expect(goesTo(back, name('r1'), shape)).toBeNull();
      expect(goesTo(on, { row: 'r1', cell: 'cause' }, shape)).toBeNull();
      expect(goesTo(on, name('draft'), shape)).toBeNull();
    }
  });

  it('stay in their column, past a row that has nothing to change there', () => {
    expect(goesTo('ArrowDown', { row: 'r2', cell: 'response' }, table())).toEqual({ row: 'i1', cell: 'response' });
    expect(goesTo('ArrowUp', { row: 'i1', cell: 'response' }, table())).toEqual({ row: 'r2', cell: 'response' });
    expect(goesTo('ArrowDown', { row: 'r2', cell: 'cause' }, table())).toBeNull();
  });

  it('take Home and End to the ends of a row from inside it, and with Ctrl to the ends of the column', () => {
    const at = { row: 'r2', cell: 'response' };
    expect(goesTo('Home', at, table())).toEqual(name('r2'));
    expect(goesTo('End', at, table())).toEqual({ row: 'r2', cell: 'cause' });
    expect(goesTo('Home', at, table(), true)).toEqual({ row: 'r1', cell: 'response' });
    expect(goesTo('End', at, table(), true)).toEqual({ row: 'i1', cell: 'response' });
  });

  it('leave every other key alone, and a row that is gone', () => {
    expect(goesTo('a', name('r1'), table())).toBeNull();
    expect(goesTo('ArrowDown', name('gone'), table())).toBeNull();
  });

  it('go from one cell being changed to the next, over the ends of the rows', () => {
    expect(nextCell({ row: 'r1', cell: 'owner' }, false, table())).toEqual({ row: 'r1', cell: 'response' });
    expect(nextCell({ row: 'r1', cell: 'cause' }, false, table())).toEqual({ row: 'r2', cell: 'owner' });
    expect(nextCell({ row: 'a1', cell: 'owner' }, true, table())).toEqual({ row: 'r2', cell: 'cause' });
    expect(nextCell({ row: 'i1', cell: 'response' }, false, table())).toBeNull();
    expect(nextCell({ row: 'r1', cell: 'owner' }, true, table())).toBeNull();
    // A name that was changed goes on to the first cell of its own row.
    expect(nextCell(name('r2'), false, table())).toEqual({ row: 'r2', cell: 'owner' });
    expect(nextCell(name('r2'), true, table())).toEqual({ row: 'r1', cell: 'cause' });
  });

  it('come to the row after one that is gone, or to the last where none comes after it', () => {
    const was = table().rows;
    expect(afterGone('r2', was, ['r1', 'a1', 'i1'])).toBe('a1');
    expect(afterGone('r2', was, ['r1', 'i1'])).toBe('i1');
    expect(afterGone('draft', was, ['r1', 'r2'])).toBe('r2');
    expect(afterGone('r1', was, [])).toBeNull();
  });

  it('stretch over every row between two, either way', () => {
    expect(between('r2', 'i1', table().rows)).toEqual(['r2', 'a1', 'i1']);
    expect(between('i1', 'r2', table().rows)).toEqual(['r2', 'a1', 'i1']);
    expect(between('gone', 'r2', table().rows)).toEqual(['r2']);
  });
});
