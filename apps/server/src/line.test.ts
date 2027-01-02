import { describe, expect, it } from 'vitest';
import { Busy, Line } from './line';

const LONG = 60_000;
const settled = () => new Promise((resolve) => setImmediate(resolve));

/** Work that stays until it is told to end, and who began it, in order. */
function works(line: Line) {
  const began: string[] = [];
  const ends: (() => void)[] = [];
  return {
    began,
    ask: (who: string, size = 1, waitMs = LONG) =>
      line.take(who, size, waitMs, () => {
        began.push(who);
        return new Promise<void>((resolve) => ends.push(resolve));
      }),
    /** Ends the piece of work that began first of those that still go on. */
    end: async () => {
      ends.shift()!();
      await settled();
    },
  };
}

describe('a line', () => {
  it('lets in as much at once as there is room for, and the rest as it ends', async () => {
    const { began, ask, end } = works(new Line({ room: 3, each: 10, all: 10 }));
    for (const who of ['a', 'b', 'c', 'd', 'e']) void ask(who);
    await settled();
    expect(began).toEqual(['a', 'b', 'c']);
    await end();
    expect(began).toEqual(['a', 'b', 'c', 'd']);
  });

  it('gives somebody who asks once their turn before the rest of somebody who asked for many', async () => {
    const { began, ask, end } = works(new Line({ room: 1, each: 10, all: 20 }));
    for (let i = 0; i < 6; i++) void ask('many');
    await settled();
    void ask('one');
    void ask('another');
    await end();
    await end();
    await end();
    await end();
    expect(began).toEqual(['many', 'one', 'another', 'many', 'many']);
  });

  it('leaves room beside whoever asks for many at once', async () => {
    const { began, ask } = works(new Line({ room: 4, each: 10, all: 20 }));
    for (let i = 0; i < 6; i++) void ask('many');
    void ask('one');
    await settled();
    expect(began).toEqual(['many', 'many', 'one']);
  });

  it('passes nobody over who needs much room for those who need little', async () => {
    const { began, ask, end } = works(new Line({ room: 4, each: 10, all: 20 }));
    void ask('a');
    void ask('large', 4);
    for (const who of ['b', 'c']) void ask(who);
    await settled();
    expect(began).toEqual(['a']);
    await end();
    expect(began).toEqual(['a', 'large']);
    await end();
    expect(began).toEqual(['a', 'large', 'b', 'c']);
  });

  it('does what needs more than all the room alone', async () => {
    const { began, ask, end } = works(new Line({ room: 4, each: 10, all: 20 }));
    void ask('a');
    void ask('huge', 100);
    await settled();
    expect(began).toEqual(['a']);
    await end();
    expect(began).toEqual(['a', 'huge']);
  });

  it('says at once that it is too long, for one person and for everybody', async () => {
    const line = new Line({ room: 1, each: 2, all: 3 });
    const { ask } = works(line);
    for (let i = 0; i < 3; i++) void ask('many');
    await settled();
    await expect(ask('many')).rejects.toBeInstanceOf(Busy);
    void ask('one');
    await settled();
    await expect(ask('another')).rejects.toBeInstanceOf(Busy);
  });

  it('says so to whoever has waited long enough, and lets in those behind them', async () => {
    const { began, ask, end } = works(new Line({ room: 4, each: 10, all: 20 }));
    void ask('a');
    const late = ask('large', 4, 20);
    void ask('b');
    await expect(late).rejects.toBeInstanceOf(Busy);
    await settled();
    expect(began).toEqual(['a', 'b']);
    await end();
    await end();
    void ask('large', 4);
    await settled();
    expect(began).toEqual(['a', 'b', 'large']);
  });

  it('gives the room back when work fails', async () => {
    const line = new Line({ room: 1, each: 10, all: 10 });
    await expect(line.take('a', 1, LONG, () => Promise.reject(new Error('failed')))).rejects.toThrow('failed');
    expect(await line.take('b', 1, 0, async () => 'done')).toBe('done');
  });

  it('asks for no second turn within one, which would wait for itself, and for one of its own once that is over', async () => {
    const line = new Line({ room: 1, each: 10, all: 10 });
    let after: () => void = () => undefined;
    const waits = new Promise<void>((resolve) => (after = resolve));
    let left: Promise<unknown> = Promise.resolve();
    await line.take('a', 1, LONG, async () => {
      expect(await line.take('a', 1, 20, async () => 'within')).toBe('within');
      left = waits.then(() => line.take('a', 1, 20, async () => 'left behind'));
    });
    const leave = await line.enter('b', 1, LONG);
    after();
    await expect(left).rejects.toBeInstanceOf(Busy);
    leave();
    leave();
    expect(await line.take('c', 1, 0, async () => 'done')).toBe('done');
  });
});
