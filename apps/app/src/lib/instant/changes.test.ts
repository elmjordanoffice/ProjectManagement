import { beforeEach, describe, expect, it, vi } from 'vitest';
import { goesAgain } from '../felt';
import { changesGoing, goes } from '../heard';
import { Changes, type Around } from './changes';
import type { AnyKind, Kind } from './types';

vi.useFakeTimers();

interface Task {
  status: string;
  name: string;
  version: number;
}

/** A pretend server that takes 20 ms to save and 10 ms to answer, and an app that keeps its last answer. */
function world() {
  const server = { task: { status: 'not_started', name: 'a', version: 1 } as Task, sent: 0, reads: 0, silent: false, refuses: null as string | null, unreadable: false, hows: [] as unknown[] };
  const app = { answer: { ...server.task }, lost: 0 };
  const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
  const read = async () => {
    server.reads++;
    const was = { ...server.task };
    await wait(10);
    if (server.unreadable) throw new Error('no answer');
    app.answer = was;
  };
  type Input = Partial<Pick<Task, 'status' | 'name'>>;
  const kind = {
    record: () => 'task',
    home: 'plan.get',
    draw: (task: Task, input: Input) => ({ ...task, ...input }),
    see: (task: Task, input: Input) => ({ version: task.version, set: Object.fromEntries(Object.keys(input).map((key) => [key, task[key as 'name']])) }),
    send: async (_: unknown, input: Input, version: number, how: unknown) => {
      server.sent++;
      server.hows.push(how);
      await wait(20);
      if (server.silent) throw new Error('no answer');
      if (server.refuses) throw new Error(server.refuses);
      if (version !== server.task.version) throw new Error('changedElsewhere');
      server.task = { ...server.task, ...input, version: version + 1 };
      return { version: version + 1 };
    },
    reached: (out: { version: number }) => out.version,
    back: (task: Task, input: Input) => Object.fromEntries(Object.keys(input).map((key) => [key, task[key as 'name']])),
    reread: read,
    refusals: () => ({}),
  } as unknown as Kind<Input, { version: number }>;
  const around = {
    client: null,
    answer: () => app.answer,
    fresh: async () => {
      await read();
      return kind.see(app.answer as never, { status: '' });
    },
    changed: (error: unknown) => (error as Error).message === 'changedElsewhere',
    lost: () => (app.lost += 1),
    reread: (kinds: ReadonlySet<AnyKind>) => Promise.all([...kinds].map(() => read())),
    goes,
  } as unknown as Around;
  const changes = new Changes(around);
  const shown = () => changes.draw('plan.get', app.answer as never) as unknown as Task;
  return { server, app, kind, changes, shown, press: (input: Input) => changes.make(kind, input, app.answer.version) };
}

let w: ReturnType<typeof world>;
beforeEach(() => {
  w = world();
});
const over = () => vi.advanceTimersByTimeAsync(500);

describe('a change of one’s own', () => {
  it('is drawn in the press itself, and never flashes back while it lands and is read again', async () => {
    const seen: string[] = [];
    w.changes.subscribe(() => seen.push(w.shown().status));
    w.press({ status: 'done' });
    expect(w.shown().status).toBe('done');
    await over();
    expect(new Set(seen)).toEqual(new Set(['done']));
    expect([w.server.task.status, w.server.reads, w.changes.all()]).toEqual(['done', 1, []]);
  });

  it('draws no version ahead, or the person’s own row would read as somebody else’s change', () => {
    w.press({ status: 'done' });
    expect(w.shown().version).toBe(1);
  });

  it('stays drawn over an answer that was already on its way when it was pressed', async () => {
    w.press({ status: 'done' });
    await vi.advanceTimersByTimeAsync(5);
    w.app.answer = { status: 'not_started', name: 'a', version: 1 };
    expect(w.shown().status).toBe('done');
    await over();
    expect(w.shown().status).toBe('done');
  });

  it('gives way to a later change of somebody else’s once an answer shows both', async () => {
    w.press({ status: 'done' });
    await vi.advanceTimersByTimeAsync(20);
    w.app.answer = { status: 'in_progress', name: 'a', version: 3 };
    expect(w.shown().status).toBe('in_progress');
  });

  it('stays drawn when reading again fails, and is let go of by the next answer that shows it', async () => {
    w.server.unreadable = true;
    w.press({ status: 'done' });
    await over();
    expect([w.app.answer.status, w.shown().status]).toEqual(['not_started', 'done']);
    w.app.answer = { ...w.server.task };
    w.changes.make(w.kind, { name: 'b' }, 2);
    w.server.unreadable = false;
    await over();
    expect([w.shown(), w.changes.all()]).toEqual([{ status: 'done', name: 'b', version: 3 }, []]);
  });
});

