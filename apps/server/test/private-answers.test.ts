/** What the server answers is somebody's own, so a browser keeps none of it on its disk, where it would outlast their signing out. */
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPool, DEMO } from '@almodeer/db';
import { prepareTestDatabase } from '../../../packages/db/test/harness';
import { createApp } from '../src/app';
import { loadEnv } from '../src/env';
import { baseEnv, signIn } from './helpers';

let pools: { app: pg.Pool; auth: pg.Pool };
let app: ReturnType<typeof createApp>['app'];
let manager: string;

beforeAll(async () => {
  await prepareTestDatabase();
  pools = { app: createPool(baseEnv.DATABASE_URL), auth: createPool(baseEnv.AUTH_DATABASE_URL) };
  ({ app } = createApp(loadEnv(baseEnv), pools));
  manager = await signIn(app, DEMO.users.layla.email);
}, 60_000);
afterAll(async () => {
  await pools?.app.end();
  await pools?.auth.end();
});

const kept = async (path: string, cookie?: string) => {
  const answer = await app.request(path, { headers: { origin: baseEnv.APP_ORIGIN, ...(cookie ? { cookie, 'x-almodeer-org': DEMO.org } : {}) } });
  await answer.body?.cancel();
  return { status: answer.status, says: answer.headers.get('cache-control') };
};
const NOTHING = 'private, no-store';

describe('a browser is told to keep nothing of', () => {
  it('what a page asks for, whether it is answered or refused', async () => {
    const input = encodeURIComponent(JSON.stringify({ 0: { json: { projectId: DEMO.project } }, 1: {} }));
    expect(await kept('/trpc/me.get', manager)).toEqual({ status: 200, says: NOTHING });
    expect(await kept(`/trpc/projects.get,projects.list?batch=1&input=${input}`, manager)).toEqual({ status: 200, says: NOTHING });
    expect(await kept('/trpc/me.get')).toEqual({ status: 401, says: NOTHING });
  });

  it('who is signed in', async () => {
    for (const path of ['get-session', 'list-sessions', 'list-accounts']) expect((await kept(`/api/auth/${path}`, manager)).says, path).toMatch(/no-store/);
  });

  it('a file, at any address that gives one or refuses it, whoever adds another', async () => {
    const gives = app.routes.filter((r) => r.method === 'GET' && r.path.startsWith('/api/') && !/^\/api\/(live|auth\/)/.test(r.path)).map((r) => r.path.replace(/:\w+(\{[^}]*\})?/g, DEMO.project));
    expect(gives.length).toBeGreaterThan(10);
    for (const path of gives) expect((await kept(path, manager)).says, path).toMatch(/no-store/);
  });
});

describe('a page that a link opens', () => {
  it('is not for a search engine to show, nor is its file; the app’s own pages say nothing of it', async () => {
    const shown = async (path: string) => (await app.request(path)).headers.get('x-robots-tag');
    for (const path of ['/r/a-link', '/p/a-link', `/invite/${DEMO.project}`, '/api/r/a-link/file', '/api/p/a-link/file', `/api/p/a-link/items/${DEMO.project}`]) expect(await shown(path), path).toBe('noindex, nofollow');
    for (const path of ['/', '/sign-in', '/plan/register', '/api/config']) expect(await shown(path), path).toBeNull();
  });
});

it('no script in a page can ask a device for what the app never uses', async () => {
  const says = (await app.request('/api/config')).headers.get('permissions-policy') ?? '';
  for (const of of ['camera', 'microphone', 'geolocation', 'payment', 'usb', 'display-capture']) expect(says.split(', '), of).toContain(`${of}=()`);
});
