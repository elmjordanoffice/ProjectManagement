import { QueryClient } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';
import { asItStood } from './asItStood';

const LIST = ['tasks'];
const ONE = ['task', 'a'];
const read = (name: string, version: number) => ({ id: 'a', name, version });
const other = { id: 'b', name: 'Training', version: 4 };

/** A page that has read two tasks, and the first of them once more by itself. */
function page() {
  const qc = new QueryClient();
  const reads = (a: ReturnType<typeof read>, b = other) => {
    qc.setQueryData(LIST, { tasks: [b, a], people: [{ id: 'p', on: [{ id: a.id, name: a.name }] }] });
    qc.setQueryData(ONE, a);
  };
  reads(read('Design', 1));
  return { qc, reads, list: () => qc.getQueryData<{ tasks: unknown[]; people: unknown[] }>(LIST)!, one: () => qc.getQueryData(ONE) };
}

describe('what was just taken back', () => {
  it('stands in every answer as it did before the change, at the version the Undo left it at, until it is read', () => {
    const { qc, reads, list, one } = page();
    const back = asItStood(qc, ['a']);
    reads(read('UX design', 2));
    const b = list().tasks[0];
    back([{ id: 'a', version: 3 }]);
    expect(one()).toEqual(read('Design', 3));
    expect(list()).toEqual({ tasks: [other, read('Design', 3)], people: [{ id: 'p', on: [{ id: 'a', name: 'Design' }] }] });
    expect(list().tasks[0]).toBe(b);
  });

  it('is as it was after the change once that is made again', () => {
    const { qc, reads, one } = page();
    const turn = asItStood(qc, ['a']);
    reads(read('UX design', 2));
    turn([{ id: 'a', version: 3 }]);
    turn([{ id: 'a', version: 4 }]);
    expect(one()).toEqual(read('UX design', 4));
    turn([{ id: 'a', version: 5 }]);
    expect(one()).toEqual(read('Design', 5));
  });

  it('is left as it was read, once it has been', () => {
    const { qc, reads, one } = page();
    const back = asItStood(qc, ['a']);
    reads(read('Somebody else’s', 6));
    back([{ id: 'a', version: 3 }]);
    expect(one()).toEqual(read('Somebody else’s', 6));
  });

  it('keeps its version where the change carries none, and is left alone where it was changed otherwise meanwhile', () => {
    const { qc, reads, one } = page();
    const back = asItStood(qc, ['a']);
    reads(read('UX design', 1));
    back([{ id: 'a' }]);
    expect(one()).toEqual(read('Design', 1));
    reads(read('UX design', 2));
    back([{ id: 'a' }]);
    expect(one()).toEqual(read('UX design', 2));
  });

  it('stands so in a row drawn from a fact of the contract, and not in those that only name that fact', () => {
    const qc = new QueryClient();
    const rows = (label: string, quotes: string[]) => qc.setQueryData(LIST, { deliverables: [{ factId: 'a', label }], proofs: quotes.map((quote) => ({ factId: 'a', quote })) });
    rows('Posters', ['one', 'two']);
    const back = asItStood(qc, ['a']);
    rows('Banners', ['three', 'four']);
    back([{ id: 'a', version: 3 }]);
    expect(qc.getQueryData(LIST)).toEqual({ deliverables: [{ factId: 'a', label: 'Posters' }], proofs: [{ factId: 'a', quote: 'three' }, { factId: 'a', quote: 'four' }] });
  });

  it('leaves the age of what was read, which is asked for again all the same', () => {
    const { qc, reads } = page();
    const back = asItStood(qc, ['a']);
    reads(read('UX design', 2));
    qc.setQueryData(ONE, read('UX design', 2), { updatedAt: 1_000 });
    back([{ id: 'a', version: 3 }]);
    expect(qc.getQueryState(ONE)).toMatchObject({ dataUpdatedAt: 1_000, isInvalidated: true });
  });
});