describe('several presses on one record', () => {
  it('made at once are drawn as the last, and go as at most two requests and one read', async () => {
    const states = Array.from({ length: 10 }, (_, i) => (i % 2 ? 'not_started' : 'done'));
    const made = states.map((status) => w.press({ status }));
    expect(w.shown().status).toBe('not_started');
    await over();
    expect([w.server.sent, w.server.reads, w.server.task.status, w.shown().status]).toEqual([1, 1, 'not_started', 'not_started']);
    expect((await made[0]!.done).standing).toBe('replaced');
  });

  it('spread out while the first is on its way go as two', async () => {
    w.press({ status: 'done' });
    for (let i = 0; i < 9; i++) {
      await vi.advanceTimersByTimeAsync(1);
      w.press({ status: i % 2 ? 'done' : 'not_started' });
    }
    await over();
    expect([w.server.sent, w.server.reads, w.server.task]).toEqual([2, 1, { status: 'not_started', name: 'a', version: 3 }]);
  });

  it('that set different things all go', async () => {
    w.press({ status: 'done' });
    await vi.advanceTimersByTimeAsync(1);
    w.press({ name: 'b' });
    w.press({ status: 'in_progress' });
    await over();
    expect([w.server.sent, w.server.task]).toEqual([3, { status: 'in_progress', name: 'b', version: 4 }]);
  });
});

describe('two people', () => {
  it('when somebody changed something beside it, it goes once more without a word', async () => {
    w.server.task = { ...w.server.task, name: 'theirs', version: 2 };
    const made = w.press({ status: 'done' });
    await over();
    expect((await made.done).standing).toBe('saved');
    expect(w.shown()).toEqual({ status: 'done', name: 'theirs', version: 3 });
    expect([w.server.hows, w.app.lost]).toEqual([[goesAgain, undefined], 0]);
  });

  it('when somebody changed the same thing, theirs stands and is in view', async () => {
    w.server.task = { ...w.server.task, status: 'in_progress', version: 2 };
    const made = w.press({ status: 'done' });
    await over();
    expect((await made.done).standing).toBe('refused');
    expect([w.shown().status, w.server.task.status, w.server.sent, w.app.lost]).toEqual(['in_progress', 'in_progress', 1, 1]);
  });

  it('when a field was opened before somebody changed the same thing, theirs stands though it is on screen by then', async () => {
    w.server.task = { ...w.server.task, status: 'in_progress', version: 2 };
    w.app.answer = { ...w.server.task };
    const made = w.changes.make(w.kind, { status: 'done' }, 1);
    await over();
    expect((await made.done).standing).toBe('refused');
    expect([w.shown().status, w.server.task.status, w.server.sent]).toEqual(['in_progress', 'in_progress', 1]);
  });
});

describe('a refusal', () => {
  it('takes the change back in view, with what the server said', async () => {
    w.server.refuses = 'notAllowed';
    const made = w.press({ status: 'done' });
    await over();
    expect(await made.done).toEqual({ standing: 'refused', error: new Error('notAllowed') });
    expect([w.shown().status, w.changes.all()]).toEqual(['not_started', []]);
  });

  it('or no answer at all, takes it back and reads again, since it may have been saved', async () => {
    w.server.silent = true;
    const made = w.press({ status: 'done' });
    await over();
    expect((await made.done).standing).toBe('refused');
    expect([w.shown().status, w.server.reads]).toEqual(['not_started', 1]);
  });

  it('of the second leaves the first, which is read again all the same', async () => {
    w.press({ status: 'done' });
    await vi.advanceTimersByTimeAsync(1);
    const second = w.press({ name: 'b' });
    await vi.advanceTimersByTimeAsync(20);
    w.server.refuses = 'notAllowed';
    await over();
    expect((await second.done).standing).toBe('refused');
    expect([w.shown(), w.server.reads, w.changes.all()]).toEqual([{ status: 'done', name: 'a', version: 2 }, 1, []]);
  });
});

