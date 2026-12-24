import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { secureHeaders } from 'hono/secure-headers';
import { serveStatic } from '@hono/node-server/serve-static';
import { trpcServer } from '@hono/trpc-server';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import type pg from 'pg';
import { createDb, DEMO, sql, withContext } from '@almodeer/db';
import { streamSSE } from 'hono/streaming';
import { aiFromEnv, type AiSetup } from '@almodeer/ai';
import { createAuth } from './auth';
import type { Env } from './env';
import { LocalEncryptedStore, type FileStore } from './files';
import { appRouter } from './router';
import { fileRoutes } from './uploads';
import { archiveRoutes } from './archive/routes';
import { Worker } from './worker';
import { holdOpen, PlanEvents } from './live';
import { PreviewDrawer } from './archive/preview';
import { PdfRenderer } from './exports/render';
import { exportRoutes } from './plans/routes';
import { outgoingRoutes } from './living/routes';
import { transferRoutes } from './transfer/routes';
import { backlogExportRoutes } from './agile/backlogExport';
import { readDetailsRoutes } from './newProject/readDetails';
import { registerExportRoutes } from './registers/exportRoutes';
import { portfolioRoutes } from './portfolio/routes';
import { moneyRoutes } from './money/routes';
import { jiraRoutes } from './jira/routes';
import { deliveryRoutes } from './delivery/routes';
import { knowledgeRoutes } from './knowledge/routes';
import { benefitRoutes } from './benefits/routes';
import { closureRoutes } from './closure/routes';
import { conversationRoutes } from './conversation/routes';
import { SignedIn } from './conversation/signedIn';
import { inTurns } from './conversation/turns';

export const ORG_HEADER = 'x-almodeer-org';

/** People in the demo organisation, offered on the development sign-in screen. */
const DEV_USERS = Object.values(DEMO.users).map((u) => ({ email: u.email, name: u.name, orgRole: u.orgRole, projectRole: u.projectRole }));

export interface AppOptions {
  /** The AI provider; by default chosen from the AI_* environment settings. */
  ai?: () => AiSetup;
  files?: FileStore;
  /** How often an open plan's stream beats, in milliseconds; tests make it short. */
  liveBeatMs?: number;
}

