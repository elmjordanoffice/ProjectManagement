/**
 * The live-updates hub: who is told of which change, and what a browser that was away is told when it comes back. When its
 * database connection drops it keeps trying to listen again while anyone has a page open, gives back every connection it cannot
 * use, and once it listens again tells every open page to ask again, because changes made meanwhile were never announced to it. A
 * connection that stops answering, as when a failover takes the database host away without closing
 * it, counts as dropped. And a browser's stream, which an access check the database cannot answer
 * does not end.
 */
import { EventEmitter } from 'node:events';
import type pg from 'pg';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Hears } from './hears';
import { holdOpen, LiveUpdates, type Listener, type Told } from './updates';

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
const said = (client: FakeClient, change: object) => client.emit('notification', { channel: 'almodeer_plan', payload: JSON.stringify(change) });
const changed = (client: FakeClient) => said(client, { org: ORG, project: PROJECT, for: 'ours' });
/** What is asked of the database again is answered a moment later. */
const answered = () => new Promise((resolve) => setImmediate(resolve));

const TEAM: Hears = { projects: new Map([[PROJECT, 'ours']]), channels: new Set(['channel-1', 'channel-2']), member: true, leads: false };
/** A browser of somebody's, and what it was told, by name with what came with it. */
function browser(o: Partial<Omit<Listener, 'tell'>> = {}) {
  const heard: string[] = [];
  const one: Listener = { orgId: ORG, viewer: { userId: 'a', name: 'A' }, at: null, hears: TEAM, read: () => Promise.resolve(one.hears), tell: (event, data) => void heard.push(event === 'ready' || event === 'you' ? event : `${event} ${words(data)}`), ...o };
  return { one, heard };
}
const words = (data: object) => Object.values(data as Told['changed']).join(' ');
const PLAN = `changed ${PROJECT}`;

let hub: LiveUpdates | undefined;
afterEach(async () => {
  vi.useRealTimers();
  await hub?.stop();
  hub = undefined;
  vi.restoreAllMocks();
});

describe('when the listening connection drops', () => {
  it('keeps trying while the database is away, then tells every open page to ask for what it missed', async () => {
    vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    const pool = new FakePool();
    hub = new LiveUpdates(pool as unknown as pg.Pool, { firstMs: 10, maxMs: 40 });
    const { one, heard: first } = browser();
    const { one: other, heard: second } = browser({ viewer: { userId: 'b', name: 'B' } });
    await hub.open(one);
    await hub.open(other);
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
    expect(first).toEqual(['ready']);
    expect(second).toEqual(['ready']);

    // And it listens again: the next change reaches both.
    first.length = 0;
    second.length = 0;
    changed(pool.clients[2]!);
    await answered();
    expect(first).toEqual([PLAN]);
    expect(second).toEqual([PLAN]);
  });

  it('stops trying once nobody has a page open, and listens again for the next person', async () => {
    vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    const pool = new FakePool();
    hub = new LiveUpdates(pool as unknown as pg.Pool, { firstMs: 10, maxMs: 40 });
    const leave = await hub.open(browser().one);
    leave();
    pool.refuse = 1_000;
    pool.clients[0]!.emit('error', dropped());
    await new Promise((resolve) => setTimeout(resolve, 100));
    // No attempts were made, so all the refusals are still waiting.
    expect(pool.refuse).toBe(1_000);

    pool.refuse = 0;
    const { one, heard } = browser();
    await hub.open(one);
    expect(pool.clients).toHaveLength(2);
    changed(pool.clients[1]!);
    await answered();
    expect(heard).toEqual(['ready', PLAN]);
  });

  it('does not take a connection that dropped as it started listening for one that listens', async () => {
    vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    const pool = new FakePool();
    hub = new LiveUpdates(pool as unknown as pg.Pool, { firstMs: 10, maxMs: 40 });
    const { one, heard: seen } = browser();
    await hub.open(one);
    seen.length = 0;
    pool.dropWhileListening = 1;
    pool.clients[0]!.emit('error', dropped());

    // The attempt whose connection dropped mid-start is given back and followed by another.
    await vi.waitFor(() => expect(pool.clients).toHaveLength(3), { timeout: 3000, interval: 10 });
    expect(pool.clients[1]!.released).toEqual([true]);
    await vi.waitFor(() => expect(seen).toContain('ready'), { timeout: 3000, interval: 10 });
    seen.length = 0;
    changed(pool.clients[2]!);
    await answered();
    expect(seen).toEqual([PLAN]);
  });
});

