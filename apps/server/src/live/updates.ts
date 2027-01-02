/**
 * Live updates for every open page. The database announces each change on the `almodeer_plan` channel (migration 0226: ids, and for
 * whom it is) and each change of a conversation on `almodeer_talk` (migration 0112); this hub listens on one dedicated connection
 * and passes them on to the browsers they are for, one stream a browser (route.ts). What a person hears of is the
 * database's to say (hears.ts): nobody is told of a change to something they may not read, and a browser hears only that a
 * project changed, never what.
 *
 * If that connection drops, the hub keeps trying to listen again while anyone has a page open, then tells every open page to ask
 * again, because changes made in the meantime were never announced to it. A connection that stops answering counts as dropped,
 * since a failover can take the database host away without closing it. Who has a project's Schedule open is shared between server
 * instances on `almodeer_presence`, so it is right however many servers run; nothing else says who is there. Each browser's stream
 * is held open by holdOpen, which a database outage does not end either.
 */
import { randomUUID } from 'node:crypto';
import { setMaxListeners } from 'node:events';
import type pg from 'pg';
import { talkEvent, type TalkEvent } from '@almodeer/domain';
import { log } from '../logger';
import { heardBy, NOTHING, readsProposals, type Change, type Hears } from './hears';

export interface Viewer {
  userId: string;
  name: string;
}

/** What a browser is told. `ready`: everything from here on is heard, and for how long before it nothing this person hears of has changed. */
export interface Told {
  ready: { quiet: number };
  /** A project, or with null something of the organisation's own. `words`: somebody is writing in it, and it stands as it did. `mine`: this person changed it, here or elsewhere. */
  changed: { project: string | null; words?: true; mine?: true };
  /** Something about the person themself: what they may open, or whether they are still signed in. */
  you: Record<string, never>;
  talk: { project: string; channel: string };
  proposal: { project: string; channel: string };
  /** Who has the Schedule open that this person has open. */
  presence: { viewers: Viewer[] };
}
export type Tell = <E extends keyof Told>(event: E, data: Told[E]) => void;

/** One open browser. */
export interface Listener {
  orgId: string;
  viewer: Viewer;
  /** The project whose Schedule stands open in it. */
  at: string | null;
  hears: Hears;
  /** Asks the database again what they hear of; null once they are nobody in the organisation any more. */
  read: () => Promise<Hears | null>;
  tell: Tell;
}

/**
 * While the same thing keeps changing, its open browsers are told of a change at once and then at most this often: each telling
 * is a request from every one of them.
 */
const CHANGE_WAIT_MS = 1_000;
const TALK_WAIT_MS = 500;
/** When each thing last changed is kept this long, for a browser that was away for a moment to hear whether it missed anything. */
const REMEMBER_MS = 30 * 60_000;

/** How often each instance repeats who has a Schedule open there, and how long another instance's word lasts. */
const ANNOUNCE_MS = 30_000;
const PRESENCE_TTL_MS = 75_000;
/** How often an open stream says it is still there, so proxies do not close a quiet connection. */
const BEAT_MS = 25_000;

/** The parts of a server-sent event stream that holding it open needs. */
export interface OpenStream {
  readonly aborted: boolean;
  readonly closed: boolean;
  sleep(ms: number): Promise<unknown>;
  write(text: string): Promise<unknown>;
}

/**
 * Holds a browser's stream open until the browser leaves, or until the person isn't signed in or isn't in the organisation any
 * more, which is asked every other beat (about once a minute). Only a refusal ends the stream. A check the database cannot
 * answer, because it is restarting or failing over, is tried again at each beat until it answers: ending the stream then would
 * send the browser back while the database is still away, and a browser whose reconnect gets an error answer gives up for good.
 * When the server is stopping (`ending`), the stream ends at once and the browser connects again, to another server where there
 * is one. Each stream lets go of `ending` as it ends, so that nothing is kept of the browsers that came and went.
 */
