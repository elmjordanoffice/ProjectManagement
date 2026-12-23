import { describe, expect, it } from 'vitest';
import { inTurns } from './turns';

/** Work that ends when it is told to, noting when it began. */
function piece(began: number[], n: number) {
  let end!: () => void;
  let fail!: (error: Error) => void;
  const done = new Promise<void>((resolve, reject) => {
    end = resolve;
    fail = reject;
  });
  return {
    end: () => end(),
    fail: () => fail(new Error(`piece ${n}`)),
    work: async () => {
      began.push(n);
      await done;
      return n;
    },
  };
}
const settled = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('work taken in turns', () => {
  it('runs as many at once as allowed, and the rest in the order they came', async () => {
    const began: number[] = [];
    const take = inTurns(2);
    const pieces = [0, 1, 2, 3, 4].map((n) => piece(began, n));
    const results = pieces.map((p) => take(p.work));
    await settled();
    expect(began).toEqual([0, 1]);
    pieces[1]!.end();
    await settled();
    expect(began).toEqual([0, 1, 2]);
    for (const p of pieces) p.end();
    expect(await Promise.all(results)).toEqual([0, 1, 2, 3, 4]);
    expect(began).toEqual([0, 1, 2, 3, 4]);
  });

  it('gives a place back when the work fails, and says why it failed', async () => {
    const began: number[] = [];
    const take = inTurns(1);
    const [first, second, third] = [0, 1, 2].map((n) => piece(began, n)) as [ReturnType<typeof piece>, ReturnType<typeof piece>, ReturnType<typeof piece>];
    const failing = take(first.work);
    const waiting = take(second.work);
    first.fail();
    await expect(failing).rejects.toThrow('piece 0');
    second.end();
    expect(await waiting).toBe(1);
    // Nobody waits now, so the next begins at once.
    void take(third.work);
    await settled();
    expect(began).toEqual([0, 1, 2]);
    third.end();
  });
});
