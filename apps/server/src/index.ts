import { serve } from '@hono/node-server';
import { createPool } from '@almodeer/db';
import { createApp } from './app';
import { loadEnv } from './env';
import { log } from './logger';

const env = loadEnv();
const pools = { app: createPool(env.DATABASE_URL), auth: createPool(env.AUTH_DATABASE_URL, 5) };
const { app } = createApp(env, pools);

const server = serve({ fetch: app.fetch, port: env.PORT }, (info) => {
  log('info', 'server.start', { port: info.port, devSignIn: env.devSignIn });
});

const shutdown = () => {
  server.close();
  void Promise.all([pools.app.end(), pools.auth.end()]).then(() => process.exit(0));
};
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