export function createApp(env: Env, pools: { app: pg.Pool; auth: pg.Pool }, options: AppOptions = {}) {
  const db = createDb(pools.app);
  const auth = createAuth(env, pools.auth);
  const files = options.files ?? new LocalEncryptedStore(env.FILE_STORAGE_DIR, env.FILE_ENCRYPTION_KEY);
  const fromEnv = aiFromEnv(process.env);
  const ai = options.ai ?? (() => fromEnv);
  const worker = new Worker(db, files, ai, () => env.ALMODEER_TODAY);
  const events = new PlanEvents(pools.app);
  const pdf = new PdfRenderer(env.CHROMIUM_PATH);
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
  // A download's name is in Content-Disposition, which a page on another origin can read only when it is exposed.
  app.use('/api/*', cors({ origin: env.APP_ORIGIN, credentials: true, allowHeaders: ['content-type', ORG_HEADER], exposeHeaders: ['content-disposition'] }));
  app.use('/trpc/*', cors({ origin: env.APP_ORIGIN, credentials: true, allowHeaders: ['content-type', ORG_HEADER] }));

  // What a request queues, a file to read above all, is taken up at once and not at the worker's next look.
  app.use('*', async (c, next) => {
    await next();
    if (c.req.method === 'POST') worker.nudge();
  });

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

  const userOf = async (headers: Headers) => (await auth.api.getSession({ headers }))?.user.id ?? null;
  const asksAgain = new SignedIn(userOf);
  app.on(['GET', 'POST'], '/api/auth/*', async (c) => {
    const answer = await auth.handler(c.req.raw);
    // Signing in or out, or ending a session: whoever is asked about next is found out anew.
    if (c.req.method === 'POST') asksAgain.forget();
    return answer;
  });

  const session = async (headers: Headers) => {
    const userId = await userOf(headers);
    return userId ? { userId } : null;
  };

  // End-to-end tests only: moves the pinned day, as a journey moves the clock to close a sprint on its
  // last day. Offered only with its own setting (ALMODEER_DEV_CLOCK, which only the end-to-end
  // configuration sets and a production server refuses to start with, env.ts) while the day is pinned
  // and development sign-in is on; then to someone signed in, from the app's own origin, as uploads are.
  if (env.ALMODEER_DEV_CLOCK === '1' && env.ALMODEER_TODAY && env.devSignIn) {
    const allowedOrigins = new Set([env.APP_ORIGIN, env.BETTER_AUTH_URL]);
    app.post('/api/dev/today', async (c) => {
      // A browser always sends Origin on a cross-site POST; a request from another site is refused.
      const origin = c.req.header('origin');
      if (origin && !allowedOrigins.has(origin)) return c.json({ error: 'not_allowed' }, 403);
      if (!(await session(c.req.raw.headers))) return c.json({ error: 'sign_in_required' }, 401);
      const body = (await c.req.json().catch(() => ({}))) as { day?: unknown };
      if (typeof body.day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(body.day) || Number.isNaN(Date.parse(`${body.day}T00:00:00Z`))) return c.json({ error: 'invalid' }, 400);
      env.ALMODEER_TODAY = body.day;
      return c.json({ today: env.ALMODEER_TODAY });
    });
  }
  app.route('/', fileRoutes({ env, db, files, session, orgHeader: ORG_HEADER }));
  app.route('/', archiveRoutes({ env, db, files, session, orgHeader: ORG_HEADER }));
  app.route('/', exportRoutes({ env, db, pdf }));
  app.route('/', outgoingRoutes({ env, db, pdf }));
  app.route('/', transferRoutes({ env, db, pdf, session, orgHeader: ORG_HEADER }));
  app.route('/', backlogExportRoutes({ env, db }));
  app.route('/', readDetailsRoutes({ env, db, ai, session, orgHeader: ORG_HEADER }));
  app.route('/', registerExportRoutes({ env, db, pdf, caller: (grant) => appRouter.createCaller({ db, config: env, userId: grant.userId, orgId: grant.orgId, ai, files }) }));
  app.route('/', moneyRoutes({ env, db, pdf, files, session, orgHeader: ORG_HEADER }));
  app.route('/', jiraRoutes({ env, db, files, session, orgHeader: ORG_HEADER }));
  app.route('/', deliveryRoutes({ env, db, pdf, files, session, orgHeader: ORG_HEADER }));
  app.route('/', knowledgeRoutes({ env, db, files, session, orgHeader: ORG_HEADER }));
  app.route('/', portfolioRoutes({ env, db, pdf }));
  app.route('/', benefitRoutes({ env, db, files, session, orgHeader: ORG_HEADER }));
  // A closure pack's files: a plan version or a sent document it holds is printed by the exports' own routes, fetched in process.
  app.route('/', closureRoutes({ env, db, files, pdf, fetch: async (path) => app.fetch(new Request(`http://localhost${path}`)) }));

  app.route('/', conversationRoutes({ env, db, files, session, orgHeader: ORG_HEADER, events, liveBeatMs: options.liveBeatMs }));

  // Live updates for an open plan, as server-sent events. A browser's EventSource cannot send
  // headers, so the organisation comes in the query string; access is checked like any other read,
  // and again every minute, so someone taken off the project stops hearing about it (holdOpen).
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
  app.get('/api/projects/:projectId/events', async (c) => {
    const s = await auth.api.getSession({ headers: c.req.raw.headers });
    if (!s) return c.json({ error: 'signInRequired' }, 401);
    const projectId = c.req.param('projectId');
    const orgId = c.req.query('org') ?? '';
    if (!UUID.test(projectId) || !UUID.test(orgId)) return c.json({ error: 'invalid' }, 400);
    const sees = () =>
      withContext(db, { userId: s.user.id, orgId }, async (tx) => (await tx.execute<{ ok: boolean }>(sql`select app.sees_plan(${projectId}) as ok`)).rows[0]?.ok === true);
    if (!(await sees())) return c.json({ error: 'notAllowed' }, 403);
    return streamSSE(c, async (stream) => {
      await stream.writeSSE({ event: 'ready', data: '{}' });
      const unsubscribe = await events.subscribe(orgId, projectId, { userId: s.user.id, name: s.user.name }, (event, data) => {
        void stream.writeSSE({ event, data: JSON.stringify(data) });
      });
      stream.onAbort(unsubscribe);
      await holdOpen(stream, sees, options.liveBeatMs);
      unsubscribe();
    });
  });

  // Every open browser asks what is newer in a channel at the moment something changes there. They take
  // turns from the first step, finding who asks included, so that a page opened meanwhile waits behind eight
  // of them and not behind all, and two of the ten database connections are always left to everyone else.
  const newerInTurn = inTurns(8);
  app.use('/trpc/*', (c, next) => (c.req.path.includes('conversation.newer') ? newerInTurn(next) : next()));
  app.use(
    '/trpc/*',
    trpcServer({
      endpoint: '/trpc',
      router: appRouter,
      createContext: async (_opts, c) => {
        // That question alone: one asked in the same request as another is found out as any is.
        const { headers } = c.req.raw;
        const userId = await (c.req.path === '/trpc/conversation.newer' ? asksAgain.who(headers) : userOf(headers));
        const org = c.req.header(ORG_HEADER);
        return {
          db,
          config: env,
          userId,
          orgId: org && /^[0-9a-f-]{36}$/.test(org) ? org : null,
          ai,
          files,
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

  // The archive's jobs draw uploaded files' previews in a browser of their own for each file, never the
  // exports' browser, and its export fetches the server's own export routes in process through the signed
  // links a person's download uses.
  worker.useArchive({
    pdf,
    preview: new PreviewDrawer({ executablePath: env.CHROMIUM_PATH }),
    fetch: async (path) => app.fetch(new Request(`http://localhost${path}`)),
    secret: env.FILE_SIGNING_SECRET,
  });
  return { app, auth, worker, events, pdf };
}