describe('who is told of a change', () => {
  const open = async (people: Record<string, Partial<Listener>>) => {
    const pool = new FakePool();
    hub = new LiveUpdates(pool as unknown as pg.Pool);
    const all = Object.entries(people).map(([name, o]) => [name, browser({ viewer: { userId: name, name }, ...o })] as const);
    for (const [, { one, heard }] of all) {
      await hub.open(one);
      heard.length = 0;
    }
    return {
      client: pool.clients[0]!,
      /** Who was told, and what, since it was last asked. */
      told: async () => {
        await answered();
        return Object.fromEntries(all.flatMap(([name, { heard }]) => (heard.length ? [[name, heard.splice(0)]] : [])));
      },
    };
  };
  const on = (reads: 'managers' | 'ours' | 'all', over: Partial<Hears> = {}): Partial<Listener> => ({ hears: { ...TEAM, projects: new Map([[PROJECT, reads]]), ...over } });

  it('is who may read something of it: what is our own side’s never reaches a client, nor a manager’s draft the team', async () => {
    const { client, told } = await open({
      layla: on('managers'),
      yousef: on('ours'),
      salma: on('all', { member: false }),
      noura: on('all', { leads: true }),
      elsewhere: { orgId: 'org-2' },
    });
    for (const [audience, names] of Object.entries({ all: ['layla', 'yousef', 'salma', 'noura'], ours: ['layla', 'yousef'], managers: ['layla'], leads: ['layla', 'noura'] })) {
      said(client, { org: ORG, project: PROJECT, for: audience });
      expect([audience, await told()]).toEqual([audience, Object.fromEntries(names.map((name) => [name, [PLAN]]))]);
    }
    // Something of the organisation's own isn't a guest's.
    said(client, { org: ORG, for: 'org' });
    expect(Object.keys(await told())).toEqual(['layla', 'yousef', 'noura']);
    // A project that isn't theirs, and a payload that says nothing.
    said(client, { org: ORG, project: 'project-2', for: 'ours' });
    said(client, {});
    client.emit('notification', { channel: 'almodeer_plan', payload: 'not json' });
    expect(await told()).toEqual({});
  });

  it('is told that somebody is writing, which the pages that show no such words can leave for later', async () => {
    const { client, told } = await open({ layla: on('managers') });
    said(client, { org: ORG, project: PROJECT, for: 'ours', words: true });
    expect(await told()).toEqual({ layla: [`${PLAN} true`] });
  });

  it('is told that it was their own change, and nobody else whose it was', async () => {
    const { client, told } = await open({ layla: on('managers'), hana: on('managers') });
    said(client, { org: ORG, project: PROJECT, for: 'ours', by: 'layla' });
    said(client, { org: ORG, project: PROJECT, for: 'ours', by: 'yousef' });
    expect(await told()).toEqual({ layla: [`${PLAN} true`, PLAN], hana: [PLAN, PLAN] });
  });

  it('is the person themself where it is about their own place, in every organisation, and what they hear of is asked again first', async () => {
    const taken = { projects: new Map(), channels: new Set<string>() };
    const { client, told } = await open({
      sara: { ...on('ours'), read: () => Promise.resolve({ ...TEAM, ...taken }) },
      yousef: on('ours'),
    });
    said(client, { org: ORG, who: 'sara' });
    expect(await told()).toEqual({ sara: ['you'] });
    // Taken off the project, she hears no more of it, though her page still stands there.
    said(client, { org: ORG, project: PROJECT, for: 'all' });
    expect(await told()).toEqual({ yousef: [PLAN] });
    // A session that ended names no organisation.
    said(client, { who: 'yousef' });
    expect(await told()).toEqual({ yousef: ['you'] });
  });

  it('hears nothing more once they are in the organisation no longer, and is told still while the database can’t say', async () => {
    vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    const { client, told } = await open({ gone: { ...on('managers'), read: () => Promise.resolve(null) }, away: { ...on('managers'), read: () => Promise.reject(new Error('the database is away')) } });
    said(client, { org: ORG, who: 'gone' });
    said(client, { org: ORG, who: 'away' });
    expect(await told()).toEqual({ gone: ['you'], away: ['you'] });
    said(client, { org: ORG, project: PROJECT, for: 'all' });
    expect(await told()).toEqual({ away: [PLAN] });
  });

  it('is whoever leads the organisation also for a project that was made since', async () => {
    const more = { ...TEAM, leads: true, projects: new Map([[PROJECT, 'all'], ['project-2', 'all']]) } as Hears;
    const { client, told } = await open({ noura: { ...on('all', { leads: true }), read: () => Promise.resolve(more) }, yousef: on('ours') });
    said(client, { org: ORG, project: 'project-2', for: 'all' });
    expect(await told()).toEqual({ noura: ['changed project-2'] });
  });

  it('hears of a conversation by its channels alone, and a party never that something is proposed', async () => {
    const talk = (over: object = {}) => client.emit('notification', { channel: 'almodeer_talk', payload: JSON.stringify({ org: ORG, project: PROJECT, channel: 'channel-1', ...over }) });
    const made = { ...TEAM, channels: new Set(['channel-9']) };
    const { client, told } = await open({ layla: on('managers'), vendor: on('all'), outside: on('ours', { channels: new Set() }), elsewhere: { orgId: 'org-2' }, hana: { ...on('ours', { channels: new Set() }), read: () => Promise.resolve(made) } });
    const at = (kind: string, channel = 'channel-1') => [`${kind} ${PROJECT} ${channel}`];
    talk();
    expect(await told()).toEqual({ layla: at('talk'), vendor: at('talk') });
    talk({ proposal: true });
    expect(await told()).toEqual({ layla: at('proposal') });
    // One that was made since, by its first message: the database says who reads it.
    talk({ channel: 'channel-9' });
    expect(await told()).toEqual({ hana: at('talk', 'channel-9') });
  });
});

