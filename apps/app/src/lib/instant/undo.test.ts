import { describe, expect, it } from 'vitest';
import { UndoHistory, type Ref, type UndoStep } from './undo';

const A = 'org-1:project-a';
const B = 'org-1:project-b';

/** A step for a change to one task that moved it from version `from` to `to`; each save adds one to the version. */
function change(id: string, from: number, to: number, log: string[] = []): UndoStep {
  return {
    before: { id, version: from },
    after: { id, version: to },
    revert: async (after: Ref | null) => {
      log.push(`undo ${after?.id}@${after?.version}`);
      return { id: after!.id, version: after!.version + 1 };
    },
    reapply: async (before: Ref | null) => {
      log.push(`redo ${before?.id}@${before?.version}`);
      return { id: before!.id, version: before!.version + 1 };
    },
  };
}

/** A step for adding a task: undoing deletes it, redoing adds it again under a new id. */
function added(id: string, log: string[], ids: string[]): UndoStep {
  return {
    before: null,
    after: { id, version: 1 },
    revert: async (after: Ref | null) => {
      log.push(`delete ${after?.id}@${after?.version}`);
      return null;
    },
    reapply: async () => {
      const again = ids.shift()!;
      log.push(`add ${again}`);
      return { id: again, version: 1 };
    },
  };
}

async function undo(history: UndoHistory, scope = A) {
  const step = history.take(scope)!;
  history.reverted(scope, step, await step.revert(step.after));
}

async function redo(history: UndoHistory, scope = A) {
  const step = history.takeRedo(scope)!;
  history.reapplied(scope, step, await step.reapply!(step.before));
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
    history.reverted(A, last, await last.revert(last.after));
    const first = history.take(A)!;
    expect(first.after).toEqual({ id: 't1', version: 4 });
    await first.revert(first.after);
    expect(log).toEqual(['undo t1@3', 'undo t1@4']);
  });

  it('leaves alone the steps for other items, and those that expect another version', async () => {
    const history = new UndoHistory();
    history.enter(A);
    history.push(A, change('t1', 1, 2));
    history.push(A, change('t2', 2, 3));
    history.push(A, change('t1', 5, 6));
    const last = history.take(A)!;
    history.reverted(A, last, await last.revert(last.after));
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

  it('redoes what was undone, newest first, each against the version the undo left', async () => {
    const history = new UndoHistory();
    history.enter(A);
    const log: string[] = [];
    history.push(A, change('t1', 1, 2, log));
    history.push(A, change('t1', 2, 3, log));
    await undo(history);
    await undo(history);
    // The first change is redone first, then the second, against the versions each save produced.
    await redo(history);
    await redo(history);
    expect(log).toEqual(['undo t1@3', 'undo t1@4', 'redo t1@5', 'redo t1@6']);
    expect(history.takeRedo(A)).toBeUndefined();
    // Both can be undone again, newest first, against the versions the redos produced.
    await undo(history);
    await undo(history);
    expect(log.slice(4)).toEqual(['undo t1@7', 'undo t1@8']);
  });

  it('a new change ends what could be redone', async () => {
    const history = new UndoHistory();
    history.enter(A);
    history.push(A, change('t1', 1, 2));
    await undo(history);
    history.push(A, change('t2', 1, 2));
    expect(history.takeRedo(A)).toBeUndefined();
  });

  it('a change that cannot be made again is not offered for redo', async () => {
    const history = new UndoHistory();
    history.enter(A);
    const { reapply: _dropped, ...once } = change('t1', 1, 2);
    history.push(A, once);
    await undo(history);
    expect(history.takeRedo(A)).toBeUndefined();
  });

  it('a task added again by a redo is reached under its new id by the changes made to it', async () => {
    const history = new UndoHistory();
    history.enter(A);
    const log: string[] = [];
    history.push(A, added('x', log, ['y']));
    history.push(A, change('x', 1, 2, log));
    await undo(history);
    await undo(history);
    await redo(history);
    await redo(history);
    expect(log).toEqual(['undo x@2', 'delete x@3', 'add y', 'redo y@1']);
    // Undoing both again deletes the task under the id it has now.
    await undo(history);
    await undo(history);
    expect(log.slice(4)).toEqual(['undo y@2', 'delete y@3']);
  });

  it('moving to another project drops what could be redone', async () => {
    const history = new UndoHistory();
    history.enter(A);
    history.push(A, change('t1', 1, 2));
    await undo(history);
    history.enter(B);
    expect(history.takeRedo(B)).toBeUndefined();
    history.enter(A);
    expect(history.takeRedo(A)).toBeUndefined();
  });
});

