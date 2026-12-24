/**
 * What a host asks a server about itself. /healthz answers while the process does, whatever else is wrong:
 * a host that restarted a server over a database it can't reach would only make things worse. /readyz says
 * whether to send people here: the database answers and has this version's changes. Neither says why not,
 * because anyone may ask.
 */
import { Hono } from 'hono';
import { log } from './logger';
import { missingMigrations, type Queryable } from './database';

const ANSWER_MS = 3_000;

export class Health {
  /** Set once the server has been asked to stop, so a load balancer sends the next person elsewhere. */
  stopping = false;
  /** Once this version's migrations have been seen applied they stay so, and later questions ask only whether the database answers. */
  private migrated = false;
  private asked: Promise<boolean> | null = null;

  constructor(private readonly db: Queryable) {}

  /** Several askers at once share one question, so asking often costs the database nothing. */
  ready(): Promise<boolean> {
    if (this.stopping) return Promise.resolve(false);
    this.asked ??= this.ask().finally(() => {
      this.asked = null;
    });
    return this.asked;
  }

  private async ask(): Promise<boolean> {
    let timer: NodeJS.Timeout | undefined;
    const late = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => reject(new Error('late')), ANSWER_MS);
    });
    try {
      await Promise.race([this.migrated ? this.db.query('select 1') : this.look(), late]);
      return this.migrated;
    } catch (error) {
      log('warn', 'health.not_ready', { code: String((error as { code?: unknown }).code ?? 'no_answer') });
      return false;
    } finally {
      clearTimeout(timer);
    }
  }

  private async look(): Promise<void> {
    const missing = await missingMigrations(this.db);
    if (missing.length > 0) log('warn', 'health.migrations_missing', { missing: missing.length });
    this.migrated = missing.length === 0;
  }
}

export function healthRoutes(health: Health): Hono {
  const app = new Hono();
  app.get('/healthz', (c) => c.json({ ok: true }));
  app.get('/readyz', async (c) => {
    c.header('cache-control', 'no-store');
    return (await health.ready()) ? c.json({ ready: true }) : c.json({ ready: false }, 503);
  });
  return app;
}
