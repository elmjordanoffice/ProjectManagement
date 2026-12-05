import { createTRPCClient, httpLink, TRPCClientError } from '@trpc/client';
import superjson from 'superjson';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPool, DEMO } from '@almodeer/db';
import { prepareTestDatabase, TEST_DB } from '../../../packages/db/test/harness';
import { roleUrl } from '../../../packages/db/scripts/env';
import { createApp, ORG_HEADER } from '../src/app';
import { nameFromEmail } from '../src/auth';
import { loadEnv } from '../src/env';
import { sanitise } from '../src/logger';
import type { AppRouter } from '../src/router';

const baseEnv = {
  NODE_ENV: 'test',
  DATABASE_URL: roleUrl('app', TEST_DB),
  AUTH_DATABASE_URL: roleUrl('auth', TEST_DB),
  BETTER_AUTH_SECRET: 'test-secret-that-is-long-enough-for-better-auth',
  BETTER_AUTH_URL: 'http://localhost:8787',
  APP_ORIGIN: 'http://localhost:8787',
  ALMODEER_DEV_SIGNIN: '1',
};

let pools: { app: pg.Pool; auth: pg.Pool };
let app: ReturnType<typeof createApp>['app'];

beforeAll(async () => {
  await prepareTestDatabase();
  pools = { app: createPool(baseEnv.DATABASE_URL), auth: createPool(baseEnv.AUTH_DATABASE_URL) };
  app = createApp(loadEnv(baseEnv), pools).app;
}, 60_000);

afterAll(async () => {
  await pools?.app.end();
  await pools?.auth.end();
});

async function signIn(email: string): Promise<string> {
  const res = await app.fetch(
    new Request('http://localhost:8787/api/auth/dev/sign-in', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: baseEnv.APP_ORIGIN },
      body: JSON.stringify({ email }),
    }),
  );
  expect(res.status).toBe(200);
  const cookies = res.headers.getSetCookie().map((c) => c.split(';')[0]);
  return cookies.join('; ');
}

function client(cookie: string | null, orgId: string | null = DEMO.org) {
  return createTRPCClient<AppRouter>({
    links: [
      httpLink({
        url: 'http://localhost:8787/trpc',
        transformer: superjson,
        headers: () => ({ ...(cookie ? { cookie } : {}), ...(orgId ? { [ORG_HEADER]: orgId } : {}) }),
        fetch: ((url: string, init?: RequestInit) => app.fetch(new Request(url, init))) as never,
      }),
    ],
  });
}

const code = (e: unknown) => (e instanceof TRPCClientError ? (e.data as { code?: string })?.code : undefined);

describe('configuration and sign-in', () => {
  it('reports which sign-in methods are available', async () => {
    const res = await app.fetch(new Request('http://localhost:8787/api/config'));
    const body = (await res.json()) as { providers: Record<string, boolean>; devSignIn: boolean; devUsers: unknown[] };
    expect(body.providers).toEqual({ google: false, microsoft: false });
    expect(body.devSignIn).toBe(true);
    expect(body.devUsers.length).toBe(Object.keys(DEMO.users).length);
  });

  it('refuses to start in production with development sign-in switched on', () => {
    expect(() => loadEnv({ ...baseEnv, NODE_ENV: 'production' })).toThrow(/must never run in production/);
  });

  it('does not offer development sign-in when it is off', async () => {
    const off = createApp(loadEnv({ ...baseEnv, ALMODEER_DEV_SIGNIN: undefined }), pools).app;
    const res = await off.fetch(
      new Request('http://localhost:8787/api/auth/dev/sign-in', {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: baseEnv.APP_ORIGIN },
        body: JSON.stringify({ email: DEMO.users.layla.email }),
      }),
    );
    expect(res.status).toBe(404);
  });

  it('gives a new address an account on development sign-in, starting with a personal organisation', async () => {
    const cookie = await signIn('new.person@example.test');
    const me = await client(cookie, null).me.get.query();
    expect(me?.user).toMatchObject({ email: 'new.person@example.test', name: 'New Person' });
    expect(me?.organisations).toEqual([expect.objectContaining({ kind: 'personal', role: 'owner' })]);
  });

  it('names a new person from their address', () => {
    expect(nameFromEmail('nadia.karam@example.com')).toBe('Nadia Karam');
    expect(nameFromEmail('omar_o-saleh@example.com')).toBe('Omar O Saleh');
  });

  it('requires sign-in for the API', async () => {
    await expect(client(null).me.get.query()).rejects.toSatisfy((e) => code(e) === 'UNAUTHORIZED');
  });

  it('records sign-ins in the person\'s own audit trail', async () => {
    await signIn(DEMO.users.yousef.email);
    const c = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
    await c.connect();
    const rows = await c.query("select count(*)::int as n from audit_event where action = 'session.create' and actor_user_id = $1", [DEMO.users.yousef.id]);
    await c.end();
    expect(rows.rows[0].n).toBeGreaterThan(0);
  });
});

