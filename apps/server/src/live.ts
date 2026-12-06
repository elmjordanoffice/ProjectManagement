/**
 * Live updates for the plan. The database announces every change on the `almodeer_plan` channel
 * (migration 0004: org and project ids only); this hub listens on one dedicated connection and
 * tells each open plan to refetch. Presence (who has the plan open) is shared between server
 * instances on `almodeer_presence`, so it is right however many servers run.
 */
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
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

/** How often each instance repeats who it has, and how long another instance's word lasts. */
const ANNOUNCE_MS = 30_000;
const PRESENCE_TTL_MS = 75_000;

export class PlanEvents {
  private readonly instance = randomUUID();
  private readonly subscribers = new Map<string, Set<Subscriber>>();
  /** project → instance → who it has open there, and when it said so. */
  private readonly remote = new Map<string, Map<string, { viewers: Viewer[]; at: number }>>();
  private client: pg.PoolClient | null = null;
  private connecting: Promise<void> | null = null;
  private timer: NodeJS.Timeout | null = null;
  private stopped = false;

  constructor(private readonly pool: pg.Pool) {}

  /** Starts listening when the first plan opens, so a server nobody watches holds no connection. */
  private ensureListening(): Promise<void> {
    if (this.client || this.stopped) return Promise.resolve();
    this.connecting ??= this.connect().finally(() => {
      this.connecting = null;
    });
    return this.connecting;
  }

  private async connect(): Promise<void> {
    const client = await this.pool.connect();
    client.on('notification', (n) => this.onNotification(n.channel, n.payload));
    client.on('error', (error: Error & { code?: string }) => {
      log('warn', 'live.connection_lost', { code: error.code });
      this.client = null;
      client.release(true);
      if (!this.stopped && this.subscribers.size > 0) setTimeout(() => void this.ensureListening().catch(() => undefined), 1000);
    });
    await client.query('listen almodeer_plan');
    await client.query('listen almodeer_presence');
    this.client = client;
    this.timer ??= setInterval(() => this.tick(), ANNOUNCE_MS);
  }

  private onNotification(channel: string, payload: string | undefined) {
    if (!payload) return;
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
    await this.connecting?.catch(() => undefined);
    const client = this.client;
    this.client = null;
    if (client) {
      await client.query('unlisten *').catch(() => undefined);
      client.release();
    }
  }
}
