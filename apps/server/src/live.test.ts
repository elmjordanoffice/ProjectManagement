/**
 * The live-updates hub when its database connection drops: it keeps trying to listen again while
 * anyone has a plan open, gives back every connection it cannot use, and once it listens again
 * tells every open plan to fetch, because changes made meanwhile were never announced to it. A
 * connection that stops answering, as when a failover takes the database host away without closing
 * it, counts as dropped. And a browser's stream, which an access check the database cannot answer
 * does not end.
 */
import { EventEmitter } from 'node:events';
import type pg from 'pg';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { TalkEvent } from '@almodeer/domain';
import { holdOpen, PlanEvents } from './live';

const ORG = 'org-1';
const PROJECT = 'project-1';

type Trouble = 'none' | 'failListen' | 'dropWhileListening' | 'silent';

class FakeClient extends EventEmitter {
  readonly released: boolean[] = [];
  readonly asked: string[] = [];
  /** The database host is gone but the connection was never closed: nothing errors, and nothing is answered. */
  silent = false;
  constructor(
    private readonly trouble: Trouble,
    private readonly listening: Promise<void>,
  ) {
    super();
    this.silent = trouble === 'silent';
  }
  query(text: string): Promise<{ rows: [] }> {
    this.asked.push(text);
    if (this.silent) return new Promise(() => undefined);
    if (this.trouble === 'failListen' && text.startsWith('listen')) return Promise.reject(Object.assign(new Error('the database is starting up'), { code: '57P03' }));
    // The answer to LISTEN and the news that the connection dropped arrive in the same read.
    if (this.trouble === 'dropWhileListening' && text === 'listen almodeer_presence') this.emit('error', dropped());
    if (text.startsWith('listen')) return this.listening.then(() => ({ rows: [] }));
    return Promise.resolve({ rows: [] });
  }
  release(destroy?: boolean): void {
    if (this.released.length > 0) throw new Error('Release called on client which has already been released to the pool.');
    this.released.push(destroy === true);
  }
}

/**
 * A pool whose database can be made to refuse connections, accept them and then fail to listen, or
 * drop them just as they start listening.
 */
class FakePool {
  readonly clients: FakeClient[] = [];
  refuse = 0;
  failListen = 0;
  dropWhileListening = 0;
  silent = 0;
  /** When the database answers LISTEN; at once unless a test holds it back. */
  listening: Promise<void> = Promise.resolve();
  connect(): Promise<FakeClient> {
    if (this.refuse > 0) {
      this.refuse--;
      return Promise.reject(Object.assign(new Error('connection refused'), { code: 'ECONNREFUSED' }));
    }
    let trouble: Trouble = 'none';
    if (this.failListen > 0) {
      this.failListen--;
      trouble = 'failListen';
    } else if (this.dropWhileListening > 0) {
      this.dropWhileListening--;
      trouble = 'dropWhileListening';
    } else if (this.silent > 0) {
      this.silent--;
      trouble = 'silent';
    }
    const client = new FakeClient(trouble, this.listening);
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
  vi.useRealTimers();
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

  it('does not take a connection that dropped as it started listening for one that listens', async () => {
    vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    const pool = new FakePool();
    hub = new PlanEvents(pool as unknown as pg.Pool, { firstMs: 10, maxMs: 40 });
    const seen: string[] = [];
    await hub.subscribe(ORG, PROJECT, { userId: 'a', name: 'A' }, (event) => seen.push(event));
    pool.dropWhileListening = 1;
    pool.clients[0]!.emit('error', dropped());

    // The attempt whose connection dropped mid-start is given back and followed by another.
    await vi.waitFor(() => expect(pool.clients).toHaveLength(3), { timeout: 3000, interval: 10 });
    expect(pool.clients[1]!.released).toEqual([true]);
    await vi.waitFor(() => expect(seen).toContain('plan'), { timeout: 3000, interval: 10 });
    seen.length = 0;
    changed(pool.clients[2]!);
    expect(seen).toEqual(['plan']);
  });
});

