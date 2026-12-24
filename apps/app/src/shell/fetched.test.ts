import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Fetched } from './fetched';

/** Pages whose code comes when the test says so. */
function site() {
  const asked: string[] = [];
  const ends = new Map<string, { come: () => void; fail: () => void }>();
  const pages = new Fetched(
    (page) =>
      new Promise<void>((resolve, reject) => {
        asked.push(page);
        ends.set(page, { come: resolve, fail: () => reject(new Error('unreachable')) });
      }),
  );
  const gone: [string, boolean][] = [];
  return { pages, asked, end: (page: string) => ends.get(page)!, gone, press: (page: string) => pages.go(page, (ready) => gone.push([page, ready])) };
}

describe('the way to a page', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('is free at once when the code is there, and asks for it once however often it is wanted', async () => {
    const { pages, asked, end, gone, press } = site();
    void pages.fetch('/plan');
    void pages.fetch('/plan');
    end('/plan').come();
    await pages.fetch('/plan');
    press('/plan');
    expect(gone).toEqual([['/plan', true]]);
    expect(asked).toEqual(['/plan']);
    // It is on its way until it is there.
    expect(pages.onTheWay()).toBe('/plan');
    pages.stay();
    expect(pages.onTheWay()).toBeNull();
    // A press that leads nowhere else is over by itself.
    press('/plan');
    await vi.advanceTimersByTimeAsync(1000);
    expect(pages.onTheWay()).toBeNull();
  });

  it('waits on the page it began on for the code, and 300 ms at most', async () => {
    const { pages, end, gone, press } = site();
    const heard = vi.fn();
    pages.listen(heard);
    press('/plan');
    expect(pages.onTheWay()).toBe('/plan');
    expect(heard).toHaveBeenCalledTimes(1);
    expect(gone).toEqual([]);
    end('/plan').come();
    await vi.advanceTimersByTimeAsync(0);
    expect(gone).toEqual([['/plan', true]]);
    press('/run');
    await vi.advanceTimersByTimeAsync(299);
    expect(gone).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(gone[1]).toEqual(['/run', false]);
    // What comes later opens nothing again.
    end('/run').come();
    await vi.advanceTimersByTimeAsync(0);
    expect(gone).toHaveLength(2);
    expect(pages.there('/run')).toBe(true);
  });

  it('leads where the last press leads, and nowhere once the person has gone back', async () => {
    const { pages, end, gone, press } = site();
    press('/plan');
    press('/run');
    end('/plan').come();
    end('/run').come();
    await vi.advanceTimersByTimeAsync(400);
    expect(gone).toEqual([['/run', true]]);
    press('/report');
    pages.stay();
    end('/report').come();
    await vi.advanceTimersByTimeAsync(400);
    expect(gone).toHaveLength(1);
  });

  it('lets a page through whose code could not be reached, and asks again the next time', async () => {
    const { pages, asked, end, gone, press } = site();
    press('/plan');
    end('/plan').fail();
    await vi.advanceTimersByTimeAsync(0);
    expect(gone).toEqual([['/plan', false]]);
    expect([pages.there('/plan'), pages.coming('/plan')]).toEqual([false, false]);
    void pages.fetch('/plan');
    expect(asked).toEqual(['/plan', '/plan']);
    expect(pages.coming('/plan')).toBe(true);
  });
});
