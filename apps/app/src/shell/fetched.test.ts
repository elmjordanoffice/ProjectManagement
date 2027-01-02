import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Fetched, leadsOn, WITHOUT } from './fetched';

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
  return { pages, asked, end: (page: string) => ends.get(page)!, gone, press: (page: string, answers?: Promise<unknown>) => pages.go(page, (ready) => gone.push([page, ready]), answers) };
}

describe('the way to a page', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('says when nobody is on it: at once, or when the page of the last press is there', async () => {
    const { pages, end, press } = site();
    const said: string[] = [];
    pages.arrived(() => said.push('before'));
    expect(said).toEqual(['before']);
    void pages.fetch('/plan');
    end('/plan').come();
    await pages.fetch('/plan');
    press('/plan');
    pages.arrived(() => said.push('there'));
    // Another press takes the place of the first, and is still on its way.
    press('/plan');
    expect(said).toEqual(['before']);
    pages.arrive('/plan');
    expect(said).toEqual(['before', 'there']);
    // It is said once.
    press('/plan');
    pages.stay();
    expect(said).toEqual(['before', 'there']);
  });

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
    pages.arrive('/plan');
    press('/plan');
    await vi.advanceTimersByTimeAsync(1000);
    expect(pages.onTheWay()).toBeNull();
  });

  it('waits on the page it began on until the code is there, however long that takes', async () => {
    const { pages, end, gone, press } = site();
    const heard = vi.fn();
    pages.listen(heard);
    press('/plan');
    expect([pages.onTheWay(), pages.waits()]).toEqual(['/plan', true]);
    expect(heard).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(20_000);
    expect(gone).toEqual([]);
    end('/plan').come();
    await vi.advanceTimersByTimeAsync(0);
    expect(gone).toEqual([['/plan', true]]);
    pages.stay();
    // One that is there already makes nobody wait.
    press('/plan');
    expect(pages.waits()).toBe(false);
    expect(gone).toHaveLength(2);
  });

  it('stays a moment on the page it began on while the next one’s first answers come, and no longer', async () => {
    const { pages, end, gone, press } = site();
    void pages.fetch('/plan');
    end('/plan').come();
    await pages.fetch('/plan');
    let come = (_: unknown) => {};
    press('/plan', new Promise((resolve) => (come = resolve)));
    await vi.advanceTimersByTimeAsync(WITHOUT - 50);
    expect(gone).toEqual([]);
    come(null);
    await vi.advanceTimersByTimeAsync(0);
    expect(gone).toEqual([['/plan', true]]);
    pages.arrive('/plan');
    // They don't come: the page opens without them, and waits itself.
    press('/plan', new Promise(() => {}));
    await vi.advanceTimersByTimeAsync(WITHOUT - 1);
    expect(gone).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(gone).toHaveLength(2);
    pages.arrive('/plan');
    // The time its code takes is time for its answers as well.
    press('/run', new Promise(() => {}));
    await vi.advanceTimersByTimeAsync(WITHOUT + 100);
    expect(gone).toHaveLength(2);
    end('/run').come();
    await vi.advanceTimersByTimeAsync(0);
    expect(gone).toHaveLength(3);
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

  it('keeps the newer press when the page of the one before it opens meanwhile, and drops it when the person goes elsewhere', async () => {
    const { pages, end, gone, press } = site();
    void pages.fetch('/run');
    end('/run').come();
    await pages.fetch('/run');
    press('/run');
    // A slow phone: Run takes longer to open than a press is given.
    await vi.advanceTimersByTimeAsync(1500);
    press('/report');
    // Run opens, and says so again as its address takes what it is filtered by.
    pages.arrive('/run');
    pages.arrive('/run');
    expect(pages.onTheWay()).toBe('/report');
    end('/report').come();
    await vi.advanceTimersByTimeAsync(0);
    expect(gone).toEqual([['/run', true], ['/report', true]]);
    pages.arrive('/report');
    expect(pages.onTheWay()).toBeNull();
    // A page nobody pressed for, as with the browser's way back.
    press('/run');
    press('/money');
    pages.arrive('/report');
    end('/money').come();
    await vi.advanceTimersByTimeAsync(0);
    expect(gone.map(([page]) => page)).toEqual(['/run', '/report', '/run']);
  });

  it('keeps a press while the page it was made on, opened by its address, writes there what was typed', async () => {
    const { pages, end, gone, press } = site();
    pages.arrive('/documents');
    press('/file');
    pages.arrive('/documents');
    expect(pages.onTheWay()).toBe('/file');
    end('/file').come();
    await vi.advanceTimersByTimeAsync(0);
    expect(gone).toEqual([['/file', true]]);
    pages.arrive('/file');
    expect(pages.onTheWay()).toBeNull();
    // One that leads to the page that is open is over once its address says so.
    void pages.fetch('/documents');
    end('/documents').come();
    await pages.fetch('/documents');
    pages.arrive('/documents');
    press('/documents');
    pages.arrive('/documents');
    expect(pages.onTheWay()).toBeNull();
  });

  it('keeps a press that was made before the app had opened its first page', async () => {
    const { pages, end, gone, press } = site();
    pages.arrive(null, true);
    press('/knowledge');
    // The person's projects are here, and Today opens; what was pressed still comes.
    pages.arrive('/today');
    expect(pages.onTheWay()).toBe('/knowledge');
    end('/knowledge').come();
    await vi.advanceTimersByTimeAsync(0);
    expect(gone).toEqual([['/knowledge', true]]);
    pages.arrive('/knowledge');
    expect(pages.onTheWay()).toBeNull();
  });

  it('leaves for what was pressed only once the first page is open, which would have opened over it', async () => {
    const { pages, end, gone, press } = site();
    pages.arrive(null, true);
    press('/plan');
    end('/plan').come();
    await vi.advanceTimersByTimeAsync(0);
    // Another press before that page is there is the one that counts.
    press('/knowledge');
    end('/knowledge').come();
    await vi.advanceTimersByTimeAsync(0);
    expect(gone).toEqual([]);
    expect(pages.onTheWay()).toBe('/knowledge');
    pages.arrive('/today');
    expect(gone).toEqual([['/knowledge', true]]);
    pages.arrive('/knowledge');
    expect(pages.onTheWay()).toBeNull();
    // Where the app never gets to a first page, the press leads on by itself.
    pages.arrive(null, true);
    press('/plan');
    await vi.advanceTimersByTimeAsync(5000);
    expect(gone).toHaveLength(2);
    expect(gone[1]).toEqual(['/plan', true]);
  });

  it('keeps a press that was made while the organisation’s own address led on to the first of its pages', async () => {
    const open = (pages: Fetched, pathname: string) => pages.arrive(pathname, leadsOn(pathname, 'admin', false));
    for (const drawn of [false, true]) {
      const { pages, end, gone, press } = site();
      void pages.fetch('/organisation');
      end('/organisation').come();
      await pages.fetch('/organisation');
      press('/organisation');
      // Settings is pressed in the sidebar, before that address is open or as soon as it is.
      if (drawn) open(pages, '/organisation');
      press('/organisation/settings');
      if (!drawn) open(pages, '/organisation');
      open(pages, '/organisation/members');
      expect(pages.onTheWay()).toBe('/organisation/settings');
      end('/organisation/settings').come();
      await vi.advanceTimersByTimeAsync(0);
      expect(gone).toEqual([['/organisation', true], ['/organisation/settings', true]]);
      open(pages, '/organisation/settings');
      expect(pages.onTheWay()).toBeNull();
    }
  });

  it('knows the addresses that only lead on', () => {
    expect(leadsOn('/', 'guest', true)).toBe(true);
    expect(leadsOn('/organisation', 'owner', false)).toBe(true);
    // On a phone it is the list of the pages, and a press there waits for nothing.
    expect(leadsOn('/organisation', 'owner', true)).toBe(false);
    expect(leadsOn('/organisation', 'portfolio_lead', true)).toBe(true);
    // Nobody is led anywhere from where nothing is offered.
    expect(leadsOn('/organisation', 'member', false)).toBe(false);
    expect(leadsOn('/organisation/settings', 'owner', false)).toBe(false);
  });

  it('is on its way until the page is there, however long a slow phone takes to draw it, and is over soon where it leads to the page that is open', async () => {
    const { pages, end, press } = site();
    void pages.fetch('/run');
    end('/run').come();
    await pages.fetch('/run');
    pages.arrive('/today');
    press('/run');
    // Its code is there and the router was told, and still the page takes seconds: the tab of Run stays the one that is lit.
    await vi.advanceTimersByTimeAsync(4000);
    expect(pages.onTheWay()).toBe('/run');
    pages.arrive('/run');
    expect(pages.onTheWay()).toBeNull();
    press('/run');
    await vi.advanceTimersByTimeAsync(1000);
    expect(pages.onTheWay()).toBeNull();
    // One that never comes is given up in the end.
    press('/plan');
    end('/plan').come();
    await vi.advanceTimersByTimeAsync(20_000);
    expect(pages.onTheWay()).toBeNull();
  });

  it('lets a page through whose code could not be reached, and asks again the next time', async () => {
    const { pages, asked, end, gone, press } = site();
    press('/plan');
    end('/plan').fail();
    await vi.advanceTimersByTimeAsync(0);
    expect(gone).toEqual([['/plan', false]]);
    expect([pages.there('/plan'), pages.coming('/plan')]).toEqual([false, false]);
    expect(pages.lost('/plan')?.why).toBe('ours');
    const heard = vi.fn();
    pages.listen(heard);
    void pages.fetch('/plan');
    expect(heard).toHaveBeenCalledTimes(1);
    expect(asked).toEqual(['/plan', '/plan']);
    expect([pages.coming('/plan'), pages.lost('/plan')]).toEqual([true, null]);
  });
});