describe('the way back', () => {
  it('is drawn at once, and saved past the change it puts back', async () => {
    const made = w.press({ status: 'done' });
    await over();
    made.back!();
    expect(w.shown().status).toBe('not_started');
    await over();
    expect([w.server.task, w.changes.all()]).toEqual([{ status: 'not_started', name: 'a', version: 3 }, []]);
  });

  it('works while the change is still on its way', async () => {
    const made = w.press({ status: 'done' });
    await vi.advanceTimersByTimeAsync(5);
    made.back!();
    expect(w.shown().status).toBe('not_started');
    await over();
    expect(w.server.task).toEqual({ status: 'not_started', name: 'a', version: 3 });
  });

  it('puts back only what is still as the change left it', async () => {
    const made = w.press({ status: 'done' });
    await over();
    w.server.task = { ...w.server.task, status: 'in_progress', version: 3 };
    w.app.answer = { ...w.server.task };
    const back = made.back!();
    await over();
    expect((await back.done).standing).toBe('refused');
    expect([w.server.task.status, w.shown().status]).toEqual(['in_progress', 'in_progress']);
  });

  it('leaves alone what somebody changed beside it', async () => {
    const made = w.press({ status: 'done' });
    await over();
    w.server.task = { ...w.server.task, name: 'theirs', version: 3 };
    made.back!();
    await over();
    expect(w.server.task).toEqual({ status: 'not_started', name: 'theirs', version: 4 });
  });
});

describe('what else waits for it', () => {
  it('a live update waits until nothing is on its way, and no longer than it says', async () => {
    const heard: string[] = [];
    void w.changes.quiet(2000).then(() => heard.push('nothing was'));
    await vi.advanceTimersByTimeAsync(0);
    w.press({ status: 'done' });
    void w.changes.quiet(2000).then(() => heard.push('landed'));
    void w.changes.quiet(5).then(() => heard.push('long enough'));
    await vi.advanceTimersByTimeAsync(5);
    expect(heard).toEqual(['nothing was', 'long enough']);
    await vi.advanceTimersByTimeAsync(20);
    expect(heard).toEqual(['nothing was', 'long enough', 'landed']);
  });

  it.each([
    ['one that lands', {}, 1, 20],
    ['one that goes once more, because somebody changed something beside it,', { name: 'theirs', version: 2 }, 2, 50],
    ['one that somebody else’s stands in the way of', { status: 'in_progress', version: 2 }, 1, 30],
  ])('the app isn’t loaded again before %s has its answer', async (_, theirs, sent, ms) => {
    w.server.task = { ...w.server.task, ...theirs };
    expect([changesGoing(), w.changes.waits()]).toEqual([false, false]);
    w.press({ status: 'done' });
    for (let at = 0; at < ms; at++) {
      expect([at, changesGoing(), w.changes.waits()]).toEqual([at, true, true]);
      await vi.advanceTimersByTimeAsync(1);
    }
    expect([w.server.sent, changesGoing(), w.changes.waits()]).toEqual([sent, false, false]);
  });

  it('nor before one that waits for its turn has gone', async () => {
    w.press({ status: 'done' });
    await vi.advanceTimersByTimeAsync(1);
    w.press({ status: 'not_started' });
    await vi.advanceTimersByTimeAsync(20);
    expect([w.server.sent, changesGoing(), w.changes.waits()]).toEqual([2, true, true]);
    await vi.advanceTimersByTimeAsync(20);
    expect([changesGoing(), w.changes.waits()]).toEqual([false, false]);
  });

  it('and is told whether what it asks for has been asked for again since', async () => {
    const before = Date.now();
    w.press({ status: 'done' });
    expect(w.changes.readSince(before, w.kind.reread)).toBe(false);
    await over();
    expect(w.changes.readSince(before, w.kind.reread)).toBe(true);
    expect(w.changes.readSince(Date.now(), w.kind.reread)).toBe(false);
  });

  it('what is drawn is given anew only when it changes, not each time a change goes on its way', async () => {
    w.press({ status: 'done' });
    const was = w.changes.over();
    await vi.advanceTimersByTimeAsync(5);
    expect(w.changes.all()[0]!.standing).toBe('sending');
    expect(w.changes.over()).toBe(was);
  });
});
