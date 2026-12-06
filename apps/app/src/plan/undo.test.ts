import { describe, expect, it } from 'vitest';
import { UndoHistory, type Ref, type UndoStep } from './undo';

const A = 'org-1:project-a';
const B = 'org-1:project-b';

/** A step for a change to one task that moved it from version `from` to `to`. */
function change(id: string, from: number, to: number, log: string[] = []): UndoStep {
  return {
    before: { id, version: from },
    after: { id, version: to },
    revert: async (after: Ref | null) => {
      log.push(`${id}@${after?.version}`);
      return { id, version: (after?.version ?? 0) + 1 };
    },
  };
}

describe('the plan’s undo history', () => {
  it('belongs to one project: moving to another project starts a new history', () => {
    const history = new UndoHistory();
    history.enter(A);
    history.push(A, change('t1', 1, 2));
    history.enter(B);
    expect(history.take(B)).toBeUndefined();
    // Coming back does not bring the old project's steps back either.
    history.enter(A);
    expect(history.take(A)).toBeUndefined();
  });

  it('does not keep a change that finished after the person moved to another project', () => {
    const history = new UndoHistory();
    history.enter(A);
    history.enter(B);
    expect(history.push(A, change('t1', 1, 2))).toBeNull();
    expect(history.take(B)).toBeUndefined();
    expect(history.take(A)).toBeUndefined();
  });

  it('a toast undoes the change it names, even when other changes came after it', () => {
    const history = new UndoHistory();
    history.enter(A);
    const first = history.push(A, change('sdd', 1, 2))!;
    history.push(A, change('wireframes', 4, 5));
    expect(history.take(A, first)?.after).toEqual({ id: 'sdd', version: 2 });
    // The later change is still there for Ctrl+Z, and the first is gone.
    expect(history.take(A)?.after).toEqual({ id: 'wireframes', version: 5 });
    expect(history.take(A, first)).toBeUndefined();
  });

  it('after an undo, earlier changes to the same task expect the version the undo produced', async () => {
    const history = new UndoHistory();
    history.enter(A);
    const log: string[] = [];
    history.push(A, change('t1', 1, 2, log));
    history.push(A, change('t1', 2, 3, log));
    const last = history.take(A)!;
    history.settle(last.before, await last.revert(last.after));
    const first = history.take(A)!;
    expect(first.after).toEqual({ id: 't1', version: 4 });
    await first.revert(first.after);
    expect(log).toEqual(['t1@3', 't1@4']);
  });

  it('leaves alone the steps for other items, and those that expect another version', async () => {
    const history = new UndoHistory();
    history.enter(A);
    history.push(A, change('t1', 1, 2));
    history.push(A, change('t2', 2, 3));
    history.push(A, change('t1', 5, 6));
    const last = history.take(A)!;
    history.settle(last.before, await last.revert(last.after));
    expect(history.take(A)?.after).toEqual({ id: 't2', version: 3 });
    expect(history.take(A)?.after).toEqual({ id: 't1', version: 2 });
  });

  it('keeps the last thirty changes', () => {
    const history = new UndoHistory();
    history.enter(A);
    for (let i = 0; i < 35; i++) history.push(A, change(`t${i}`, 1, 2));
    const left: string[] = [];
    for (let step = history.take(A); step; step = history.take(A)) left.push(step.after!.id);
    expect(left).toHaveLength(30);
    expect(left[0]).toBe('t34');
    expect(left[29]).toBe('t5');
  });
});