describe('the buttons that undo and redo', () => {
  it('hear of every change to what they can do', async () => {
    const history = new UndoHistory();
    const seen: [boolean, boolean][] = [];
    const stop = history.subscribe(() => seen.push([history.canUndo(), history.canRedo()]));
    history.enter(A);
    history.push(A, change('t', 1, 2));
    expect(seen.at(-1)).toEqual([true, false]);
    await undo(history);
    expect(seen.at(-1)).toEqual([false, true]);
    await redo(history);
    expect(seen.at(-1)).toEqual([true, false]);
    stop();
    const heard = seen.length;
    history.push(A, change('u', 1, 2));
    expect(seen).toHaveLength(heard);
  });
});

describe('a change that is drawn before the server has answered', () => {
  const drawn = (id: string): UndoStep => ({ ...change(id, 0, 0), before: null, after: null, drawn: true });

  it('keeps its step at once, and the changes before it can still be undone once it has landed and gone back', async () => {
    const history = new UndoHistory();
    const log: string[] = [];
    history.enter(A);
    history.push(A, change('t1', 1, 2, log));
    const id = history.push(A, drawn('t1'))!;
    expect(history.look(A)?.id).toBe(id);
    // It lands, taking the task from 2 to 3, and is undone, which takes it to 4.
    history.landed(id, { id: 't1', version: 2 }, { id: 't1', version: 3 });
    history.reverted(A, history.take(A)!, null);
    history.landedAgain(id, 'before', { id: 't1', version: 4 });
    // The change before it left the task at 2, and finds it now at 4.
    await undo(history);
    expect(log).toEqual(['undo t1@4']);
  });

  it('can be undone before it has landed', () => {
    const history = new UndoHistory();
    history.enter(A);
    history.push(A, change('t1', 1, 2));
    const id = history.push(A, drawn('t1'))!;
    history.reverted(A, history.take(A)!, null);
    history.landed(id, { id: 't1', version: 2 }, { id: 't1', version: 3 });
    history.landedAgain(id, 'before', { id: 't1', version: 4 });
    expect(history.look(A)?.after).toEqual({ id: 't1', version: 4 });
    // Made again, it leaves the task at 5, and whatever expected it at 3 expects it there.
    history.reapplied(A, history.takeRedo(A)!, null);
    history.landedAgain(id, 'after', { id: 't1', version: 5 });
    expect(history.look(A)).toMatchObject({ id, before: { version: 4 }, after: { version: 5 } });
  });

  it('leaves no step once it is refused, whether it was undone meanwhile or not', () => {
    const history = new UndoHistory();
    history.enter(A);
    history.drop(history.push(A, drawn('t1'))!);
    expect([history.canUndo(), history.canRedo()]).toEqual([false, false]);
    const id = history.push(A, drawn('t1'))!;
    history.reverted(A, history.take(A)!, null);
    history.drop(id);
    expect([history.canUndo(), history.canRedo()]).toEqual([false, false]);
  });
});

describe('a step', () => {
  it('takes the words that were said of it', () => {
    const history = new UndoHistory();
    history.enter(A);
    const id = history.push(A, change('t1', 1, 2))!;
    history.name(id, 'UX design is done');
    expect(history.look(A, id)?.words).toBe('UX design is done');
  });

  it('is looked at without being taken, and only in its own project', () => {
    const history = new UndoHistory();
    history.enter(A);
    history.push(A, { ...change('t1', 1, 2), page: 'schedule' });
    expect(history.look(A)?.page).toBe('schedule');
    expect(history.look(B)).toBeUndefined();
    expect(history.canUndo()).toBe(true);
  });
});
