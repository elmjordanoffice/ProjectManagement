import { Hono, type Context } from 'hono';
import type { HttpBindings } from '@hono/node-server';
import { cors } from 'hono/cors';
import { HTTPException } from 'hono/http-exception';
import { routePath } from 'hono/route';
import { secureHeaders } from 'hono/secure-headers';
import { trpcServer } from '@hono/trpc-server';
import { TRPCError } from '@trpc/server';
import { TRPC_ERROR_CODES_BY_KEY } from '@trpc/server/rpc';
import superjson from 'superjson';
import path from 'node:path';
import type pg from 'pg';
import { createDb, DEMO, givingUpAfter } from '@almodeer/db';
import { CALLS_AT_ONCE } from '@almodeer/domain';
import { aiFromEnv, type AiSetup } from '@almodeer/ai';
import { createAuth } from './auth';
import { CLIENT_ADDRESS, clientAddress, proxiesFrom } from './clientAddress';
import { signInWays, type Env } from './env';
import type { ServerFileStore } from './files';
import { fileStoreFrom } from './fileStore';
import { LOOKS_SUM } from './first';
import { fault, log } from './logger';
import { Health, healthRoutes } from './health';
import { Busy } from './line';
import { filesGivenBack } from './received';
import { limitFor, REQUEST_LIMITS, requestLimit } from './requestSize';
import { appRouter } from './router';
import { fileRoutes } from './uploads';
import { archiveRoutes } from './archive/routes';
import { webApp } from './web';
import { Worker } from './worker';
import { liveRoute } from './live/route';
import { LiveUpdates } from './live/updates';
import { otherDevices } from './otherDevices';
import { PreviewDrawer } from './archive/preview';
import { PdfRenderer } from './exports/render';
import { exportRoutes } from './plans/routes';
import { outgoingRoutes } from './living/routes';
import { transferRoutes } from './transfer/routes';
import { backlogExportRoutes } from './agile/backlogExport';
import { newProjectFileRoutes } from './newProject/files';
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
import { madeInLine } from './exports/inLine';

export const ORG_HEADER = 'x-almodeer-org';
/** Says of a question that nobody waits for its answer (apps/app/src/lib/trpc.ts). */
const NOBODY_WAITS = 'x-almodeer-again';

/** People in the demo organisation, offered on the development sign-in screen. */
const DEV_USERS = Object.values(DEMO.users).map((u) => ({ email: u.email, name: u.name, orgRole: u.orgRole, projectRole: u.projectRole }));

export interface AppOptions {
  /** The AI provider; by default chosen from the AI_* environment settings. */
  ai?: () => AiSetup;
  files?: ServerFileStore;
  /** How often an open page's stream beats, in milliseconds; tests make it short. */
  liveBeatMs?: number;
  /** After how long the database gives up on one question of a request, in milliseconds; tests make it short. */
  longestQuestionMs?: number;
}

/** Many times what the slowest question of any page takes, so only one that went wrong, or waits for a change that never ends, comes to it. */
const LONGEST_QUESTION_MS = 30_000;

