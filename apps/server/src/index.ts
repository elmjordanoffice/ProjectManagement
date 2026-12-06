import { serve } from '@hono/node-server';
import { createPool } from '@almodeer/db';
import { createApp } from './app';
import { loadEnv } from './env';
import { log } from './logger';

const env = loadEnv();
const pools = { app: createPool(env.DATABASE_URL), auth: createPool(env.AUTH_DATABASE_URL, 5) };
// The database can close an idle connection (a restart, a failover). The pool drops it and opens a
// new one on the next query; the server must not stop because of it.
for (const [name, pool] of Object.entries(pools)) {
  pool.on('error', (error: Error & { code?: string }) => log('warn', 'db.idle_connection_lost', { pool: name, code: error.code }));
}
const { app, worker, events } = createApp(env, pools);
if (env.ALMODEER_WORKER === '1') worker.start();

const server = serve({ fetch: app.fetch, port: env.PORT }, (info) => {
  log('info', 'server.start', { port: info.port, devSignIn: env.devSignIn });
});

const shutdown = () => {
  server.close();
  void Promise.all([worker.stop(), events.stop()])
    .then(() => Promise.all([pools.app.end(), pools.auth.end()]))
    .then(() => process.exit(0));
};
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
