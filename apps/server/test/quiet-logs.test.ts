/** What people write stays out of the log and out of the answer when something fails that nobody foresaw. */
import { mkdtempSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import pg from 'pg';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createPool, DEMO } from '@almodeer/db';
import { env as local, roleUrl } from '../../../packages/db/scripts/env';
import { prepareTestDatabase, TEST_DB } from '../../../packages/db/test/harness';
import { createApp, ORG_HEADER } from '../src/app';
import { prepareDatabase } from '../src/deploy';
import { loadEnv } from '../src/env';
import { orSayWhy } from '../src/plain';
import { baseEnv, client, message, signIn } from './helpers';
import { OidcStandIn } from './oidcStandIn';

let pools: { app: pg.Pool; auth: pg.Pool };
let provider: OidcStandIn;
let app: ReturnType<typeof createApp>['app'];
let cookie: string;

beforeAll(async () => {
  await prepareTestDatabase();
  pools = { app: createPool(baseEnv.DATABASE_URL), auth: createPool(baseEnv.AUTH_DATABASE_URL) };
  provider = await new OidcStandIn().start();
  app = createApp(loadEnv(baseEnv), pools).app;
  cookie = await signIn(app, DEMO.users.layla.email);
}, 60_000);
afterAll(async () => {
  await provider?.stop();
  await pools?.app.end();
  await pools?.auth.end();
});

/** Everything this process prints, whoever prints it. */
let printed = '';
beforeEach(() => {
  printed = '';
  const keep = (...words: unknown[]) => {
    printed += `${words.map((w) => (w instanceof Error ? `${w.stack} ${JSON.stringify(w)} ${String(w.cause)}` : typeof w === 'string' ? w : JSON.stringify(w))).join(' ')}\n`;
  };
  for (const way of ['log', 'info', 'warn', 'error'] as const) vi.spyOn(console, way).mockImplementation(keep);
  for (const out of [process.stdout, process.stderr]) vi.spyOn(out, 'write').mockImplementation((words) => (keep(String(words)), true));
});
afterEach(() => vi.restoreAllMocks());

const events = () => printed.split('\n').flatMap((line) => (line.startsWith('{') ? [JSON.parse(line) as Record<string, unknown>] : []));
/** A character PostgreSQL refuses in any text, which no check of ours foresees. */
const NUL = '\u0000';
const WORDS = /Salma|bank\.example|insert into|select |Failed query|params/i;

