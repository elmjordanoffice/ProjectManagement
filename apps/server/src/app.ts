import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { secureHeaders } from 'hono/secure-headers';
import { serveStatic } from '@hono/node-server/serve-static';
import { trpcServer } from '@hono/trpc-server';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import type pg from 'pg';
import { createDb, DEMO } from '@almodeer/db';
import { createAuth } from './auth';
import type { Env } from './env';
import { appRouter } from './router';

export const ORG_HEADER = 'x-almodeer-org';

/** People in the demo organisation, offered on the development sign-in screen. */
const DEV_USERS = Object.values(DEMO.users).map((u) => ({ email: u.email, name: u.name, orgRole: u.orgRole, projectRole: u.projectRole }));

export function createApp(env: Env, pools: { app: pg.Pool; auth: pg.Pool }) {
  const db = createDb(pools.app);
  const auth = createAuth(env, pools.auth);
  const app = new Hono();

  app.use(
    '*',
    secureHeaders({
      contentSecurityPolicy: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:', 'blob:'],
        fontSrc: ["'self'", 'data:'],
        connectSrc: ["'self'"],
        frameAncestors: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'", 'https://accounts.google.com', 'https://login.microsoftonline.com'],
      },
      referrerPolicy: 'strict-origin-when-cross-origin',
    }),
  );
  // The development web server runs on another port; production serves the app from this origin.
  app.use('/api/*', cors({ origin: env.APP_ORIGIN, credentials: true }));
  app.use('/trpc/*', cors({ origin: env.APP_ORIGIN, credentials: true, allowHeaders: ['content-type', ORG_HEADER] }));

  app.get('/healthz', (c) => c.json({ ok: true }));

  app.get('/api/config', (c) =>
    c.json({
      providers: {
        google: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
        microsoft: Boolean(env.MICROSOFT_CLIENT_ID && env.MICROSOFT_CLIENT_SECRET),
      },
      devSignIn: env.devSignIn,
      devUsers: env.devSignIn ? DEV_USERS : [],
    }),
  );

  app.on(['GET', 'POST'], '/api/auth/*', (c) => auth.handler(c.req.raw));

  app.use(
    '/trpc/*',
    trpcServer({
      endpoint: '/trpc',
      router: appRouter,
      createContext: async (_opts, c) => {
        const session = await auth.api.getSession({ headers: c.req.raw.headers });
        const org = c.req.header(ORG_HEADER);
        return {
          db,
          config: env,
          userId: session?.user.id ?? null,
          orgId: org && /^[0-9a-f-]{36}$/.test(org) ? org : null,
        };
      },
    }),
  );

  if (env.WEB_DIST) {
    const root = path.resolve(env.WEB_DIST);
    app.use('/*', serveStatic({ root: path.relative(process.cwd(), root) }));
    // A single-page app: unknown paths load the app, which routes on the client.
    app.get('*', async (c) => c.html(await readFile(path.join(root, 'index.html'), 'utf8')));
  }

  return { app, auth };
}
