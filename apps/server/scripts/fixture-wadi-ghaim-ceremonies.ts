/**
 * Plays Wadi Ghaim refill app's ceremonies through the server's routes, in process, with the project's
 * day pinned to each day it plays (apps/e2e/fixtures/wadi-ghaim-ceremonies.ts): the reviews and
 * retrospectives of Sprints 1 to 3 and the stand-up of 9 March 2027. Run after the project's history
 * is played up to Sprint 4, with the server's own environment (DATABASE_URL, AUTH_DATABASE_URL and
 * the development sign-in). Development and CI only.
 */
import { createTRPCClient, httpLink } from '@trpc/client';
import superjson from 'superjson';
import { createPool, DEMO } from '@almodeer/db';
import { ORG_HEADER, createApp } from '../src/app';
import { loadEnv } from '../src/env';
import type { AppRouter } from '../src/router';
import { playCeremonies, type Call, type CeremonyPerson } from '../../e2e/fixtures/wadi-ghaim-ceremonies';

if (process.env.NODE_ENV === 'production') throw new Error('The demo fixtures are for development and CI only.');
const env = loadEnv(process.env);
const pools = { app: createPool(env.DATABASE_URL), auth: createPool(env.AUTH_DATABASE_URL) };
const built = createApp(env, pools, { ai: () => ({ available: false, reason: 'off', effort: 'high' }) });
const base = env.APP_ORIGIN;

async function signIn(email: string): Promise<string> {
  const res = await built.app.fetch(new Request(`${base}/api/auth/dev/sign-in`, { method: 'POST', headers: { 'content-type': 'application/json', origin: base }, body: JSON.stringify({ email }) }));
  if (res.status !== 200) throw new Error(`Development sign-in refused ${email}`);
  return res.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
}

function caller(cookie: string): Call {
  const client = createTRPCClient<AppRouter>({
    links: [
      httpLink({
        url: `${base}/trpc`,
        transformer: superjson,
        headers: () => ({ cookie, [ORG_HEADER]: DEMO.org }),
        fetch: ((url: string, init?: RequestInit) => built.app.fetch(new Request(url, init))) as never,
      }),
    ],
  });
  return <T>(procedure: string, input: unknown, kind: 'query' | 'mutation') => {
    const [space, name] = procedure.split('.') as [string, string];
    const node = (client as unknown as Record<string, Record<string, { query: (i: unknown) => Promise<T>; mutate: (i: unknown) => Promise<T> }>>)[space]![name]!;
    return kind === 'query' ? node.query(input) : node.mutate(input);
  };
}

try {
  const calls = {} as Record<CeremonyPerson, Call>;
  for (const who of ['yousef', 'reem', 'lina'] as const) calls[who] = caller(await signIn(DEMO.users[who].email));
  const projects = await calls.yousef<{ id: string; code: string }[]>('projects.list', undefined, 'query');
  const project = projects.find((p) => p.code === 'WGR');
  if (!project) throw new Error('Wadi Ghaim refill app (WGR) is not there yet: play its history first.');
  const pinned = env.ALMODEER_TODAY;
  await playCeremonies({ projectId: project.id, as: (who) => calls[who], day: (on) => (env.ALMODEER_TODAY = on) });
  env.ALMODEER_TODAY = pinned;
  console.log('Played Wadi Ghaim refill app’s ceremonies.');
} finally {
  await built.pdf.stop();
  await pools.app.end();
  await pools.auth.end();
}