export async function holdOpen(stream: OpenStream, still: () => Promise<boolean>, beatMs: number = BEAT_MS, ending?: AbortSignal): Promise<void> {
  let beats = 0;
  let checkDue = false;
  let wake = () => {};
  const beat = () =>
    new Promise<void>((resolve) => {
      wake = resolve;
      void stream.sleep(beatMs).then(() => resolve());
    });
  const stop = () => wake();
  ending?.addEventListener('abort', stop);
  try {
    while (!stream.aborted && !stream.closed && !ending?.aborted) {
      await beat();
      if (ending?.aborted || stream.aborted || stream.closed) return;
      if (++beats % 2 === 0) checkDue = true;
      if (checkDue) {
        const answer = await still().catch(() => null);
        if (answer === false) return;
        checkDue = answer === null;
      }
      await stream.write(': still here\n\n');
    }
  } finally {
    ending?.removeEventListener('abort', stop);
  }
}

/**
 * After the listening connection drops, how long to wait before listening again. The wait doubles
 * each time the database is still away, up to maxMs, so a long outage is not hammered.
 */
export interface Reconnect {
  firstMs: number;
  maxMs: number;
}
const RECONNECT: Reconnect = { firstMs: 1_000, maxMs: 30_000 };

/**
 * How the hub makes sure its listening connection still works. That connection only receives, so
 * when a failover takes the database host away without closing it, nothing is ever sent that could
 * fail and the connection looks open for good. So every everyMs it is asked a question, and one that
 * does not answer within timeoutMs is treated as dropped. The same failover leaves idle connections
 * in the pool just as silent, so starting to listen on one is given up after timeoutMs too.
 */
export interface ListenerCheck {
  everyMs: number;
  timeoutMs: number;
}
const LISTENER_CHECK: ListenerCheck = { everyMs: 30_000, timeoutMs: 10_000 };

type Listening = { client: pg.PoolClient; release: (destroy: boolean) => void };

/** Runs the query, failing if the connection errors or does not answer within ms. */
async function ask(client: pg.PoolClient, text: string, ms: number): Promise<void> {
  let timer: NodeJS.Timeout | undefined;
  const late = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error(`the database did not answer "${text}" within ${ms} ms`)), ms);
  });
  try {
    await Promise.race([client.query(text), late]);
  } finally {
    clearTimeout(timer);
  }
}

const answers = (client: pg.PoolClient, text: string, ms: number): Promise<boolean> => ask(client, text, ms).then(() => true, () => false);

export interface Waits {
  changeMs: number;
  talkMs: number;
}
const WAITS: Waits = { changeMs: CHANGE_WAIT_MS, talkMs: TALK_WAIT_MS };

/** What was heard from the database, and whom it is passed on to. */
type Heard = { of: 'change'; change: Change } | { of: 'talk'; change: TalkEvent };

/** What a change is known by: the same one again is told together with the first. */
const nameOf = ({ of, change }: Heard): string =>
  of === 'talk' ? `${change.channel}:${change.proposal === true}` : `${change.org}:${change.project ?? ''}:${change.for}:${change.words === true}:${change.who ?? ''}:${change.by ?? ''}`;

const changeIn = (payload: string): Change | null => {
  try {
    const said = JSON.parse(payload) as Partial<Change> | null;
    if (!said || (!said.who && !said.org)) return null;
    return { org: said.org ?? null, project: said.project ?? null, for: said.for ?? 'all', who: said.who ?? null, by: said.by ?? null, ...(said.words ? { words: true as const } : {}) };
  } catch {
    return null;
  }
};