describe('the PM\'s view', () => {
  let cookie: string;
  beforeAll(async () => {
    cookie = await signIn(DEMO.users.layla.email);
  });

  it('knows who they are and where they belong', async () => {
    const me = await client(cookie, null).me.get.query();
    expect(me?.user?.email).toBe(DEMO.users.layla.email);
    expect(me?.organisations).toEqual([{ id: DEMO.org, name: 'Sarab Systems', kind: 'company', role: 'member' }]);
  });

  it('sees the project, its people and its passages', async () => {
    const api = client(cookie);
    const [project] = await api.projects.list.query();
    expect(project).toMatchObject({ code: 'QPP', myRole: 'manager', clientName: 'Qamar Health Cluster' });
    const detail = await api.projects.get.query({ projectId: DEMO.project });
    expect(detail.can).toEqual({ invite: true, readContent: true });
    const people = await api.projects.people.query({ projectId: DEMO.project });
    expect(people.parties.map((p) => p.kind)).toEqual(['internal', 'client', 'vendor']);
    const docs = await api.projects.documents.query({ projectId: DEMO.project });
    expect(docs.map((d) => d.kind)).toEqual(['contract', 'annex']);
    const contract = await api.projects.document.query({ documentId: DEMO.docContract });
    expect(contract.passages.find((p) => p.clauseRef === '4.3')?.text).toBe('The release for user acceptance testing is due on 15 June 2027.');
    const hits = await api.projects.searchPassages.query({ projectId: DEMO.project, query: 'penalty' });
    expect(hits.map((h) => h.clauseRef)).toContain('9.1');
  });

  it('saves language and appearance', async () => {
    await client(cookie).me.updatePreferences.mutate({ locale: 'ar', appearance: 'dark' });
    const me = await client(cookie).me.get.query();
    expect(me?.user).toMatchObject({ locale: 'ar', appearance: 'dark' });
    await client(cookie).me.updatePreferences.mutate({ locale: 'en', appearance: 'system' });
  });

  it('cannot act in an organisation they do not belong to', async () => {
    await expect(client(cookie, '01a2309f-0000-7000-8000-000000000001').projects.list.query()).rejects.toSatisfy(
      (e) => code(e) === 'FORBIDDEN',
    );
  });
});

describe('guests', () => {
  it('the vendor representative cannot open the contract', async () => {
    const api = client(await signIn(DEMO.users.rami.email));
    const docs = await api.projects.documents.query({ projectId: DEMO.project });
    expect(docs.map((d) => d.kind)).toEqual(['annex']);
    await expect(api.projects.document.query({ documentId: DEMO.docContract })).rejects.toSatisfy((e) => code(e) === 'NOT_FOUND');
    const people = await api.projects.people.query({ projectId: DEMO.project });
    expect(people.parties.map((p) => p.kind)).toEqual(['internal', 'vendor']);
    const detail = await api.projects.get.query({ projectId: DEMO.project });
    expect(detail.can.invite).toBe(false);
  });

  it('the portfolio lead sees documents exist but cannot read them', async () => {
    const api = client(await signIn(DEMO.users.noura.email));
    const docs = await api.projects.documents.query({ projectId: DEMO.project });
    expect(docs.every((d) => d.access === 'metadata' && d.passageCount === 0)).toBe(true);
    const contract = await api.projects.document.query({ documentId: DEMO.docContract });
    expect(contract.passages).toEqual([]);
  });
});

