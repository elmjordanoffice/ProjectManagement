/**
 * Live updates for the plan. The database announces every change on the `almodeer_plan` channel
 * (migration 0004: org and project ids only); this hub listens on one dedicated connection and
 * tells each open plan to refetch. If that connection drops, the hub keeps trying to listen again
 * while anyone has a plan open, then tells every open plan to refetch, because changes made in the
 * meantime were never announced to it. A connection that stops answering counts as dropped, since a
 * failover can take the database host away without closing it. Presence (who has the plan open) is
 * shared between server instances on `almodeer_presence`, so it is right however many servers run.
 * Each browser's stream is held open by holdOpen, which a database outage does not end either.
 *
 * The same connection hears `almodeer_talk` for the project conversation (migration 0112; docs/conversation.md
 * section 5.7): which channel changed, for a second set of subscribers that have no presence. Who has the
 * conversation open is announced to no one, on this server or any other.
 */
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { talkEvent, type TalkEvent } from '@almodeer/domain';
import { log } from './logger';

export interface Viewer {
  userId: string;
  name: string;
}

type Send = (event: 'plan' | 'presence', data: unknown) => void;

interface Subscriber {
  orgId: string;
  projectId: string;
  viewer: Viewer;
  send: Send;
}

/** Someone with a project's conversation open. `hear` is given null when changes may have been missed, so everything is asked for again. */
interface TalkSubscriber {
  orgId: string;
  hear: (change: TalkEvent | null) => void;
}

/**
 * While a channel is busy, its open browsers are told of a change at once and then at most this often, with
 * whatever changed in between told together: each telling is a request from every one of them.
 */
const TALK_WAIT_MS = 500;

/** How often each instance repeats who it has, and how long another instance's word lasts. */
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
 * Holds a browser's plan stream open until the browser leaves or the person no longer sees the
 * plan, which is checked every other beat (about once a minute). Only a refusal ends the stream. A
 * check the database cannot answer, because it is restarting or failing over, is tried again at
 * each beat until it answers: ending the stream then would send the browser back while the
 * database is still away, and a browser whose reconnect gets an error answer gives up for good.
 * The stream carries only "the plan changed" and who is looking, never the plan itself. When `ended`
 * comes, because the server is stopping, the stream ends at once and the browser connects again, to
 * another server where there is one.
 */