export class LiveUpdates {
  private readonly instance = randomUUID();
  private readonly listeners = new Set<Listener>();
  /** What was told of less than a wait ago, and whether it has changed since. */
  private readonly told = new Map<string, { again: Heard | null; timer: NodeJS.Timeout }>();
  /** When each thing last changed, as far as this server heard. */
  private readonly changedAt = new Map<string, { change: Change; at: number }>();
  /** Since when nothing was missed. */
  private since = Infinity;
  /** project → instance → who has its Schedule open there, and when it said so. */
  private readonly remote = new Map<string, Map<string, { viewers: Viewer[]; at: number }>>();
  /** The listening connection, and how to hand it back to the pool exactly once. */
  private listener: Listening | null = null;
  private connecting: Promise<void> | null = null;
  private timer: NodeJS.Timeout | null = null;
  private retry: NodeJS.Timeout | null = null;
  private nextCheck: NodeJS.Timeout | null = null;
  private retryMs: number;
  /**
   * Set while the listening connection is down. Changes announced meanwhile never reached this
   * server, so once it listens again every open page is told to ask again.
   */
  private missed = false;
  private stopped = false;
  private readonly stopping = new AbortController();
  /** Comes when the server is stopping: every stream held open by holdOpen ends then. */
  readonly ending = this.stopping.signal;

  constructor(
    private readonly pool: pg.Pool,
    private readonly reconnect: Reconnect = RECONNECT,
    private readonly check: ListenerCheck = LISTENER_CHECK,
    private readonly waits: Waits = WAITS,
  ) {
    this.retryMs = reconnect.firstMs;
    // Each open stream waits for it, and there is no end to how many people may be here.
    setMaxListeners(0, this.ending);
  }

  endStreams(): void {
    this.stopping.abort();
  }

  /** Starts listening when the first page opens, so a server nobody watches holds no connection. */
  private ensureListening(): Promise<void> {
    if (this.listener || this.stopped) return Promise.resolve();
    this.connecting ??= this.connect().finally(() => {
      this.connecting = null;
    });
    return this.connecting;
  }

  private async connect(): Promise<void> {
    const client = await this.pool.connect();
    // A dropped connection can report more than one error, and the pool refuses a second release.
    let released = false;
    const listener: Listening = {
      client,
      release: (destroy: boolean) => {
        if (released) return;
        released = true;
        client.release(destroy);
      },
    };
    client.on('notification', (n) => this.onNotification(n.channel, n.payload));
    client.on('error', (error: Error & { code?: string }) => {
      if (released) return;
      log('warn', 'live.connection_lost', { code: error.code });
      this.lose(listener);
    });
    try {
      await ask(client, 'listen almodeer_plan', this.check.timeoutMs);
      await ask(client, 'listen almodeer_talk', this.check.timeoutMs);
      await ask(client, 'listen almodeer_presence', this.check.timeoutMs);
      // The connection can drop in the same read as the answer to LISTEN. Its error handler has then
      // already run and, with no listener yet, scheduled nothing, so this attempt counts as failed.
      if (released) throw new Error('the listening connection dropped while it was starting');
    } catch (error) {
      // Otherwise every failed attempt while the database is away would keep a connection from the pool.
      listener.release(true);
      throw error;
    }
    // stop() was called while this connection was starting to listen. It has already cleared the
    // timers and only waits for this attempt to end, so the connection is closed here and no timer
    // is started.
    if (this.stopped) {
      listener.release(true);
      return;
    }
    this.listener = listener;
    this.retryMs = this.reconnect.firstMs;
    this.timer ??= setInterval(() => this.tick(), ANNOUNCE_MS);
    this.scheduleCheck(listener);
    this.since = Date.now();
    this.changedAt.clear();
    if (this.missed) {
      this.missed = false;
      for (const one of this.listeners) one.tell('ready', { quiet: 0 });
      for (const project of this.schedulesOpen()) this.announce(project);
    }
  }

  /**
   * Gives back a listening connection that dropped and, if it was the one in use, tries to listen
   * again on another.
   */
  private lose(listener: Listening) {
    listener.release(true);
    if (this.listener !== listener) return;
    this.listener = null;
    this.missed = true;
    if (this.nextCheck) clearTimeout(this.nextCheck);
    this.nextCheck = null;
    this.scheduleRetry();
  }