describe('inviting a guest, end to end', () => {
  const email = 'auditor@qamar-health.example';
  let invitationId: string;

  it('a team member cannot invite', async () => {
    const api = client(await signIn(DEMO.users.yousef.email));
    await expect(
      api.invitations.create.mutate({ email, orgRole: 'guest', projectId: DEMO.project, projectRole: 'client_rep', partyId: DEMO.partyClient }),
    ).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
  });

  it('the PM invites, sees the invitation and cannot invite the same person twice', async () => {
    const api = client(await signIn(DEMO.users.layla.email));
    const created = await api.invitations.create.mutate({
      email: 'Auditor@Qamar-Health.example', orgRole: 'guest', projectId: DEMO.project, projectRole: 'client_rep', partyId: DEMO.partyClient,
    });
    invitationId = created.id;
    expect(created.link).toBe(`${baseEnv.APP_ORIGIN}/invite/${created.id}`);
    const open = await api.invitations.list.query({ projectId: DEMO.project });
    expect(open.map((i) => i.email)).toContain(email);
    await expect(
      api.invitations.create.mutate({ email, orgRole: 'guest', projectId: DEMO.project, projectRole: 'client_rep', partyId: DEMO.partyClient }),
    ).rejects.toSatisfy((e) => code(e) === 'CONFLICT');
  });

  it('the invited person signs in, accepts, and sees only what a client representative sees', async () => {
    const owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
    await owner.connect();
    const id = '01a230a1-0000-7000-8000-00000000dddd';
    await owner.query('insert into auth."user" (id, name, email, email_verified) values ($1, $2, $3, true) on conflict do nothing', [id, 'Auditor', email]);
    await owner.query('select app.register_app_user($1, $2, $3)', [id, email, 'Auditor']);
    await owner.end();

    const cookie = await signIn(email);
    const me = await client(cookie, null).me.get.query();
    // Someone with an invitation waiting does not get a personal organisation.
    expect(me?.organisations).toEqual([]);
    expect(me?.pending.map((p) => p.id)).toEqual([invitationId]);

    const { orgId } = await client(cookie, null).invitations.accept.mutate({ id: invitationId });
    expect(orgId).toBe(DEMO.org);
    const api = client(cookie);
    const [project] = await api.projects.list.query();
    expect(project?.myRole).toBe('client_rep');
    const people = await api.projects.people.query({ projectId: DEMO.project });
    expect(people.parties.map((p) => p.kind)).toEqual(['internal', 'client']);
  });

  it('someone signing up alone gets a personal organisation', async () => {
    const owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
    await owner.connect();
    const id = '01a230a1-0000-7000-8000-00000000eeee';
    await owner.query('insert into auth."user" (id, name, email, email_verified) values ($1, $2, $3, true) on conflict do nothing', [id, 'Solo PM', 'solo@example.com']);
    await owner.query('select app.register_app_user($1, $2, $3)', [id, 'solo@example.com', 'Solo PM']);
    await owner.end();
    const me = await client(await signIn('solo@example.com'), null).me.get.query();
    expect(me?.organisations).toMatchObject([{ name: 'Solo PM', kind: 'personal', role: 'owner' }]);
  });
});

describe('logging', () => {
  it('redacts anything that looks like text rather than an identifier', () => {
    expect(sanitise({ user: DEMO.users.layla.id, count: 3, quote: 'The total fee is SAR 4,800,000' })).toEqual({
      user: DEMO.users.layla.id,
      count: 3,
      quote: '[redacted]',
    });
  });
});