export async function holdOpen(stream: OpenStream, sees: () => Promise<boolean>, beatMs: number = BEAT_MS, ended?: Promise<void>): Promise<void> {
  let beats = 0;
  let checkDue = false;
  let over = false;
  void ended?.then(() => {
    over = true;
  });
  while (!stream.aborted && !stream.closed) {
    await (ended ? Promise.race([stream.sleep(beatMs), ended]) : stream.sleep(beatMs));
    if (over || stream.aborted || stream.closed) return;
    if (++beats % 2 === 0) checkDue = true;
    if (checkDue) {
      const answer = await sees().catch(() => null);
      if (answer === false) return;
      checkDue = answer === null;
    }
    await stream.write(': still here\n\n');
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

type Listener = { client: pg.PoolClient; release: (destroy: boolean) => void };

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

export class PlanEvents {
  private readonly instance = randomUUID();
  private readonly subscribers = new Map<string, Set<Subscriber>>();
  /** project → who has its conversation open on this server. */
  private readonly talkers = new Map<string, Set<TalkSubscriber>>();
  /** Channels told of a change less than talkWaitMs ago, with the last change since, if any. */
  private readonly told = new Map<string, { next: TalkEvent | null; timer: NodeJS.Timeout }>();
  /** project → instance → who it has open there, and when it said so. */
  private readonly remote = new Map<string, Map<string, { viewers: Viewer[]; at: number }>>();
  /** The listening connection, and how to hand it back to the pool exactly once. */
  private listener: Listener | null = null;
  private connecting: Promise<void> | null = null;
  private timer: NodeJS.Timeout | null = null;
  private retry: NodeJS.Timeout | null = null;
  private nextCheck: NodeJS.Timeout | null = null;
  private retryMs: number;
  /**
   * Set while the listening connection is down. Changes announced meanwhile never reached this
   * server, so once it listens again every open plan is told to fetch again.
   */
  private missed = false;
  private stopped = false;
  /** Comes when the server is stopping: every stream held open by holdOpen ends then. */
  readonly ended: Promise<void>;
  endStreams!: () => void;

  constructor(
    private readonly pool: pg.Pool,
    private readonly reconnect: Reconnect = RECONNECT,
    private readonly check: ListenerCheck = LISTENER_CHECK,
    private readonly talkWaitMs: number = TALK_WAIT_MS,
  ) {
    this.retryMs = reconnect.firstMs;
    this.ended = new Promise((resolve) => {
      this.endStreams = resolve;
    });
  }

  /** Starts listening when the first plan or conversation opens, so a server nobody watches holds no connection. */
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
    const listener: Listener = {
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
    if (this.missed) {
      this.missed = false;
      for (const [projectId, set] of this.subscribers) {
        for (const s of set) s.send('plan', { at: Date.now() });
        this.announce(projectId);
      }
      for (const set of this.talkers.values()) for (const s of set) s.hear(null);
    }
  }

  /**
   * Gives back a listening connection that dropped and, if it was the one in use, tries to listen
   * again on another.
   */
  private lose(listener: Listener) {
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
  private scheduleCheck(listener: Listener) {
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

  /** Tries to listen again while anyone has a plan or a conversation open, until the database answers. */
  private scheduleRetry() {
    if (this.stopped || this.retry || (this.subscribers.size === 0 && this.talkers.size === 0)) return;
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
      if (change) this.onTalk(change);
      return;
    }
    let message: { org?: string; project?: string; instance?: string; viewers?: Viewer[] };
    try {
      message = JSON.parse(payload) as typeof message;
    } catch {
      return;
    }
    if (!message.project) return;
    if (channel === 'almodeer_plan') {
      for (const s of this.subscribers.get(message.project) ?? []) if (s.orgId === message.org) s.send('plan', { at: Date.now() });
    } else if (channel === 'almodeer_presence' && message.instance && message.instance !== this.instance) {
      const byInstance = this.remote.get(message.project) ?? new Map<string, { viewers: Viewer[]; at: number }>();
      if (message.viewers && message.viewers.length > 0) byInstance.set(message.instance, { viewers: message.viewers, at: Date.now() });
      else byInstance.delete(message.instance);
      this.remote.set(message.project, byInstance);
      this.pushPresence(message.project);
    }
  }

  /** Tells the open conversations of a project at once, or, while the channel is busy, with what else changes before the wait is over. */
  private onTalk(change: TalkEvent) {
    if (!this.talkers.has(change.project)) return;
    const key = `${change.channel}:${change.proposal === true}`;
    const waiting = this.told.get(key);
    if (waiting) waiting.next = change;
    else this.tell(key, change);
  }

  private tell(key: string, change: TalkEvent) {
    for (const s of this.talkers.get(change.project) ?? []) if (s.orgId === change.org) s.hear(change);
    const waiting: { next: TalkEvent | null; timer: NodeJS.Timeout } = {
      next: null,
      timer: setTimeout(() => {
        this.told.delete(key);
        if (waiting.next) this.tell(key, waiting.next);
      }, this.talkWaitMs),
    };
    this.told.set(key, waiting);
  }

  /** Who has the plan open, on every server, each person once. */
  viewers(projectId: string): Viewer[] {
    const all = new Map<string, Viewer>();
    for (const s of this.subscribers.get(projectId) ?? []) all.set(s.viewer.userId, s.viewer);
    for (const entry of this.remote.get(projectId)?.values() ?? []) for (const v of entry.viewers) all.set(v.userId, v);
    return [...all.values()].sort((a, b) => a.name.localeCompare(b.name));
  }

  private pushPresence(projectId: string) {
    const viewers = this.viewers(projectId);
    for (const s of this.subscribers.get(projectId) ?? []) s.send('presence', { viewers });
  }

  private announce(projectId: string) {
    const local = new Map<string, Viewer>();
    for (const s of this.subscribers.get(projectId) ?? []) local.set(s.viewer.userId, s.viewer);
    const payload = JSON.stringify({ instance: this.instance, project: projectId, viewers: [...local.values()] });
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
    for (const projectId of this.subscribers.keys()) this.announce(projectId);
  }

  /**
   * Starts sending a plan's changes and presence; the returned function stops it. Stopping twice is
   * harmless: a stream stops once when the browser leaves and again when its loop ends, and by then
   * someone else may have opened the plan.
   */
  async subscribe(orgId: string, projectId: string, viewer: Viewer, send: Send): Promise<() => void> {
    await this.ensureListening();
    const subscriber: Subscriber = { orgId, projectId, viewer, send };
    let active = true;
    this.subscribersOf(projectId).add(subscriber);
    this.announce(projectId);
    this.pushPresence(projectId);
    return () => {
      if (!active) return;
      active = false;
      const set = this.subscribers.get(projectId);
      if (!set) return;
      set.delete(subscriber);
      if (set.size === 0) this.subscribers.delete(projectId);
      this.announce(projectId);
      this.pushPresence(projectId);
    };
  }

  /**
   * Starts telling someone which of a project's channels changed; the returned function stops it. Unlike a
   * plan's, it announces nothing about them, here or to another server.
   */
  async subscribeTalk(orgId: string, projectId: string, hear: TalkSubscriber['hear']): Promise<() => void> {
    await this.ensureListening();
    const subscriber: TalkSubscriber = { orgId, hear };
    const set = this.talkers.get(projectId) ?? new Set<TalkSubscriber>();
    set.add(subscriber);
    this.talkers.set(projectId, set);
    return () => {
      set.delete(subscriber);
      if (set.size === 0 && this.talkers.get(projectId) === set) this.talkers.delete(projectId);
    };
  }

  private subscribersOf(projectId: string): Set<Subscriber> {
    let set = this.subscribers.get(projectId);
    if (!set) {
      set = new Set<Subscriber>();
      this.subscribers.set(projectId, set);
    }
    return set;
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
