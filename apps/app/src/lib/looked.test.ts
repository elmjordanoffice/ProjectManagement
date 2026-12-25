import { onlineManager, QueryCache, QueryClient, QueryObserver } from '@tanstack/react-query';
import { TRPCClientError } from '@trpc/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { lookedFor, lookedInBoth, lookFor, together, type Look, type Looked, type Reading } from './looked';
import { staysRead } from './reread';

const EARLIER = { dataUpdatedAt: 1_000, isError: false, isFetching: false, isPaused: false };
const FETCHING = { ...EARLIER, isFetching: true };
const first: Look = { of: 'one', seen: false, asked: null };
const asked: Look = { ...first, asked: 2_000 };

describe('a record that is asked for', () => {
  it('is here as soon as the reading has it, however that stands, and nothing is looked for where nothing is asked for', () => {
    for (const reading of [EARLIER, FETCHING, { ...EARLIER, isError: true }, { ...EARLIER, isPaused: true }]) {
      expect(lookedFor(first, true, reading)).toBe('here');
      expect(lookedFor(asked, true, reading)).toBe('here');
      expect(lookedFor({ ...first, of: null }, false, reading)).toBe('here');
    }
  });

  it('isn’t gone because the reading at hand doesn’t have it: that may have come before the record was made', () => {
    expect(lookedFor(first, false, EARLIER)).toBe('again');
    expect(lookedFor(first, false, FETCHING)).toBe('again');
  });

  it('is waited for until an answer comes that was asked for since, and only once', () => {
    // An answer that was on its way before it was asked for says no more than the one at hand.
    expect(lookedFor(asked, false, FETCHING)).toBe('coming');
    expect(lookedFor(asked, false, { ...FETCHING, dataUpdatedAt: 2_000 })).toBe('coming');
    expect(lookedFor(asked, false, { ...EARLIER, dataUpdatedAt: 2_400 })).toBe('gone');
    expect(lookedFor(asked, false, { ...FETCHING, dataUpdatedAt: 2_400 })).toBe('gone');
    expect(lookedFor(asked, true, { ...EARLIER, dataUpdatedAt: 2_400 })).toBe('here');
  });

  it('is gone at once when it was here and isn’t any more', () => {
    expect(lookedFor({ ...first, seen: true }, false, EARLIER)).toBe('gone');
    expect(lookedFor({ ...first, seen: true }, false, FETCHING)).toBe('gone');
  });

  it('that only had to be opened isn’t looked for any more once it was here', () => {
    expect(lookedFor({ ...first, seen: true }, false, EARLIER, true)).toBe('here');
    expect(lookedFor(first, false, EARLIER, true)).toBe('again');
    expect(lookedFor(asked, false, { ...EARLIER, dataUpdatedAt: 2_400 }, true)).toBe('gone');
  });

  it('is unread, and never gone, while no answer is on its way', () => {
    expect(lookedFor(asked, false, EARLIER)).toBe('unread');
    expect(lookedFor(asked, false, { ...EARLIER, isPaused: true })).toBe('unread');
    expect(lookedFor(asked, false, { ...EARLIER, isError: true })).toBe('unread');
  });

  it('is on its way while there is no reading at all, and unread where that failed or waits for a line', () => {
    const none = { ...EARLIER, dataUpdatedAt: 0 };
    expect(lookedFor(first, null, { ...none, isFetching: true })).toBe('coming');
    expect(lookedFor(first, null, none)).toBe('coming');
    expect(lookedFor(first, null, { ...none, isError: true })).toBe('unread');
    expect(lookedFor(first, null, { ...none, isPaused: true })).toBe('unread');
  });

  it('starts from the beginning when another is asked for, and when the first is asked for again', () => {
    const seen = lookFor('one', true, null);
    expect(seen).toEqual({ of: 'one', seen: true, asked: null });
    expect(lookFor('one', false, seen)).toBe(seen);
    const other = lookFor('two', false, seen);
    expect(other).toEqual({ of: 'two', seen: false, asked: null });
    expect(lookFor('one', false, other)).toEqual(first);
    expect(lookFor(null, false, other)).toEqual({ of: null, seen: false, asked: null });
  });
});

describe('one that may be in either of two readings', () => {
  const reading = (more: Partial<Reading> = {}): Reading => ({ ...EARLIER, error: null, failureReason: null, refetch: () => Promise.resolve(), ...more });
  const newer = { dataUpdatedAt: 2_400 };

  it('is gone only once both have been read again', () => {
    expect(lookedFor(asked, false, together(reading(newer), reading({ isFetching: true })))).toBe('coming');
    expect(lookedFor(asked, false, together(reading({ isFetching: true }), reading(newer)))).toBe('coming');
    expect(lookedFor(asked, false, together(reading(newer), reading(newer)))).toBe('gone');
  });

  it('is unread where one of them didn’t come, which says why', () => {
    const why = new Error('no answer');
    const both = together(reading(newer), reading({ failureReason: why }));
    expect(lookedFor(asked, false, both)).toBe('unread');
    expect([both.error, both.failureReason]).toEqual([null, why]);
    expect(lookedFor(first, null, together(reading(), reading({ isError: true, error: why })))).toBe('unread');
    expect(lookedFor(first, null, together(reading({ isPaused: true }), reading()))).toBe('unread');
  });

  it('is asked for in both', async () => {
    const asks = [vi.fn(() => Promise.resolve()), vi.fn(() => Promise.resolve())];
    await together(...asks.map((refetch) => reading({ refetch }))).refetch();
    for (const ask of asks) expect(ask).toHaveBeenCalledTimes(1);
  });
});

