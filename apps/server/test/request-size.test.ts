/** What a request may hold and how much it may ask: a larger one is refused before it is read or answered, so that nobody fills the server's memory with one. */
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPool, DEMO } from '@almodeer/db';
import { CALLS_AT_ONCE } from '@almodeer/domain';
import { prepareTestDatabase } from '../../../packages/db/test/harness';
import { createApp } from '../src/app';
import { loadEnv } from '../src/env';
import { REQUEST_LIMITS } from '../src/requestSize';
import { baseEnv, client, code, message, signIn } from './helpers';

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

/** Sends up to `size` bytes, a piece at a time, and says how many were taken before the answer came. */
async function send(path: string, size: number, { cookie, stated = true, type = 'application/json' }: { cookie?: string; stated?: boolean; type?: string } = {}) {
  const piece = new Uint8Array(64 * 1024).fill(97);
  let taken = 0;
  const body = new ReadableStream<Uint8Array>({
    pull(to) {
      if (taken >= size) return to.close();
      taken += piece.length;
      to.enqueue(piece);
    },
  });
  const headers = { 'content-type': type, origin: baseEnv.APP_ORIGIN, ...(cookie ? { cookie, 'x-almodeer-org': DEMO.org } : {}), ...(stated ? { 'content-length': String(size) } : { 'transfer-encoding': 'chunked' }) };
  const answer = await app.fetch(new Request(`http://localhost:8787${path}`, { method: 'POST', headers, body, duplex: 'half' } as RequestInit));
  return { status: answer.status, says: await answer.text(), taken };
}

const MB = 1024 * 1024;

describe('a request without an account', () => {
  it('of more than a few kilobytes is refused, and hardly any of it is read', async () => {
    for (const path of ['/trpc/liveLink.open', '/trpc/transfer.applyImport', '/api/auth/sign-in/social']) {
      for (const stated of [true, false]) {
        const { status, says, taken } = await send(path, 50 * MB, { stated });
        expect(status, `${path} ${stated}`).toBe(413);
        expect(says, path).toContain('tooLarge');
        expect(taken, `${path} ${stated}`).toBeLessThan(2 * REQUEST_LIMITS.anybody);
      }
    }
  });
});

describe('a file', () => {
  const type = 'multipart/form-data; boundary=line';
  /** Every address that takes one, whoever adds another. */
  const uploads = () => app.routes.filter((r) => r.method === 'POST' && r.path.startsWith('/api/') && !r.path.startsWith('/api/auth/')).map((r) => r.path.replace(':projectId', DEMO.project).replace(':taskId', DEMO.project));

  it('from nobody is refused at every address that takes files, and none of it is read', async () => {
    expect(uploads().length).toBeGreaterThanOrEqual(11);
    for (const path of uploads()) {
      const { status, taken } = await send(path, 40 * MB, { stated: false, type });
      expect(status, path).toBe(401);
      expect(taken, path).toBeLessThanOrEqual(64 * 1024);
    }
  });

  it('that says it is too large is refused at its word, and one that doesn’t as soon as it is', async () => {
    const path = `/api/projects/${DEMO.project}/documents`;
    const told = await send(path, 80 * MB, { cookie: manager, type });
    expect([told.status, JSON.parse(told.says)]).toEqual([413, { error: 'too_large' }]);
    expect(told.taken).toBeLessThanOrEqual(64 * 1024);
    const untold = await send(path, 80 * MB, { cookie: manager, type, stated: false });
    expect(untold.status).toBe(413);
    expect(untold.taken).toBeLessThan(60 * MB);
  });
});

describe('a request from somebody signed in', () => {
  it('of more than any page sends is refused before it is read, with a word the app can say', async () => {
    const { status, taken } = await send('/trpc/tasks.update', REQUEST_LIMITS.signedIn + 1, { cookie: manager });
    expect(status).toBe(413);
    expect(taken).toBeLessThan(MB);
    const sent = client(app, manager).transfer.readPaste.mutate({ projectId: DEMO.project, text: 'ب'.repeat(REQUEST_LIMITS.plan / 2), afterTaskId: null });
    const refused = await sent.catch((e: unknown) => e);
    expect([code(refused), message(refused)]).toEqual(['PAYLOAD_TOO_LARGE', 'tooLarge']);
  });

  it('passes with as many rows pasted as a plan may have, each with a long note', async () => {
    const rows = ['Task name\tDuration\tNotes', ...Array.from({ length: 1900 }, (_, i) => `مهمة ${i}\t2\t${'ملاحظة '.repeat(140)}`)].join('\n');
    expect(Buffer.byteLength(rows)).toBeGreaterThan(3 * MB);
    const read = await client(app, manager).transfer.readPaste.mutate({ projectId: DEMO.project, text: rows, afterTaskId: null });
    if (!read.ok) throw new Error(read.error);
    expect(read.plan.tasks).toHaveLength(1900);
    const preview = await client(app, manager).transfer.previewImport.mutate({ projectId: DEMO.project, plan: read.plan });
    expect(preview.counts.tasks).toBe(1900);
  });

  it('can’t be any larger to the sign-in service', async () => {
    expect((await send('/api/auth/update-user', 5 * MB, { cookie: manager })).status).toBe(413);
  });
});

describe('what one request asks at once', () => {
  const ask = async (name: string, times: number, cookie?: string) => {
    const body = JSON.stringify(Object.fromEntries(Array.from({ length: times }, (_, i) => [i, { json: { token: 'A'.repeat(43) } }])));
    const method = name === 'me.get' ? 'GET' : 'POST';
    const headers = { 'content-type': 'application/json', origin: baseEnv.APP_ORIGIN, ...(cookie ? { cookie, 'x-almodeer-org': DEMO.org } : {}) };
    const answer = await app.request(`/trpc/${Array(times).fill(name).join(',')}?batch=1`, { method, headers, ...(method === 'POST' ? { body } : {}) });
    return { status: answer.status, answers: [await answer.json()].flat() as { result?: unknown; error?: { json: { message: string } } }[] };
  };

  it('is as much as any page asks, and nothing of a request that asks more is done', async () => {
    const most = await ask('me.get', CALLS_AT_ONCE.person, manager);
    expect([most.status, most.answers.filter((a) => a.result).length]).toEqual([200, CALLS_AT_ONCE.person]);
    const more = await ask('me.get', CALLS_AT_ONCE.person + 1, manager);
    expect([more.status, more.answers.filter((a) => a.result).length]).toEqual([400, 0]);
  });

  it('is less without an account, which is told to sign in, as a page whose session has ended is', async () => {
    const most = await ask('liveLink.open', CALLS_AT_ONCE.nobody);
    expect([most.status, most.answers.filter((a) => a.result).length]).toEqual([200, CALLS_AT_ONCE.nobody]);
    const more = await ask('liveLink.open', CALLS_AT_ONCE.nobody + 1);
    expect([more.status, [...new Set(more.answers.map((a) => a.error?.json.message))]]).toEqual([401, ['signInRequired']]);
  });
});