  /**
   * Asks the listening connection to LISTEN on a channel it already listens on: a no-op that still
   * needs an answer, and that keeps the connection showing as the listener in pg_stat_activity.
   */
  private scheduleCheck(listener: Listening) {
    this.nextCheck = setTimeout(() => {
      this.nextCheck = null;
      void answers(listener.client, 'listen almodeer_presence', this.check.timeoutMs).then((ok) => {
        if (this.stopped || this.listener !== listener) return;
        if (ok) return this.scheduleCheck(listener);
        log('warn', 'live.connection_silent', { timeoutMs: this.check.timeoutMs });
        this.lose(listener);
      });
    }, this.check.everyMs);
  }

  /** Tries to listen again while anyone has a page open, until the database answers. */
  private scheduleRetry() {
    if (this.stopped || this.retry || this.listeners.size === 0) return;
    const wait = this.retryMs;
    this.retryMs = Math.min(wait * 2, this.reconnect.maxMs);
    this.retry = setTimeout(() => {
      this.retry = null;
      this.ensureListening().catch((error: Error & { code?: string }) => {
        log('warn', 'live.reconnect_failed', { code: error.code });
        this.scheduleRetry();
      });
    }, wait);
  }

  private onNotification(channel: string, payload: string | undefined) {
    if (!payload) return;
    if (channel === 'almodeer_talk') {
      const change = talkEvent(payload);
      if (change) this.onHeard({ of: 'talk', change }, this.waits.talkMs);
      return;
    }
    if (channel === 'almodeer_plan') {
      const change = changeIn(payload);
      if (!change) return;
      this.changedAt.set(nameOf({ of: 'change', change }), { change, at: Date.now() });
      this.onHeard({ of: 'change', change }, this.waits.changeMs);
      return;
    }
    let message: { project?: string; instance?: string; viewers?: Viewer[] };
    try {
      message = JSON.parse(payload) as typeof message;
    } catch {
      return;
    }
    if (!message.project || !message.instance || message.instance === this.instance) return;
    const byInstance = this.remote.get(message.project) ?? new Map<string, { viewers: Viewer[]; at: number }>();
    if (message.viewers && message.viewers.length > 0) byInstance.set(message.instance, { viewers: message.viewers, at: Date.now() });
    else byInstance.delete(message.instance);
    this.remote.set(message.project, byInstance);
    this.pushPresence(message.project);
  }

  /** Passes a change on at once, or, where the same thing was told of a moment ago, once the wait is over. */
  private onHeard(heard: Heard, waitMs: number) {
    const name = nameOf(heard);
    const waiting = this.told.get(name);
    if (waiting) {
      waiting.again = heard;
      return;
    }
    for (const one of this.listeners) void this.pass(one, heard);
    const next: { again: Heard | null; timer: NodeJS.Timeout } = {
      again: null,
      timer: setTimeout(() => {
        this.told.delete(name);
        if (next.again) this.onHeard(next.again, waitMs);
      }, waitMs),
    };
    this.told.set(name, next);
  }

  /** Tells one browser of a change, where it is one that its person hears of. What the hub doesn't know of them yet is asked of the database first. */
  private async pass(one: Listener, heard: Heard): Promise<void> {
    if (heard.of === 'change' && heard.change.who !== null) {
      if (heard.change.who !== one.viewer.userId) return;
      // Where they belong may have changed, and whether they are signed in. They hear of it either way, and ask.
      await this.askAgain(one);
      return one.tell('you', {});
    }
    if (heard.change.org !== one.orgId) return;
    if (heard.of === 'talk') {
      const { project, channel, proposal } = heard.change;
      // A channel made since, by its first message. Whether this person reads it is the database's to say.
      if (!one.hears.channels.has(channel) && one.hears.projects.has(project)) await this.askAgain(one);
      if (!one.hears.channels.has(channel) || (proposal && !readsProposals(one.hears, project))) return;
      return one.tell(proposal ? 'proposal' : 'talk', { project, channel });
    }
    const { change } = heard;
    // A project that was made since, which whoever leads the organisation may see without being on it.
    if (change.project !== null && one.hears.leads && !one.hears.projects.has(change.project)) await this.askAgain(one);
    if (heardBy(one.hears, change)) one.tell('changed', { project: change.project, ...(change.words ? { words: true as const } : {}), ...(change.by === one.viewer.userId ? { mine: true as const } : {}) });
  }

