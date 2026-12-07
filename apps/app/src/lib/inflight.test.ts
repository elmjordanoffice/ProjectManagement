import { describe, expect, it } from 'vitest';
import { oneAtATime } from './inflight';

function later<T>(): { promise: Promise<T>; resolve: (v: T) => void; reject: (e: unknown) => void } {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('one run at a time', () => {
  it('shares a run still going for the same key, and runs another key on its own', async () => {
    const guard = oneAtATime<number>();
    const first = later<number>();
    let runs = 0;
    const run = () => {
      runs += 1;
      return first.promise;
    };
    const a = guard('project-1', run);
    const b = guard('project-1', run);
    const other = guard('project-2', () => Promise.resolve(7));
    await Promise.resolve();
    expect(runs).toBe(1);
    first.resolve(3);
    expect(await a).toBe(3);
    expect(await b).toBe(3);
    expect(await other).toBe(7);
  });

  it('runs again on the next opening, once the earlier run has settled', async () => {
    const guard = oneAtATime<string>();
    let runs = 0;
    const run = async () => {
      runs += 1;
      return 'prepared';
    };
    await guard('project-1', run);
    await guard('project-1', run);
    expect(runs).toBe(2);
  });

  it('forgets a run that failed, so the next opening tries again', async () => {
    const guard = oneAtATime<string>();
    await expect(guard('project-1', () => Promise.reject(new Error('refused')))).rejects.toThrow('refused');
    expect(await guard('project-1', async () => 'prepared')).toBe('prepared');
  });
});