describe('a thing that keeps changing', () => {
  it('is told of at once, then with the rest together once the wait is over, and each thing by itself', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const pool = new FakePool();
    hub = new LiveUpdates(pool as unknown as pg.Pool, undefined, undefined, { changeMs: 1000, talkMs: 500 });
    const { one, heard } = browser();
    await hub.open(one);
    heard.length = 0;
    const client = pool.clients[0]!;
    const talk = (over: object = {}) => client.emit('notification', { channel: 'almodeer_talk', payload: JSON.stringify({ org: ORG, project: PROJECT, channel: 'channel-1', ...over }) });
    for (let i = 0; i < 5; i++) talk();
    for (let i = 0; i < 5; i++) changed(client);
    talk({ channel: 'channel-2' });
    await answered();
    expect(heard.splice(0)).toEqual([`talk ${PROJECT} channel-1`, PLAN, `talk ${PROJECT} channel-2`]);
    await vi.advanceTimersByTimeAsync(499);
    expect(heard).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    expect(heard.splice(0)).toEqual([`talk ${PROJECT} channel-1`]);
    await vi.advanceTimersByTimeAsync(500);
    expect(heard.splice(0)).toEqual([PLAN]);
    // Quiet again for a whole wait: the next change is told at once.
    await vi.advanceTimersByTimeAsync(1000);
    expect(heard).toEqual([]);
    changed(client);
    await answered();
    expect(heard).toEqual([PLAN]);
  });
});

describe('a browser that comes back', () => {
  it('hears for how long nothing of its own has changed, and nothing of what it may not know', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: 1_000_000 });
    const pool = new FakePool();
    hub = new LiveUpdates(pool as unknown as pg.Pool);
    const quiet = async (o: Partial<Listener> = {}) => {
      let said: number | undefined;
      const { one } = browser({ ...o, tell: (event, data) => event === 'ready' && (said = (data as Told['ready']).quiet) } as Partial<Listener>);
      (await hub!.open(one))();
      return said;
    };
    // The server has only begun to listen, so it can't say what was before.
    expect(await quiet()).toBe(0);
    vi.setSystemTime(1_060_000);
    expect(await quiet()).toBe(60_000);
    changed(pool.clients[0]!);
    vi.setSystemTime(1_090_000);
    expect(await quiet()).toBe(30_000);
    const client = { hears: { ...TEAM, member: false, projects: new Map([[PROJECT, 'all' as const]]) } };
    expect(await quiet(client)).toBe(90_000);
    said(pool.clients[0]!, { org: ORG, who: 'a' });
    expect(await quiet()).toBe(0);
    expect(await quiet({ viewer: { userId: 'b', name: 'B' } })).toBe(30_000);
  });
});