describe('looking for it in what a page has read', () => {
  const failed = new TRPCClientError('internal', { result: { error: { message: 'internal', code: -32603, data: { httpStatus: 500 } } } } as never);
  /** How long the server takes to answer. */
  const TAKES = 200;
  beforeEach(() => void vi.useFakeTimers({ now: 1_000_000 }));
  afterEach(() => {
    onlineManager.setOnline(true);
    vi.useRealTimers();
  });

  /** A page that read `held` a while ago and shows the record `id`, as `useLooked` has it. `server` is what is there now. */
  async function page(id: string, held: string[] | null) {
    const server: { has: string[]; fails: boolean } = { has: held ?? [], fails: false };
    let asks = 0;
    const qc = new QueryClient({ queryCache: new QueryCache({ onError: staysRead }) });
    // As the app has it, so that what waits for a line goes on when there is one.
    qc.mount();
    const list = new QueryObserver(qc, {
      queryKey: ['list'],
      retry: false,
      staleTime: Infinity,
      queryFn: async () => {
        asks += 1;
        // What is there as it is asked, and not as the answer arrives.
        const { has, fails } = server;
        await new Promise((done) => setTimeout(done, TAKES));
        if (fails) throw failed;
        return [...has];
      },
    });
    if (held) qc.setQueryData(['list'], held);
    let look: Look | null = null;
    const told: Looked[] = [];
    const draw = () => {
      const reading = list.getCurrentResult();
      const has = reading.data ? reading.data.includes(id) : null;
      look = lookFor(id, has, look);
      const now = lookedFor(look, has, reading);
      const said = now === 'again' ? 'coming' : now;
      if (told.at(-1) !== said) told.push(said);
      if (now !== 'again') return;
      look = { of: id, seen: false, asked: Date.now() };
      void list.refetch();
    };
    const leave = list.subscribe(draw);
    const stop = () => (leave(), qc.unmount());
    await vi.advanceTimersByTimeAsync(1);
    draw();
    const after = (ms: number) => vi.advanceTimersByTimeAsync(ms);
    return { server, told, after, asks: () => asks, again: () => void list.refetch(), change: () => void qc.invalidateQueries({ queryKey: ['list'] }), stop };
  }

  it('finds one that was made since, and asks once', async () => {
    const p = await page('new', ['old']);
    expect(p.told).toEqual(['coming']);
    p.server.has = ['old', 'new'];
    p.change();
    await p.after(TAKES + 10);
    expect(p.told).toEqual(['coming', 'here']);
    p.stop();
  });

  it('says that one is gone after one answer, and asks no more', async () => {
    const p = await page('never', ['old']);
    await p.after(TAKES - 50);
    expect(p.told).toEqual(['coming']);
    await p.after(60);
    expect(p.told).toEqual(['coming', 'gone']);
    await p.after(60_000);
    expect([p.asks(), p.told.at(-1)]).toEqual([1, 'gone']);
    p.stop();
  });

  it('isn’t content with an answer that was on its way already', async () => {
    const p = await page('new', null);
    // The first reading was asked for before the record was made, and is the first to come.
    p.server.has = ['new'];
    await p.after(TAKES + 10);
    expect([p.asks(), p.told]).toEqual([2, ['coming']]);
    await p.after(TAKES + 10);
    expect([p.asks(), p.told]).toEqual([2, ['coming', 'here']]);
    p.stop();
  });

  it('never says that one is gone because the reading failed, and finds it when somebody tries again', async () => {
    const p = await page('new', ['old']);
    p.server.fails = true;
    p.again();
    await p.after(TAKES + 10);
    expect(p.told).toEqual(['coming', 'unread']);
    await p.after(60_000);
    expect(p.told).toEqual(['coming', 'unread']);
    p.server.fails = false;
    p.server.has = ['old', 'new'];
    p.again();
    await p.after(TAKES + 10);
    expect(p.told).toEqual(['coming', 'unread', 'coming', 'here']);
    p.stop();
  });

  it('is unread without a line, and is looked for as the line comes back', async () => {
    onlineManager.setOnline(false);
    const p = await page('never', ['old']);
    await p.after(10);
    expect(p.told.at(-1)).toBe('unread');
    onlineManager.setOnline(true);
    await p.after(TAKES + 10);
    expect(p.told.at(-1)).toBe('gone');
    expect(p.told.filter((said) => said === 'gone')).toHaveLength(1);
    p.stop();
  });

  it('is gone as soon as one that was here is taken away by somebody else, and here again when it is put back', async () => {
    const p = await page('one', ['one']);
    expect(p.told).toEqual(['here']);
    p.server.has = [];
    p.change();
    await p.after(TAKES + 10);
    p.server.has = ['one'];
    p.change();
    await p.after(TAKES + 10);
    expect(p.told).toEqual(['here', 'gone', 'here']);
    p.stop();
  });
});

describe('a record that may be in either of two places', () => {
  const refused = (code: string, httpStatus: number, message: string) => new TRPCClientError(message, { result: { error: { code: -32000, message, data: { code, httpStatus } } } } as never);
  const nowhere = { error: refused('NOT_FOUND', 404, 'notFound'), isFetching: false };

  it('is gone only when the second says that it isn’t there either', () => {
    expect(lookedInBoth('gone', { error: null, isFetching: true })).toBe('coming');
    expect(lookedInBoth('gone', nowhere)).toBe('gone');
  });

  it('may still be there while the second can’t be read, for want of a line or because the reading failed', () => {
    expect(lookedInBoth('gone', { error: null, isFetching: false })).toBe('unread');
    expect(lookedInBoth('gone', { error: refused('INTERNAL_SERVER_ERROR', 500, 'internal'), isFetching: false })).toBe('unread');
  });

  it('is as the first has it until that says that it isn’t there', () => {
    for (const looked of ['here', 'coming', 'unread'] as const) expect(lookedInBoth(looked, nowhere)).toBe(looked);
  });
});