describe('something nobody foresaw', () => {
  it('in a request, is logged by its code and answered by a word', async () => {
    const form = new FormData();
    form.set('file', new File([Buffer.from('%PDF-1.4\n%x\n')], 'Settlement with Salma Karim.pdf'));
    form.set('title', `About Salma Karim${NUL}`);
    const res = await app.fetch(new Request(`http://localhost:8787/api/projects/${DEMO.project}/documents`, { method: 'POST', headers: { cookie, [ORG_HEADER]: DEMO.org, origin: baseEnv.APP_ORIGIN }, body: form }));
    expect([res.status, await res.text()]).toEqual([500, '{"error":"internal"}']);
    expect(printed).not.toMatch(WORDS);
    expect(events()).toMatchObject([{ level: 'error', event: 'request.failed', method: 'POST', path: '/api/projects/:projectId/documents', code: '22021' }]);
  });

  it('in a question of the app’s, is logged by its code and answered by a word', async () => {
    const api = client(app, await signIn(app, DEMO.users.faris.email));
    const { version } = await api.organisation.general.query();
    const said = await api.organisation.updateGeneral.mutate({ name: `Salma Karim${NUL}`, projectCreation: 'members', version }).catch(message);
    expect(said).toBe('internal');
    expect(printed).not.toMatch(WORDS);
    expect(events().filter((e) => e.level === 'error')).toMatchObject([{ event: 'api.error', path: 'organisation.updateGeneral', code: '22021' }]);
  });

  it('while finding out who asks, is logged by its code and answered by a word', async () => {
    const away = createPool('postgres://almodeer_auth:x@127.0.0.1:1/none');
    const { app: cutOff } = createApp(loadEnv(baseEnv), { app: pools.app, auth: away });
    expect(await client(cutOff, cookie, null).me.get.query().catch(message)).toBe('internal');
    const res = await cutOff.fetch(new Request(`http://localhost:8787/api/projects/${DEMO.project}/events?org=${DEMO.org}`, { headers: { cookie } }));
    expect([res.status, await res.text()]).toEqual([500, '{"error":"internal"}']);
    await away.end();
    expect(printed).not.toMatch(WORDS);
    expect(printed).toContain('ECONNREFUSED');
  });

  it('while an account is opened, is logged by its code and leads back to the sign-in page', async () => {
    const real = { ...baseEnv, NODE_ENV: undefined, ALMODEER_DEV_SIGNIN: undefined, ...provider.settings(), ALMODEER_SIGN_UP: 'anyone' };
    const comeIn = async (auth: pg.Pool) => {
      const { app: copy } = createApp(loadEnv(real), { app: pools.app, auth: pools.auth });
      const start = await copy.fetch(
        new Request('http://localhost:8787/api/auth/sign-in/social', {
          method: 'POST',
          headers: { 'content-type': 'application/json', origin: baseEnv.APP_ORIGIN },
          body: JSON.stringify({ provider: 'oidc', callbackURL: `${baseEnv.APP_ORIGIN}/`, errorCallbackURL: `${baseEnv.APP_ORIGIN}/sign-in` }),
        }),
      );
      const { url } = (await start.json()) as { url: string };
      const there = await fetch(url, { redirect: 'manual' });
      const kept = start.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
      const { app: then } = createApp(loadEnv(real), { app: pools.app, auth });
      const back = await then.fetch(new Request(there.headers.get('location')!, { headers: { cookie: kept, accept: 'text/html,*/*' }, redirect: 'manual' }));
      return new URL(back.headers.get('location') ?? 'http://nowhere/');
    };
    provider.person = { sub: 'salma', email: 'salma@bank.example', email_verified: true, name: `Salma${NUL}Karim` };
    const at = await comeIn(pools.auth);
    expect([at.origin + at.pathname, at.searchParams.get('error')]).toEqual([`${baseEnv.APP_ORIGIN}/sign-in`, 'unable_to_create_user']);
    expect(printed).not.toMatch(WORDS);
    expect(events()).toContainEqual(expect.objectContaining({ level: 'error', event: 'sign_in.failed', code: '22021' }));

    // The database gone altogether.
    printed = '';
    const away = createPool('postgres://almodeer_auth:x@127.0.0.1:1/none');
    const lost = await comeIn(away);
    await away.end();
    expect([lost.origin + lost.pathname, lost.searchParams.has('error')]).toEqual([`${baseEnv.APP_ORIGIN}/sign-in`, true]);
    expect(printed).not.toMatch(WORDS);
    expect(events()).toContainEqual(expect.objectContaining({ level: 'error', event: 'sign_in.failed', code: 'ECONNREFUSED' }));
  });
});

describe('a start that fails', () => {
  const NAME = `${TEST_DB}_quiet`;
  const admin = new pg.Client({ connectionString: local.superuserUrl });
  beforeAll(async () => {
    await admin.connect();
    await admin.query(`drop database if exists ${NAME} with (force)`);
    await admin.query(`create database ${NAME} owner almodeer_owner`);
  });
  afterAll(async () => {
    await admin.query(`drop database if exists ${NAME} with (force)`);
    await admin.end();
  });
  const ended = () => vi.spyOn(process, 'exit').mockImplementation(() => undefined as never);

  it('names the change to the database that could not be made, and nothing it met in the rows', async () => {
    const changes = mkdtempSync(path.join(os.tmpdir(), 'almodeer-changes-'));
    writeFileSync(path.join(changes, '0001_people.sql'), "create table people (name text); insert into people values ('Salma Karim');");
    writeFileSync(path.join(changes, '0002_numbers.sql'), 'alter table people alter name type int using name::int;');
    const exit = ended();
    await orSayWhy(() => prepareDatabase({ ownerUrl: roleUrl('owner', NAME), roles: [], seedDemo: false, serverEnv: {} }, changes));
    expect(exit).toHaveBeenCalledWith(1);
    expect(printed).toContain('0002_numbers.sql');
    expect(printed).toContain('22P02');
    expect(printed).not.toMatch(WORDS);
  });

  it('says the code and the place in the program of anything else', async () => {
    const exit = ended();
    await orSayWhy(() => Promise.reject(Object.assign(new Error('Failed query: insert into people\nparams: Salma Karim'), { code: '23505', detail: 'Key (name)=(Salma Karim) already exists.' })));
    expect(exit).toHaveBeenCalledWith(1);
    expect(events()).toMatchObject([{ level: 'error', event: 'start.failed', code: '23505' }]);
    expect(printed).toContain('quiet-logs.test.ts');
    expect(printed).not.toMatch(WORDS);
  });
});
