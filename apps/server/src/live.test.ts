/**
 * The live-updates hub when its database connection drops: it keeps trying to listen again while
 * anyone has a plan open, gives back every connection it cannot use, and once it listens again
 * tells every open plan to fetch, because changes made meanwhile were never announced to it.
 */
import { EventEmitter } from 'node:events';
import type pg from 'pg';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PlanEvents } from './live';

const ORG = 'org-1';
const PROJECT = 'project-1';

class FakeClient extends EventEmitter {
  readonly released: boolean[] = [];
  constructor(private readonly failListen: boolean) {
    super();
  }
  query(text: string): Promise<{ rows: [] }> {
    if (this.failListen && text.startsWith('listen')) return Promise.reject(Object.assign(new Error('the database is starting up'), { code: '57P03' }));
    return Promise.resolve({ rows: [] });
  }
  release(destroy?: boolean): void {
    if (this.released.length > 0) throw new Error('Release called on client which has already been released to the pool.');
    this.released.push(destroy === true);
  }
}

/** A pool whose database can be made to refuse connections, or accept them and then fail to listen. */
class FakePool {
  readonly clients: FakeClient[] = [];
  refuse = 0;
  failListen = 0;
  connect(): Promise<FakeClient> {
    if (this.refuse > 0) {
      this.refuse--;
      return Promise.reject(Object.assign(new Error('connection refused'), { code: 'ECONNREFUSED' }));
    }
    const client = new FakeClient(this.failListen > 0);
    if (this.failListen > 0) this.failListen--;
    this.clients.push(client);
    return Promise.resolve(client);
  }
  query(): Promise<{ rows: [] }> {
    return Promise.resolve({ rows: [] });
  }
}

const dropped = () => Object.assign(new Error('terminating connection due to administrator command'), { code: '57P01' });
const changed = (client: FakeClient) => client.emit('notification', { channel: 'almodeer_plan', payload: JSON.stringify({ org: ORG, project: PROJECT }) });

let hub: PlanEvents | undefined;
afterEach(async () => {
  await hub?.stop();
  hub = undefined;
  vi.restoreAllMocks();
});

describe('when the listening connection drops', () => {
  it('keeps trying while the database is away, then tells every open plan to fetch what it missed', async () => {
    vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    const pool = new FakePool();
    hub = new PlanEvents(pool as unknown as pg.Pool, { firstMs: 10, maxMs: 40 });
    const first: string[] = [];
    const second: string[] = [];
    await hub.subscribe(ORG, PROJECT, { userId: 'a', name: 'A' }, (event) => first.push(event));
    await hub.subscribe(ORG, PROJECT, { userId: 'b', name: 'B' }, (event) => second.push(event));
    expect(pool.clients).toHaveLength(1);
    first.length = 0;
    second.length = 0;

    // The database restarts: three attempts are refused outright and a fourth connects but cannot listen yet.
    pool.refuse = 3;
    pool.failListen = 1;
    const lost = pool.clients[0]!;
    lost.emit('error', dropped());
    // A dropped connection reports itself more than once; the connection goes back to the pool once.
    lost.emit('error', Object.assign(new Error('Connection terminated unexpectedly'), { code: undefined }));
    expect(lost.released).toEqual([true]);

    await vi.waitFor(() => expect(pool.clients).toHaveLength(3), { timeout: 3000, interval: 10 });
    // The attempt that connected but could not listen gave its connection back.
    expect(pool.clients[1]!.released).toEqual([true]);
    expect(pool.clients[2]!.released).toEqual([]);
    expect(first).toContain('plan');
    expect(second).toContain('plan');

    // And it listens again: the next change reaches both.
    first.length = 0;
    second.length = 0;
    changed(pool.clients[2]!);
    expect(first).toEqual(['plan']);
    expect(second).toEqual(['plan']);
  });

  it('stops trying once nobody has a plan open, and listens again for the next person', async () => {
    vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    const pool = new FakePool();
    hub = new PlanEvents(pool as unknown as pg.Pool, { firstMs: 10, maxMs: 40 });
    const leave = await hub.subscribe(ORG, PROJECT, { userId: 'a', name: 'A' }, () => undefined);
    leave();
    pool.refuse = 1_000;
    pool.clients[0]!.emit('error', dropped());
    await new Promise((resolve) => setTimeout(resolve, 100));
    // No attempts were made, so all the refusals are still waiting.
    expect(pool.refuse).toBe(1_000);

    pool.refuse = 0;
    const seen: string[] = [];
    await hub.subscribe(ORG, PROJECT, { userId: 'b', name: 'B' }, (event) => seen.push(event));
    expect(pool.clients).toHaveLength(2);
    changed(pool.clients[1]!);
    expect(seen).toContain('plan');
  });
});
