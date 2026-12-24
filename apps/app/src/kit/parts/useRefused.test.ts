import { describe, expect, it } from 'vitest';
import type { CellChange } from './contract';
import { saidOf, withRefusal, type Refusals } from './useRefused';

const none: Refusals = new Map();
const words = { value: 'Ask for a letter.', said: 'Ask for a letter.' };

describe('what a table remembers of a change that was refused', () => {
  it('stands with its own cell, and the rows beside it are the same objects', () => {
    const one = withRefusal(none, { row: 'R4', cell: 'cause' }, words);
    const two = withRefusal(one, { row: 'R5', cell: null }, words);
    expect(two.get('R4')).toBe(one.get('R4'));
    expect(two.get('R4')).toEqual({ cause: words });
    expect(two.get('R5')).toEqual({ '': words });
  });

  it('is gone once the cell is opened or given something else, and nothing changes where there was none', () => {
    const one = withRefusal(withRefusal(none, { row: 'R4', cell: 'cause' }, words), { row: 'R4', cell: 'date' }, { value: null, said: null });
    expect(withRefusal(one, { row: 'R4', cell: 'cause' }, null).get('R4')).toEqual({ date: { value: null, said: null } });
    expect(withRefusal(withRefusal(one, { row: 'R4', cell: 'cause' }, null), { row: 'R4', cell: 'date' }, null).has('R4')).toBe(false);
    expect(withRefusal(one, { row: 'R9', cell: 'cause' }, null)).toBe(one);
  });

  it('names what was given: a day as its column writes it, and a person by their name', () => {
    const onGive = () => undefined;
    const owner: CellChange = { as: 'one', said: 'Nobody yet', ways: [{ id: 'dana', words: 'Dana Yassin', on: false }, { id: null, words: 'Nobody yet', on: true }], onGive };
    expect(saidOf(owner, 'dana', 'en')).toBe('Dana Yassin');
    expect(saidOf(owner, null, 'en')).toBe('Nobody yet');
    expect(saidOf({ as: 'day', said: '', day: null, today: '2027-03-10', onGive }, '2027-04-12', 'en')).toBe('12 Apr');
    expect(saidOf({ as: 'day', said: '', day: null, today: '2027-03-10', onGive }, null, 'en')).toBeNull();
    expect(saidOf({ as: 'words', said: 'x', onGive }, 'As typed', 'en')).toBe('As typed');
  });
});
