import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import superjson from 'superjson';
import { goesAgain } from './felt';
import { changesAnswered, changesGoing } from './heard';
import { queryClient } from './query';
import { createClient } from './trpc';

const id = '01a2309e-27e8-727b-948b-9670cde03c71';
const matters = [['matters', 'list'], { type: 'query' }];
const benefit = [['benefits', 'get'], { type: 'query' }];
const stale = (key: unknown[]) => queryClient.getQueryState(key)?.isInvalidated;

/** The server's answer to whatever is sent: done, or refused with this. */
function answers(refusal?: { message: string; httpStatus: number }) {
  const said = refusal ? { error: superjson.serialize({ message: refusal.message, code: -32600, data: { code: 'CONFLICT', httpStatus: refusal.httpStatus } }) } : { result: { data: superjson.serialize(null) } };
  vi.stubGlobal('fetch', async () => new Response(JSON.stringify([said]), { status: refusal?.httpStatus ?? 200, headers: { 'content-type': 'application/json' } }));
}

beforeEach(() => [matters, benefit].forEach((key) => queryClient.setQueryData(key, [])));
afterEach(() => {
  queryClient.clear();
  vi.unstubAllGlobals();
});

describe('a change that a page sends by itself', () => {
  it('has what needs the person asked again once it is kept', async () => {
    answers();
    await createClient().benefits.verdict.mutate({ id, verdict: 'realised', reason: null });
    expect([stale(matters), stale(benefit)]).toEqual([true, false]);
  });

  it('asks nothing again after a change to the person’s own settings', async () => {
    answers();
    await createClient().me.updateProfile.mutate({ name: 'Layla' });
    expect(stale(matters)).toBe(false);
  });

  it('has the page read again where somebody changed its record meanwhile, unless it goes once more', async () => {
    answers({ message: 'changedElsewhere', httpStatus: 409 });
    const send = (opts?: typeof goesAgain) => createClient().benefits.verdict.mutate({ id, verdict: 'realised', reason: null }, opts).catch(() => null);
    await send(goesAgain);
    expect(stale(benefit)).toBe(false);
    await send();
    expect(stale(benefit)).toBe(true);
  });
});

describe('the changes that are on their way', () => {
  const change = () => createClient().benefits.verdict.mutate({ id, verdict: 'realised', reason: null });
  /** A server that answers when it is told to. */
  function slow(): (() => void)[] {
    const waits: (() => void)[] = [];
    vi.stubGlobal('fetch', () => new Promise((resolve) => waits.push(() => resolve(new Response(JSON.stringify([{ result: { data: superjson.serialize(null) } }]), { headers: { 'content-type': 'application/json' } })))));
    return waits;
  }

  it('are waited for, with the one that goes once the first has landed', async () => {
    const waits = slow();
    const heard: string[] = [];
    void change().then(change);
    const all = changesAnswered(5000).then(() => heard.push('answered'));
    expect(changesGoing()).toBe(true);
    await vi.waitFor(() => expect(waits).toHaveLength(1));
    waits[0]!();
    await vi.waitFor(() => expect(waits).toHaveLength(2));
    expect([changesGoing(), heard]).toEqual([true, []]);
    waits[1]!();
    await all;
    expect(changesGoing()).toBe(false);
  });

  it('are waited for no longer than is said, and a question isn’t one', async () => {
    const waits = slow();
    const asked = createClient().me.get.query();
    expect(changesGoing()).toBe(false);
    await vi.waitFor(() => expect(waits).toHaveLength(1));
    waits[0]!();
    await asked;
    const one = change();
    await changesAnswered(20);
    expect(changesGoing()).toBe(true);
    waits[1]!();
    await one;
    expect(changesGoing()).toBe(false);
  });

  it('are none once one has failed', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Failed to fetch')));
    await change().catch(() => null);
    expect(changesGoing()).toBe(false);
  });
});
