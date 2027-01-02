import { afterEach, describe, expect, it, vi } from 'vitest';
import superjson from 'superjson';
import { CALLS_AT_ONCE } from '@almodeer/domain';
import { createClient } from './trpc';

const projectId = '01a2309e-27e8-727b-948b-9670cde03c71';

afterEach(() => vi.unstubAllGlobals());

/** The requests sent when these are asked for at once, each with the names it carries. */
async function sentFor(ask: (client: ReturnType<typeof createClient>) => Promise<unknown>[]): Promise<string[]> {
  const sent: string[] = [];
  vi.stubGlobal('fetch', async (url: string) => {
    const names = new URL(url, 'http://localhost').pathname.replace('/trpc/', '');
    sent.push(names);
    return new Response(JSON.stringify(names.split(',').map(() => ({ result: { data: superjson.serialize(null) } }))), { headers: { 'content-type': 'application/json' } });
  });
  await Promise.all(ask(createClient()));
  return sent.sort();
}

describe('what is asked for together', () => {
  it('goes in one request, whose answers come when the slowest is ready', async () => {
    expect(await sentFor((client) => [client.plans.list.query({ projectId }), client.projects.get.query({ projectId })])).toEqual(['plans.list,projects.get']);
  });

  it('never makes a page wait for what the frame shows round it: that goes in a request of its own', async () => {
    expect(await sentFor((client) => [client.matters.list.query({ projectId }), client.plans.list.query({ projectId }), client.status.finishes.query()])).toEqual(['matters.list,status.finishes', 'plans.list']);
  });

  it('goes in a second request where there is more of it than the server answers at once', async () => {
    const asked = await sentFor((client) => Array.from({ length: CALLS_AT_ONCE.person + 1 }, (_, i) => client.plans.list.query({ projectId: `${projectId.slice(0, -2)}${i + 10}` })));
    expect(asked.map((names) => names.split(',').length).sort((a, b) => b - a)).toEqual([CALLS_AT_ONCE.person, 1]);
  });
});