export function createApp(env: Env, pools: { app: pg.Pool; auth: pg.Pool }, options: AppOptions = {}) {
  const db = createDb(pools.app);
  const auth = createAuth(env, pools.auth);
  const files = options.files ?? fileStoreFrom(env);
  const fromEnv = aiFromEnv(process.env);
  const ai = options.ai ?? (() => fromEnv);
  const worker = new Worker(db, files, ai, () => env.ALMODEER_TODAY, undefined, env.ALMODEER_DEPUTY_DAY_LIMIT);
  const events = new LiveUpdates(pools.app);
  const pdf = new PdfRenderer(env.CHROMIUM_PATH);
  const app = new Hono<{ Bindings: Partial<HttpBindings> }>();

  // What nobody foresaw: its code goes to the log, never what it says, which can hold what people wrote, and
  // the answer is one word, which the app says in the person's language.
  app.onError((error, c) => {
    if (error instanceof HTTPException) return error.getResponse();
    if (error instanceof Busy) return c.json({ error: 'busy' }, 503, { 'retry-after': '10' });
    log('error', 'request.failed', { method: c.req.method, path: routePath(c, -1), ...fault(error) });
    return c.json({ error: 'internal' }, 500);
  });

  app.use(
    '*',
    secureHeaders({
      contentSecurityPolicy: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", LOOKS_SUM],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:', 'blob:'],
        fontSrc: ["'self'", 'data:'],
        connectSrc: ["'self'"],
        frameAncestors: ["'none'"],
        baseUri: ["'self'"],
        // No form is ever sent to a sign-in provider: the page goes there by its address (lib/auth.ts in the app), so none is named here.
        formAction: ["'self'"],
      },
      referrerPolicy: 'strict-origin-when-cross-origin',
      // What the app never asks a device for, no script in it can. A feature that needs one of them takes it out of this list.
      permissionsPolicy: { accelerometer: [], camera: [], displayCapture: [], geolocation: [], gyroscope: [], magnetometer: [], microphone: [], midi: [], payment: [], usb: [] },
    }),
  );
  // A link opens a paper for whoever was given it. Put on a public page, it isn't to be found by a search as well.
  app.use('*', async (c, next) => {
    await next();
    if (/^\/(?:(?:api\/)?[pr]|invite)\//.test(c.req.path)) c.header('x-robots-tag', 'noindex, nofollow');
  });
  // The development web server runs on another port; production serves the app from this origin.
  // A download's name is in Content-Disposition, which a page on another origin can read only when it is exposed.
  app.use('/api/*', cors({ origin: env.APP_ORIGIN, credentials: true, allowHeaders: ['content-type', ORG_HEADER], exposeHeaders: ['content-disposition'] }));
  app.use('/trpc/*', cors({ origin: env.APP_ORIGIN, credentials: true, allowHeaders: ['content-type', ORG_HEADER, NOBODY_WAITS] }));

  // What the server answers is somebody's own: no browser writes it to its disk, where it would still lie after they signed out. The app keeps its own copy, and clears it then.
  for (const answers of ['/api/*', '/trpc/*'])
    app.use(answers, async (c, next) => {
      await next();
      if (!c.res.headers.has('cache-control')) c.header('cache-control', 'private, no-store');
    });

  // What a request queues, a file to read above all, is taken up at once and not at the worker's next look.
  app.use('*', async (c, next) => {
    await next();
    if (c.req.method === 'POST') worker.nudge();
  });

  // A file somebody sends, or one that is made for whoever asks, waits for the room it takes (line.ts).
  app.use('/api/*', filesGivenBack, madeInLine);

  // A proxy in front may gather an answer before it passes it on, or pack it smaller. A live stream would then say nothing for minutes, so it asks not to be.
  app.use('/api/live', async (c, next) => {
    await next();
    if (!c.res.headers.get('content-type')?.startsWith('text/event-stream')) return;
    c.header('cache-control', 'no-store, no-transform');
    c.header('x-accel-buffering', 'no');
  });

  const health = new Health(pools.app);
  app.route('/', healthRoutes(health));

  app.get('/api/config', (c) =>
    c.json({
      providers: signInWays(env),
      devSignIn: env.devSignIn,
      devUsers: env.devSignIn ? DEV_USERS : [],
    }),
  );

  const proxies = proxiesFrom(env.TRUSTED_PROXIES)!;
  /** The request with the address it comes from, for the sign-in limit and the session's record. */
  const fromItsAddress = (c: Context<{ Bindings: Partial<HttpBindings> }>) => {
    const headers = new Headers(c.req.raw.headers);
    headers.delete(CLIENT_ADDRESS);
    const address = clientAddress(c.env?.incoming?.socket.remoteAddress, headers.get('x-forwarded-for'), proxies);
    if (address) headers.set(CLIENT_ADDRESS, address);
    return new Request(c.req.raw, { headers });
  };
  const userOf = async (headers: Headers) => (await auth.api.getSession({ headers }))?.user.id ?? null;
  const asksAgain = new SignedIn(userOf);
  app.use('/api/auth/*', requestLimit(() => REQUEST_LIMITS.anybody, (c) => c.json({ code: 'TOO_LARGE', message: 'tooLarge' }, 413)));
  app.on(['GET', 'POST'], '/api/auth/*', async (c) => {
    const answer = await auth.handler(fromItsAddress(c)).catch((error: unknown) => {
      // Someone on their way back from the provider is looking at this address, so they are led to the page that says it.
      if (c.req.method !== 'GET' || !c.req.header('accept')?.includes('text/html')) throw error;
      log('error', 'sign_in.failed', fault(error));
      return c.redirect(`${env.APP_ORIGIN}/sign-in?error=internal`);
    });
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
  app.route('/', outgoingRoutes({ env, db, files, pdf }));
  app.route('/', transferRoutes({ env, db, pdf, session, orgHeader: ORG_HEADER }));
  app.route('/', backlogExportRoutes({ env, db }));
  app.route('/', newProjectFileRoutes({ env, db, files, session, orgHeader: ORG_HEADER }));
  app.route('/', registerExportRoutes({ env, db, pdf, caller: (grant) => appRouter.createCaller({ db, config: env, userId: grant.userId, orgId: grant.orgId, ai, files, devices: null }) }));
  app.route('/', moneyRoutes({ env, db, pdf, files, session, orgHeader: ORG_HEADER }));
  app.route('/', jiraRoutes({ env, db, files, session, orgHeader: ORG_HEADER }));
  app.route('/', deliveryRoutes({ env, db, pdf, files, session, orgHeader: ORG_HEADER }));
  app.route('/', knowledgeRoutes({ env, db, files, session, orgHeader: ORG_HEADER }));
  app.route('/', portfolioRoutes({ env, db, pdf }));
  app.route('/', benefitRoutes({ env, db, files, session, orgHeader: ORG_HEADER }));
  // A closure pack's files: a plan version or a sent document it holds is printed by the exports' own routes, fetched in process.
  app.route('/', closureRoutes({ env, db, files, pdf, fetch: async (path) => app.fetch(new Request(`http://localhost${path}`)) }));

  app.route('/', conversationRoutes({ env, db, files, session, orgHeader: ORG_HEADER }));

  const stillSignedIn = async (headers: Headers) => (await auth.api.getSession({ headers, query: { disableRefresh: true } }))?.user ?? null;
  app.route('/', liveRoute({ db, who: stillSignedIn, updates: events, beatMs: options.liveBeatMs }));

  app.use(
    '/trpc/*',
    requestLimit(
      async (c) => ((await userOf(c.req.raw.headers)) ? limitFor(c.req.path) : REQUEST_LIMITS.anybody),
      (c) => c.json({ error: superjson.serialize({ message: 'tooLarge', code: TRPC_ERROR_CODES_BY_KEY.PAYLOAD_TOO_LARGE, data: { code: 'PAYLOAD_TOO_LARGE', httpStatus: 413 } }) }, 413),
    ),
  );
  // Every open browser asks what is newer in a channel at the moment something changes there. They take
  // turns from the first step, finding who asks included, so that a page opened meanwhile waits behind eight
  // of them and not behind all, and two of the ten database connections are always left to everyone else.
  const newerInTurn = inTurns(8);
  app.use('/trpc/*', (c, next) => (c.req.path.includes('conversation.newer') ? newerInTurn(next) : next()));
  // So does every open page after a change elsewhere. Nobody waits for it, and it can be asked by everybody at once.
  const againInTurn = inTurns(3);
  app.use('/trpc/*', (c, next) => (c.req.header(NOBODY_WAITS) ? againInTurn(next) : next()));
  // And no question of theirs keeps one of those connections for itself. A job, an export and a migration may take as long as they need.
  app.use('/trpc/*', (_, next) => givingUpAfter(options.longestQuestionMs ?? LONGEST_QUESTION_MS, next));
  app.use(
    '/trpc/*',
    trpcServer({
      endpoint: '/trpc',
      router: appRouter,
      maxBatchSize: CALLS_AT_ONCE.person,
      // A route logs its own (trpc.ts). Finding out who asks comes before any route.
      onError: ({ error, path }) => {
        if (path === undefined && error.code === 'INTERNAL_SERVER_ERROR') log('error', 'api.error', fault(error.cause));
      },
      createContext: async ({ info }, c) => {
        // That question alone: one asked in the same request as another is found out as any is.
        const { headers } = c.req.raw;
        const again = c.req.path === '/trpc/conversation.newer';
        const session = again ? null : await auth.api.getSession({ headers });
        const userId = again ? await asksAgain.who(headers) : (session?.user.id ?? null);
        // Said as every route says it, so that a page whose session has ended goes to sign-in.
        if (!userId && info.calls.length > CALLS_AT_ONCE.nobody) throw new TRPCError({ code: 'UNAUTHORIZED', message: 'signInRequired' });
        const org = c.req.header(ORG_HEADER);
        return {
          db,
          config: env,
          userId,
          orgId: org && /^[0-9a-f-]{36}$/.test(org) ? org : null,
          ai,
          files,
          devices: session && otherDevices(pools.auth, session.session, () => asksAgain.forget()),
        };
      },
    }),
  );

  if (env.WEB_DIST) app.route('/', webApp(path.resolve(env.WEB_DIST)));

  // The archive's jobs draw uploaded files' previews in a browser of their own for each file, never the
  // exports' browser, and its export fetches the server's own export routes in process through the signed
  // links a person's download uses.
  worker.useArchive({
    pdf,
    preview: new PreviewDrawer({ executablePath: env.CHROMIUM_PATH }),
    fetch: async (path) => app.fetch(new Request(`http://localhost${path}`)),
    secret: env.FILE_SIGNING_SECRET,
  });
  return { app, auth, worker, events, pdf, files, health };
}