describe('who has the Schedule open', () => {
  it('is said to those who have it open too, and to nobody else', async () => {
    const pool = new FakePool();
    hub = new LiveUpdates(pool as unknown as pg.Pool);
    const names: string[][] = [];
    const there = (name: string) => browser({ viewer: { userId: name, name }, at: PROJECT, tell: (event, data) => event === 'presence' && names.push((data as Told['presence']).viewers.map((v) => v.name)) } as Partial<Listener>).one;
    const today = browser();
    await hub.open(today.one);
    await hub.open(there('Layla'));
    const leave = await hub.open(there('Yousef'));
    expect(names.at(-1)).toEqual(['Layla', 'Yousef']);
    // As a stream is stopped: when the browser leaves, and when its loop ends.
    leave();
    leave();
    expect(names.at(-1)).toEqual(['Layla']);
    expect(today.heard).toEqual(['ready']);
  });
});

describe('when the listening connection stops answering', () => {
  it('treats it as dropped, listens on another, and tells every open page to ask for what it missed', async () => {
    vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    const pool = new FakePool();
    hub = new LiveUpdates(pool as unknown as pg.Pool, { firstMs: 10, maxMs: 40 }, { everyMs: 20, timeoutMs: 30 });
    const { one, heard: seen } = browser();
    await hub.open(one);
    seen.length = 0;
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
    await vi.waitFor(() => expect(seen).toContain('ready'), { timeout: 3000, interval: 10 });

    // And it listens again: the next change reaches the open page.
    seen.length = 0;
    changed(pool.clients[1]!);
    await answered();
    expect(seen).toEqual([PLAN]);
  });

  it('gives up on a connection from the pool that is just as silent, and listens on the next', async () => {
    vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    const pool = new FakePool();
    hub = new LiveUpdates(pool as unknown as pg.Pool, { firstMs: 10, maxMs: 40 }, { everyMs: 60_000, timeoutMs: 30 });
    const { one, heard: seen } = browser();
    await hub.open(one);
    seen.length = 0;
    // The connection drops, and the first one the pool hands out next went silent in the same failover.
    pool.silent = 1;
    pool.clients[0]!.emit('error', dropped());
    await vi.waitFor(() => expect(pool.clients).toHaveLength(3), { timeout: 3000, interval: 10 });
    expect(pool.clients[1]!.asked).toEqual(['listen almodeer_plan']);
    expect(pool.clients[1]!.released).toEqual([true]);
    await vi.waitFor(() => expect(seen).toContain('ready'), { timeout: 3000, interval: 10 });
    seen.length = 0;
    changed(pool.clients[2]!);
    await answered();
    expect(seen).toEqual([PLAN]);
  });

  it('closes it when stopping instead of waiting on it or handing it back to the pool still listening', async () => {
    vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    const pool = new FakePool();
    hub = new LiveUpdates(pool as unknown as pg.Pool, undefined, { everyMs: 60_000, timeoutMs: 30 });
    await hub.open(browser().one);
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
    hub = new LiveUpdates(pool as unknown as pg.Pool);
    const subscribed = hub.open(browser().one);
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
  it('leaves nothing behind in the server once it has ended', async () => {
    const hub = new LiveUpdates({ on: () => undefined } as unknown as pg.Pool);
    const taken = vi.spyOn(hub.ending, 'removeEventListener');
    const stream = { aborted: false, closed: false, sleep: () => Promise.resolve(), write: () => Promise.resolve() };
    await holdOpen(stream, () => Promise.resolve(false), 1, hub.ending);
    expect(taken).toHaveBeenCalledTimes(1);
  });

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
    const hub = new LiveUpdates({ on: () => undefined } as unknown as pg.Pool);
    const stream = { aborted: false, closed: false, sleep: () => new Promise(() => undefined), write: () => Promise.reject(new Error('nothing is said after the end')) };
    const held = holdOpen(stream, () => Promise.resolve(true), 60_000, hub.ending);
    hub.endStreams();
    await held;
  });
});
