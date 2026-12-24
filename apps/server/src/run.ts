/**
 * Runs the server, with the background worker, without it, or as the worker alone (ALMODEER_WORKER), until
 * the host asks it to stop. index.ts and start.ts call it.
 */
import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import type { Server } from 'node:http';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import pg from 'pg';
import { createPool } from '@almodeer/db';
import { aiFromEnv, type FixtureSet } from '@almodeer/ai';
import { createApp } from './app';
import { checkUser, connectionFor, missingMigrations, reach } from './database';
import { loadEnv, SettingError, signInWays, type Env } from './env';
import { healthRoutes } from './health';
import { log } from './logger';
import { checkProvider } from './oidc';

/** The connections of one server. PostgreSQL holds about a hundred in all by default, so a second server and a worker fit beside it. */
const POOL = { app: 10, auth: 5 };

/** How long a load balancer is given to hear that this server is stopping, before it stops taking requests. */
const NOTICE_MS = 3_000;
/** How long requests and the job under way are given to finish: hosts stop a server by force about thirty seconds after they ask. */
const FINISH_MS = 20_000;

/** What must be true before a real copy takes its first request, each said in plain words when it is not. */
export async function checkBeforeServing(env: Env, source: Record<string, string | undefined> = process.env, waitMs?: number): Promise<void> {
  const serves = env.ALMODEER_WORKER !== 'only';
  const ways = signInWays(env);
  if (serves && !env.devSignIn && !ways.google && !ways.microsoft && !ways.oidc) {
    throw new SettingError(
      'Nobody could sign in: no sign-in provider is set. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET, or MICROSOFT_CLIENT_ID and MICROSOFT_CLIENT_SECRET, or OIDC_ISSUER, OIDC_CLIENT_ID and OIDC_CLIENT_SECRET for another provider. docs/deploy.md says how to get them.',
    );
  }
  if (serves) await checkProvider(env);
  const app = await reach('DATABASE_URL', env.DATABASE_URL, source, waitMs);
  try {
    await checkUser(app, 'DATABASE_URL', 'almodeer_app');
    const missing = await missingMigrations(app);
    if (missing.length > 0) {
      throw new SettingError(`The database is not ready for this version of Almodeer: ${missing.length} of its changes are still to be made. Run the prepare command once (node dist/start.js prepare), then start the server again.`);
    }
  } finally {
    await app.end();
  }
  const auth = await reach('AUTH_DATABASE_URL', env.AUTH_DATABASE_URL, source, waitMs);
  try {
    await checkUser(auth, 'AUTH_DATABASE_URL', 'almodeer_auth');
    if (serves && env.ALMODEER_SIGN_UP === 'invited' && env.ALMODEER_SIGN_UP_EMAILS.length === 0) {
      const someone = (await auth.query('select exists (select 1 from auth."user") as yes')).rows[0]!.yes === true;
      if (!someone) {
        throw new SettingError(
          'Nobody could open the first account: new accounts are for invited people alone, and nobody is here to invite them. Set ALMODEER_SIGN_UP_EMAILS to your own email address, or to a whole domain such as @example.com.',
        );
      }
    }
  } finally {
    await auth.end();
  }
}

export async function run(): Promise<void> {
  const env = loadEnv();
  // Development and test servers may start before their database is made, as the end-to-end tests' does.
  if (env.NODE_ENV === 'production') await checkBeforeServing(env);

  const pools = {
    app: createPool(connectionFor('DATABASE_URL', env.DATABASE_URL), POOL.app),
    auth: createPool(connectionFor('AUTH_DATABASE_URL', env.AUTH_DATABASE_URL), POOL.auth),
  };
  // The database can close an idle connection (a restart, a failover). The pool drops it and opens a
  // new one on the next query; the server must not stop because of it.
  for (const [name, pool] of Object.entries(pools) as [string, pg.Pool][]) {
    pool.on('error', (error: Error & { code?: string }) => log('warn', 'db.idle_connection_lost', { pool: name, code: error.code }));
  }
  // Tests only: hand-written answers for AI_PROVIDER=fixture, loaded from the module AI_FIXTURES names.
  const fixtures = env.AI_FIXTURES ? ((await import(pathToFileURL(path.resolve(env.AI_FIXTURES)).href)) as { fixtures: FixtureSet }).fixtures : undefined;
  const ai = aiFromEnv(process.env, fixtures);
  const { app, worker, events, pdf, files, health } = createApp(env, pools, { ai: () => ai });
  if (env.NODE_ENV === 'production') await files.check();
  if (env.ALMODEER_WORKER !== '0') worker.start();

  // The worker alone answers the health questions and nothing else, for a host that asks every container.
  const answers = env.ALMODEER_WORKER === 'only' ? new Hono().route('/', healthRoutes(health)) : app;
  const server = serve({ fetch: answers.fetch, port: env.PORT }, (info) => {
    log('info', 'server.start', { port: info.port, worker: env.ALMODEER_WORKER, devSignIn: env.devSignIn, deputy: ai.available ? 'on' : ai.reason });
  }) as Server;
  // A load balancer keeps connections open and sends the next request on one of them. The server must be the
  // one that waits longer, or now and then a request meets a connection just closed: a minute is common there.
  server.keepAliveTimeout = 75_000;
  server.headersTimeout = 80_000;

  let stopping = false;
  const stop = async () => {
    if (stopping) return;
    stopping = true;
    const began = Date.now();
    health.stopping = true;
    if (env.NODE_ENV === 'production') await new Promise((resolve) => setTimeout(resolve, NOTICE_MS));
    // No new connections; an idle one is closed. Open pages are let go, and connect again to another server.
    const answered = new Promise<void>((resolve) => server.close(() => resolve()));
    events.endStreams();
    const late = new Promise<void>((resolve) => setTimeout(resolve, FINISH_MS).unref());
    await Promise.race([answered, late]);
    server.closeAllConnections();
    await worker.stop(Math.max(0, FINISH_MS - (Date.now() - began - NOTICE_MS)));
    await Promise.race([Promise.all([events.stop(), pdf.stop()]).then(() => Promise.all([pools.app.end(), pools.auth.end()])), new Promise((resolve) => setTimeout(resolve, 3_000))]);
    log('info', 'server.stop', { ms: Date.now() - began });
    process.exit(0);
  };
  process.on('SIGTERM', () => void stop());
  process.on('SIGINT', () => void stop());
}