describe('a project’s conversation', () => {
  const talk = (client: FakeClient, over: Record<string, unknown> = {}) =>
    client.emit('notification', { channel: 'almodeer_talk', payload: JSON.stringify({ org: ORG, project: PROJECT, channel: 'channel-1', ...over }) });

  it('is heard by those of its own project and organisation who have it open, and nobody is told that they do', async () => {
    const pool = new FakePool();
    const said = vi.spyOn(pool, 'query');
    hub = new PlanEvents(pool as unknown as pg.Pool, undefined, undefined, 10);
    const heard: (TalkEvent | null)[] = [];
    const elsewhere: unknown[] = [];
    const plan: string[] = [];
    const leave = await hub.subscribeTalk(ORG, PROJECT, (e) => heard.push(e));
    await hub.subscribeTalk('org-2', PROJECT, (e) => elsewhere.push(e));
    await hub.subscribeTalk(ORG, 'project-2', (e) => elsewhere.push(e));
    expect(pool.clients).toHaveLength(1);
    expect(said).not.toHaveBeenCalled();
    await hub.subscribe(ORG, PROJECT, { userId: 'a', name: 'A' }, (event) => plan.push(event));
    plan.length = 0;
    talk(pool.clients[0]!);
    expect(heard).toEqual([{ org: ORG, project: PROJECT, channel: 'channel-1' }]);
    expect(elsewhere).toEqual([]);
    // An open plan hears nothing of it, and neither does anyone of what is not a change of a channel.
    expect(plan).toEqual([]);
    pool.clients[0]!.emit('notification', { channel: 'almodeer_talk', payload: 'not json' });
    talk(pool.clients[0]!, { channel: undefined });
    expect(heard).toHaveLength(1);
    leave();
    talk(pool.clients[0]!, { channel: 'channel-2' });
    expect(heard).toHaveLength(1);
  });

  it('tells of the first change at once, of the rest together once the wait is over, and of each channel for itself', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const pool = new FakePool();
    hub = new PlanEvents(pool as unknown as pg.Pool, undefined, undefined, 500);
    const heard: string[] = [];
    await hub.subscribeTalk(ORG, PROJECT, (e) => heard.push(e ? `${e.channel}${e.proposal ? ' proposal' : ''}` : 'all'));
    for (let i = 0; i < 5; i++) talk(pool.clients[0]!);
    talk(pool.clients[0]!, { channel: 'channel-2' });
    talk(pool.clients[0]!, { proposal: true });
    expect(heard).toEqual(['channel-1', 'channel-2', 'channel-1 proposal']);
    await vi.advanceTimersByTimeAsync(499);
    expect(heard).toHaveLength(3);
    await vi.advanceTimersByTimeAsync(1);
    expect(heard.slice(3)).toEqual(['channel-1']);
    // Quiet again for a whole wait: the next change is told at once.
    await vi.advanceTimersByTimeAsync(500);
    talk(pool.clients[0]!);
    expect(heard.slice(4)).toEqual(['channel-1']);
  });

  it('is asked for again in full when the connection dropped, and keeps the server listening with no plan open', async () => {
    vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    const pool = new FakePool();
    hub = new PlanEvents(pool as unknown as pg.Pool, { firstMs: 10, maxMs: 40 }, undefined, 10);
    const heard: (TalkEvent | null)[] = [];
    await hub.subscribeTalk(ORG, PROJECT, (e) => heard.push(e));
    pool.refuse = 2;
    pool.clients[0]!.emit('error', dropped());
    await vi.waitFor(() => expect(heard).toEqual([null]), { timeout: 3000, interval: 10 });
    talk(pool.clients.at(-1)!);
    expect(heard).toHaveLength(2);
  });
});

