import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { onceThereIsRoom } from './room';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

/** What is given in the end, and how often the server was asked. */
async function asked(...answers: number[]) {
  const ask = vi.fn(async () => answers.shift()!);
  const given = onceThereIsRoom(ask, (status) => status);
  await vi.runAllTimersAsync();
  return [await given, ask.mock.calls.length];
}

describe('a server that has no room just now', () => {
  it('is asked again after a moment, a few times over', async () => {
    expect(await asked(503, 200)).toEqual([200, 2]);
    expect(await asked(503, 503, 200)).toEqual([200, 3]);
    expect(await asked(503, 503, 503, 200)).toEqual([503, 3]);
  });

  it('is asked once for anything else it says', async () => {
    for (const status of [200, 403, 413, 500]) expect(await asked(status, 200)).toEqual([status, 1]);
  });
});