  /** A database that can't answer now leaves it as it was: the stream asks again within a minute. */
  private async askAgain(one: Listener): Promise<void> {
    try {
      one.hears = (await one.read()) ?? NOTHING;
    } catch {
      log('warn', 'live.check_failed');
    }
  }

  /** For how long nothing that this person hears of has changed, as far as this server knows. */
  private quietFor({ orgId, viewer, hears }: Listener): number {
    let last = Math.max(this.since, Date.now() - REMEMBER_MS);
    for (const { change, at } of this.changedAt.values()) {
      if (at > last && (change.who !== null ? change.who === viewer.userId : change.org === orgId && heardBy(hears, change))) last = at;
    }
    return Math.max(0, Date.now() - last);
  }

  private schedulesOpen(): Set<string> {
    return new Set([...this.listeners].flatMap(({ at }) => at ?? []));
  }

  /** Who has the Schedule open on this server, each person once. */
  private here(projectId: string): Viewer[] {
    const all = new Map<string, Viewer>();
    for (const { at, viewer } of this.listeners) if (at === projectId) all.set(viewer.userId, viewer);
    return [...all.values()];
  }

  /** Who has the Schedule open, on every server, each person once. */
  viewers(projectId: string): Viewer[] {
    const all = new Map(this.here(projectId).map((v) => [v.userId, v]));
    for (const entry of this.remote.get(projectId)?.values() ?? []) for (const v of entry.viewers) all.set(v.userId, v);
    return [...all.values()].sort((a, b) => a.name.localeCompare(b.name));
  }

  private pushPresence(projectId: string) {
    const viewers = this.viewers(projectId);
    for (const one of this.listeners) if (one.at === projectId) one.tell('presence', { viewers });
  }

  private announce(projectId: string) {
    const payload = JSON.stringify({ instance: this.instance, project: projectId, viewers: this.here(projectId) });
    this.pool.query('select pg_notify($1, $2)', ['almodeer_presence', payload]).catch(() => undefined);
  }

  private tick() {
    const now = Date.now();
    for (const [projectId, byInstance] of this.remote) {
      let changed = false;
      for (const [instance, entry] of byInstance) {
        if (now - entry.at > PRESENCE_TTL_MS) {
          byInstance.delete(instance);
          changed = true;
        }
      }
      if (byInstance.size === 0) this.remote.delete(projectId);
      if (changed) this.pushPresence(projectId);
    }
    for (const projectId of this.schedulesOpen()) this.announce(projectId);
    for (const [name, { at }] of this.changedAt) if (now - at > REMEMBER_MS) this.changedAt.delete(name);
  }

  /**
   * Starts telling a browser what changes, `ready` first; the returned function stops it. Stopping twice is harmless: a stream
   * stops once when the browser leaves and again when its loop ends, and by then someone else may have opened the same page.
   */
  async open(one: Listener): Promise<() => void> {
    await this.ensureListening();
    this.listeners.add(one);
    one.tell('ready', { quiet: this.quietFor(one) });
    const { at } = one;
    const shown = () => {
      if (!at) return;
      this.announce(at);
      this.pushPresence(at);
    };
    shown();
    return () => {
      if (this.listeners.delete(one)) shown();
    };
  }

  async stop(): Promise<void> {
    this.stopped = true;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    if (this.retry) clearTimeout(this.retry);
    this.retry = null;
    if (this.nextCheck) clearTimeout(this.nextCheck);
    this.nextCheck = null;
    for (const waiting of this.told.values()) clearTimeout(waiting.timer);
    this.told.clear();
    await this.connecting?.catch(() => undefined);
    const listener = this.listener;
    this.listener = null;
    if (listener) {
      // A connection that does not stop listening, or stays silent, is closed instead of going back
      // to the pool still listening, and shutting down does not wait on it.
      const stopped = await answers(listener.client, 'unlisten *', this.check.timeoutMs);
      listener.release(!stopped);
    }
  }
}