describe('when the listening connection stops answering', () => {
  it('treats it as dropped, listens on another, and tells every open plan to fetch what it missed', async () => {
    vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    const pool = new FakePool();
    hub = new PlanEvents(pool as unknown as pg.Pool, { firstMs: 10, maxMs: 40 }, { everyMs: 20, timeoutMs: 30 });
    const seen: string[] = [];
    await hub.subscribe(ORG, PROJECT, { userId: 'a', name: 'A' }, (event) => seen.push(event));
    const first = pool.clients[0]!;

    // While it answers, it is checked again and again and kept.
    await vi.waitFor(() => expect(first.asked.length).toBeGreaterThanOrEqual(5), { timeout: 3000, interval: 10 });
    expect(pool.clients).toHaveLength(1);
    expect(first.released).toEqual([]);

    // A failover takes the database host away without closing the connection: no error ever comes.
    seen.length = 0;
    first.silent = true;
    await vi.waitFor(() => expect(pool.clients).toHaveLength(2), { timeout: 3000, interval: 10 });
    expect(first.released).toEqual([true]);
    await vi.waitFor(() => expect(seen).toContain('plan'), { timeout: 3000, interval: 10 });

    // And it listens again: the next change reaches the open plan.
    seen.length = 0;
    changed(pool.clients[1]!);
    expect(seen).toEqual(['plan']);
  });

  it('gives up on a connection from the pool that is just as silent, and listens on the next', async () => {
    vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    const pool = new FakePool();
    hub = new PlanEvents(pool as unknown as pg.Pool, { firstMs: 10, maxMs: 40 }, { everyMs: 60_000, timeoutMs: 30 });
    const seen: string[] = [];
    await hub.subscribe(ORG, PROJECT, { userId: 'a', name: 'A' }, (event) => seen.push(event));
    // The connection drops, and the first one the pool hands out next went silent in the same failover.
    pool.silent = 1;
    pool.clients[0]!.emit('error', dropped());
    await vi.waitFor(() => expect(pool.clients).toHaveLength(3), { timeout: 3000, interval: 10 });
    expect(pool.clients[1]!.asked).toEqual(['listen almodeer_plan']);
    expect(pool.clients[1]!.released).toEqual([true]);
    await vi.waitFor(() => expect(seen).toContain('plan'), { timeout: 3000, interval: 10 });
    seen.length = 0;
    changed(pool.clients[2]!);
    expect(seen).toEqual(['plan']);
  });

  it('closes it when stopping instead of waiting on it or handing it back to the pool still listening', async () => {
    vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    const pool = new FakePool();
    hub = new PlanEvents(pool as unknown as pg.Pool, undefined, { everyMs: 60_000, timeoutMs: 30 });
    await hub.subscribe(ORG, PROJECT, { userId: 'a', name: 'A' }, () => undefined);
    pool.clients[0]!.silent = true;
    await hub.stop();
    expect(pool.clients[0]!.asked).toContain('unlisten *');
    expect(pool.clients[0]!.released).toEqual([true]);
  });
});

describe('stopping while the connection is still starting to listen', () => {
  it('gives that connection back and leaves no timer running', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
    const pool = new FakePool();
    let answer!: () => void;
    pool.listening = new Promise((resolve) => {
      answer = resolve;
    });
    hub = new PlanEvents(pool as unknown as pg.Pool);
    const subscribed = hub.subscribe(ORG, PROJECT, { userId: 'a', name: 'A' }, () => undefined);
    await vi.waitFor(() => expect(pool.clients).toHaveLength(1));
    const stopped = hub.stop();
    answer();
    await stopped;
    await subscribed;
    expect(pool.clients[0]!.released).toHaveLength(1);
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('a browser’s stream', () => {
  it('stays open while the database cannot answer the access check, and ends only when the answer is no', async () => {
    let beat = 0;
    const written: string[] = [];
    const stream = {
      aborted: false,
      closed: false,
      sleep: () => Promise.resolve(beat++),
      write: (text: string) => Promise.resolve(written.push(text)),
    };
    // The check falls due every other beat; while the database is away it is asked again each beat.
    const answers: (boolean | 'away')[] = ['away', 'away', true, false];
    const askedAt: number[] = [];
    const sees = () => {
      askedAt.push(beat);
      const answer = answers.shift();
      return answer === 'away' ? Promise.reject(Object.assign(new Error('the database system is starting up'), { code: '57P03' })) : Promise.resolve(answer === true);
    };
    await holdOpen(stream, sees, 1);
    expect(askedAt).toEqual([2, 3, 4, 6]);
    // Every beat before the refusal said the stream was still there.
    expect(written).toEqual(Array.from({ length: 5 }, () => ': still here\n\n'));
  });

  it('ends at once when the server is stopping, not at its next beat', async () => {
    const hub = new PlanEvents({ on: () => undefined } as unknown as pg.Pool);
    const stream = { aborted: false, closed: false, sleep: () => new Promise(() => undefined), write: () => Promise.reject(new Error('nothing is said after the end')) };
    const held = holdOpen(stream, () => Promise.resolve(true), 60_000, hub.ended);
    hub.endStreams();
    await held;
  });
});
