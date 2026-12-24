import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import superjson from 'superjson';
import { goesAgain } from './felt';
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
