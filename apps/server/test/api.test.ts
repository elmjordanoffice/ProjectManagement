import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createPool, DEMO } from '@almodeer/db';
import { uuidv7 } from '@almodeer/domain';
import { prepareTestDatabase, TEST_DB } from '../../../packages/db/test/harness';
import { roleUrl } from '../../../packages/db/scripts/env';
import { createApp } from '../src/app';
import { createAuth, nameFromEmail } from '../src/auth';
import { loadEnv } from '../src/env';
import { sanitise } from '../src/logger';
import { baseEnv, client as clientFor, code, message, signIn as signInTo } from './helpers';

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

const signIn = (email: string) => signInTo(app, email);
const client = (cookie: string | null, orgId: string | null = DEMO.org) => clientFor(app, cookie, orgId);

/**
 * Removes someone a test signed in, with the personal organisation, sign-in records and invitation
 * that came with them, so later tests see only the seeded people. Audit rows are append-only for the
 * app role; the owner can remove them.
 */
async function removePerson(userId: string, invitationId: string) {
  const owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
  await owner.connect();
  try {
    await owner.query('delete from invitation where id = $1', [invitationId]);
    const personal = await owner.query("select o.id from organisation o join membership m on m.org_id = o.id where m.user_id = $1 and o.kind = 'personal'", [userId]);
    // Memberships first: removing one is audited against its organisation, which must still exist.
    await owner.query('delete from membership where user_id = $1', [userId]);
    await owner.query('delete from organisation where id = any($1)', [personal.rows.map((r: { id: string }) => r.id)]);
    await owner.query('delete from audit_event where actor_user_id = $1', [userId]);
    await owner.query('delete from app_user where id = $1', [userId]);
    await owner.query('delete from auth."user" where id = $1', [userId]);
  } finally {
    await owner.end();
  }
}

describe('configuration and sign-in', () => {
  it('reports which sign-in methods are available', async () => {
    const res = await app.fetch(new Request('http://localhost:8787/api/config'));
    const body = (await res.json()) as { providers: Record<string, boolean>; devSignIn: boolean; devUsers: unknown[] };
    expect(body.providers).toEqual({ google: false, microsoft: false, oidc: null });
    expect(body.devSignIn).toBe(true);
    expect(body.devUsers.length).toBe(Object.keys(DEMO.users).length);
  });

  it('refuses to start in production with development sign-in switched on', () => {
    expect(() => loadEnv({ ...baseEnv, NODE_ENV: 'production' })).toThrow(/must never run in production/);
  });

  it('treats a server started without NODE_ENV as production, so development-only settings are refused', () => {
    const unset = { ...baseEnv, NODE_ENV: undefined, ALMODEER_DEV_SIGNIN: undefined };
    expect(loadEnv(unset)).toMatchObject({ NODE_ENV: 'production', devSignIn: false });
    expect(() => loadEnv({ ...unset, ALMODEER_DEV_SIGNIN: '1' })).toThrow(/must never run in production/);
    expect(() => loadEnv({ ...unset, ALMODEER_TODAY: '2027-03-10' })).toThrow(/ALMODEER_TODAY is set in production/);
    expect(() => loadEnv({ ...unset, AI_FIXTURES: 'fixtures/index.ts' })).toThrow(/AI_FIXTURES is set in production/);
  });

  it('without NODE_ENV, rate-limits sign-in and sends the session cookie only over https', async () => {
    const auth = createAuth(loadEnv({ ...baseEnv, NODE_ENV: undefined, ALMODEER_DEV_SIGNIN: undefined }), pools.auth);
    const context = await auth.$context;
    expect(context.rateLimit.enabled).toBe(true);
    expect(context.authCookies.sessionToken.attributes.secure).toBe(true);
  });

  it('without NODE_ENV, keeps stack traces out of API error responses', async () => {
    vi.stubEnv('NODE_ENV', undefined);
    try {
      // Loaded afresh, as a server started without NODE_ENV loads them.
      vi.resetModules();
      const fresh = await import('../src/app');
      const server = fresh.createApp(loadEnv({ ...baseEnv, NODE_ENV: undefined, ALMODEER_DEV_SIGNIN: undefined }), pools).app;
      const res = await server.fetch(new Request('http://localhost:8787/trpc/me.get'));
      const body = (await res.json()) as { error: { json: { data: Record<string, unknown> } } };
      expect(body.error.json.data.code).toBe('UNAUTHORIZED');
      expect(body.error.json.data).not.toHaveProperty('stack');
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it('sends the session cookie only over https whenever the server is reached over https', async () => {
    const auth = createAuth(loadEnv({ ...baseEnv, BETTER_AUTH_URL: 'https://almodeer.example' }), pools.auth);
    expect((await auth.$context).authCookies.sessionToken.attributes.secure).toBe(true);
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
    // The sign-in service passes on that the address was confirmed, so invitations to it can be opened.
    expect(me?.user).toMatchObject({ email: 'new.person@example.test', name: 'New Person', emailVerified: true });
    expect(me?.organisations).toEqual([expect.objectContaining({ kind: 'personal', role: 'owner' })]);
  });

  it('gives a new account no language, until the app says which they read', async () => {
    const me = client(await signIn('no.language.yet@example.test'), null).me;
    expect((await me.get.query())?.user.locale).toBeNull();
    // What else they change says nothing about it.
    await me.updatePreferences.mutate({ appearance: 'dark' });
    expect((await me.get.query())?.user).toMatchObject({ locale: null, appearance: 'dark' });
    await me.updatePreferences.mutate({ locale: 'ar' });
    expect((await me.get.query())?.user).toMatchObject({ locale: 'ar', appearance: 'dark' });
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

describe('moving the pinned day (development and tests only)', () => {
  const PINNED = { ...baseEnv, ALMODEER_TODAY: '2027-03-10' };
  const move = (server: ReturnType<typeof createApp>['app'], headers: Record<string, string>, body = '{"day":"2027-03-11"}') =>
    server.fetch(new Request('http://localhost:8787/api/dev/today', { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body }));

  it('is not there without its own setting, even with the day pinned and development sign-in on, as on the public demo', async () => {
    const env = loadEnv(PINNED);
    const res = await move(createApp(env, pools).app, { origin: baseEnv.APP_ORIGIN });
    expect(res.status).toBe(404);
    expect(env.ALMODEER_TODAY).toBe('2027-03-10');
  });

  it('a production server refuses to start with it', () => {
    expect(() => loadEnv({ ...baseEnv, NODE_ENV: undefined, ALMODEER_DEV_SIGNIN: undefined, ALMODEER_DEV_CLOCK: '1' })).toThrow(/ALMODEER_DEV_CLOCK is set in production/);
  });

  it('with it, needs someone signed in, and refuses a request from another site, signed in or not', async () => {
    const env = loadEnv({ ...PINNED, ALMODEER_DEV_CLOCK: '1' });
    const server = createApp(env, pools).app;
    // No cookie: what any web page can send.
    expect((await move(server, { origin: baseEnv.APP_ORIGIN })).status).toBe(401);
    expect((await move(server, { origin: 'https://evil.example', 'content-type': 'text/plain' })).status).toBe(403);
    const cookie = await signInTo(server, DEMO.users.yousef.email);
    expect((await move(server, { origin: 'https://evil.example', cookie })).status).toBe(403);
    expect(env.ALMODEER_TODAY).toBe('2027-03-10');
    expect((await move(server, { cookie }, '{"day":"tomorrow"}')).status).toBe(400);
    const res = await move(server, { origin: baseEnv.APP_ORIGIN, cookie });
    expect(res.status).toBe(200);
    expect(env.ALMODEER_TODAY).toBe('2027-03-11');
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
    expect(detail.can).toEqual({ invite: true, readContent: true, manage: true, editDetails: true });
    // Without a pinned date, today is the real date in the project's time zone.
    expect(detail.today).toBe(new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Riyadh' }).format(new Date()));
    const people = await api.projects.people.query({ projectId: DEMO.project });
    expect(people.parties.map((p) => p.kind)).toEqual(['internal', 'client', 'vendor']);
    const docs = await api.projects.documents.query({ projectId: DEMO.project });
    expect(docs.map((d) => d.kind)).toEqual(['contract', 'annex']);
    const contract = await api.projects.document.query({ documentId: DEMO.docContract });
    expect(contract.passages.find((p) => p.clauseRef === '4.3')?.text).toBe('The release for user acceptance testing is due on 15 June 2027.');
    const { hits } = await api.search.find.query({ projectId: DEMO.project, query: 'penalty' });
    expect(hits.flatMap((h) => (h.kind === 'passage' ? [h.clauseRef] : []))).toContain('9.1');
  });

  it('saves language and appearance', async () => {
    await client(cookie).me.updatePreferences.mutate({ locale: 'ar', appearance: 'dark' });
    const me = await client(cookie).me.get.query();
    expect(me?.user).toMatchObject({ locale: 'ar', appearance: 'dark' });
    await client(cookie).me.updatePreferences.mutate({ locale: 'en', appearance: 'system' });
  });

  it('keeps whether a phone vibrates, which it does until it is turned off, and leaves it alone when something else is saved', async () => {
    const chosen = async () => (await client(cookie).me.get.query())?.user.vibration;
    expect(await chosen()).toBe(true);
    await client(cookie).me.updatePreferences.mutate({ vibration: false });
    expect(await chosen()).toBe(false);
    await client(cookie).me.updatePreferences.mutate({ locale: 'en' });
    expect(await chosen()).toBe(false);
    await client(cookie).me.updatePreferences.mutate({ vibration: true });
  });

  it('keeps whether keys work by themselves, which they do until it is turned off, and leaves it alone when something else is saved', async () => {
    const chosen = async () => (await client(cookie).me.get.query())?.user.oneKeyShortcuts;
    expect(await chosen()).toBe(true);
    await client(cookie).me.updatePreferences.mutate({ oneKeyShortcuts: false });
    expect(await chosen()).toBe(false);
    await client(cookie).me.updatePreferences.mutate({ locale: 'en' });
    expect(await chosen()).toBe(false);
    await client(cookie).me.updatePreferences.mutate({ oneKeyShortcuts: true });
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

  it('an invitation counts as sent from the first time its link is copied, and only whoever may invite says so', async () => {
    const api = client(await signIn(DEMO.users.layla.email));
    const sent = async () => (await api.invitations.list.query({ projectId: DEMO.project })).find((i) => i.id === invitationId)!.handedOn;
    expect(await sent()).toBeNull();
    await expect(client(await signIn(DEMO.users.yousef.email)).invitations.handed.mutate({ id: invitationId })).rejects.toSatisfy((e) => code(e) === 'NOT_FOUND');
    expect(await sent()).toBeNull();
    await api.invitations.handed.mutate({ id: invitationId });
    const first = await sent();
    expect(first).not.toBeNull();
    await api.invitations.handed.mutate({ id: invitationId });
    expect(await sent()).toEqual(first);
  });

  it('one that ran out unused is told to whoever can make it anew, and not to anybody else, until a new one is made', async () => {
    const api = client(await signIn(DEMO.users.layla.email));
    const owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
    await owner.connect();
    try {
      const expired = async (of = api) => (await of.invitations.expired.query({ projectId: DEMO.project })).map((i) => ({ email: i.email, role: i.projectRole, party: i.partyId }));
      expect(await expired()).toEqual([]);
      await owner.query("update invitation set expires_at = now() - interval '1 day', created_at = now() - interval '8 days' where id = $1", [invitationId]);
      expect(await expired()).toEqual([{ email, role: 'client_rep', party: DEMO.partyClient }]);
      expect((await api.invitations.list.query({ projectId: DEMO.project })).map((i) => i.email)).not.toContain(email);
      for (const who of ['yousef', 'salma'] as const) expect(await expired(client(await signIn(DEMO.users[who].email)))).toEqual([]);
      await owner.query("update invitation set expires_at = now() - interval '31 days' where id = $1", [invitationId]);
      expect(await expired()).toEqual([]);
      invitationId = (await api.invitations.create.mutate({ email, orgRole: 'guest', projectId: DEMO.project, projectRole: 'client_rep', partyId: DEMO.partyClient })).id;
      await owner.query("update invitation set expires_at = now() - interval '1 day' where email = $1 and id <> $2", [email, invitationId]);
      expect(await expired()).toEqual([]);
    } finally {
      await owner.end();
    }
  });

  it('the invited person signs in, accepts, and sees only what a client representative sees', async () => {
    const owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
    await owner.connect();
    const id = '01a230a1-0000-7000-8000-00000000dddd';
    await owner.query('insert into auth."user" (id, name, email, email_verified) values ($1, $2, $3, true) on conflict do nothing', [id, 'Auditor', email]);
    await owner.query('select app.register_app_user($1, $2, $3, true)', [id, email, 'Auditor']);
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

  it('an invitation opens only once the sign-in service has confirmed the address it was sent to', async () => {
    const address = 'claimed@qamar-health.example';
    const { id: invitationId } = await client(await signIn(DEMO.users.layla.email)).invitations.create.mutate({
      email: address, orgRole: 'guest', projectId: DEMO.project, projectRole: 'client_rep', partyId: DEMO.partyClient,
    });
    // No sign-in opens an account like this one now (sign-in.test.ts). One opened before that held is kept
    // here as it was then: from a Microsoft directory that never confirmed the address.
    const auth = await createAuth(loadEnv(baseEnv), pools.auth).$context;
    const user = { id: uuidv7() };
    await pools.auth.query('insert into auth."user" (id, name, email, email_verified) values ($1, $2, $3, false)', [user.id, 'Claimed', address]);
    await pools.auth.query('select app.register_app_user($1, $2, $3, false)', [user.id, address, 'Claimed']);
    try {
      const api = client(await signIn(address), null);
      const unconfirmed = await api.me.get.query();
      expect(unconfirmed?.user).toMatchObject({ email: address, emailVerified: false });
      expect(unconfirmed?.pending).toEqual([]);

      // A later sign-in in which the provider confirms the address updates the account.
      await auth.internalAdapter.updateUser(user.id, { emailVerified: true });
      const confirmed = await api.me.get.query();
      expect(confirmed?.user.emailVerified).toBe(true);
      expect(confirmed?.pending.map((p) => p.id)).toEqual([invitationId]);
    } finally {
      await removePerson(user.id, invitationId);
    }
  });

  it('a client representative invited as a team member elsewhere in the organisation stays a guest', async () => {
    const owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
    await owner.connect();
    const project = '01a230a1-0000-7000-8000-0000000000c1';
    const party = '01a230a1-0000-7000-8000-0000000000c2';
    const invitation = '01a230a1-0000-7000-8000-0000000000c3';
    try {
      await owner.query("insert into project (id, org_id, name, code) values ($1, $2, 'Second project', 'SEC')", [project, DEMO.org]);
      await owner.query("insert into party (id, org_id, project_id, name, kind) values ($1, $2, $3, 'Sarab Systems', 'internal')", [party, DEMO.org, project]);
      await owner.query(
        `insert into invitation (id, org_id, email, org_role, project_id, project_role, party_id, invited_by, expires_at)
         values ($1, $2, $3, 'member', $4, 'team', $5, $6, now() + interval '14 days')`,
        [invitation, DEMO.org, DEMO.users.salma.email, project, party, DEMO.users.hana.id],
      );
      const cookie = await signIn(DEMO.users.salma.email);
      await expect(client(cookie, null).invitations.accept.mutate({ id: invitation })).rejects.toSatisfy(
        (e) => code(e) === 'FORBIDDEN' && message(e) === 'notAllowed',
      );
      const me = await client(cookie, null).me.get.query();
      expect(me?.organisations).toEqual([expect.objectContaining({ id: DEMO.org, role: 'guest' })]);
    } finally {
      await owner.query('delete from project where id = $1', [project]);
      await owner.end();
    }
  });

  it('someone who is already a guest is not invited onto our side by a project manager', async () => {
    const owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
    await owner.connect();
    const project = '01a230a1-0000-7000-8000-0000000000d1';
    const party = '01a230a1-0000-7000-8000-0000000000d2';
    const outside = '01a230a1-0000-7000-8000-0000000000d3';
    try {
      await owner.query("insert into project (id, org_id, name, code) values ($1, $2, 'Third project', 'THI')", [project, DEMO.org]);
      await owner.query("insert into party (id, org_id, project_id, name, kind) values ($1, $2, $3, 'Sarab Systems', 'internal'), ($4, $2, $3, 'Qamar Health', 'client')", [party, DEMO.org, project, outside]);
      await owner.query("insert into project_member (id, org_id, project_id, user_id, role, party_id) values (app.uuidv7(), $1, $2, $3, 'manager', $4)", [DEMO.org, project, DEMO.users.hana.id, party]);
      const hana = client(await signIn(DEMO.users.hana.email), DEMO.org);
      await expect(
        hana.invitations.create.mutate({ email: DEMO.users.salma.email, orgRole: 'member', projectId: project, projectRole: 'team' }),
      ).rejects.toSatisfy((e) => code(e) === 'BAD_REQUEST' && message(e) === 'guestNeedsParty');
      const { id } = await hana.invitations.create.mutate({
        email: DEMO.users.salma.email, orgRole: 'guest', projectId: project, projectRole: 'observer', partyId: outside,
      });
      expect(id).toBeTruthy();
    } finally {
      await owner.query('delete from project where id = $1', [project]);
      await owner.end();
    }
  });

  it('someone signing up alone gets a personal organisation', async () => {
    const owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
    await owner.connect();
    const id = '01a230a1-0000-7000-8000-00000000eeee';
    await owner.query('insert into auth."user" (id, name, email, email_verified) values ($1, $2, $3, true) on conflict do nothing', [id, 'Solo PM', 'solo@example.com']);
    await owner.query('select app.register_app_user($1, $2, $3, true)', [id, 'solo@example.com', 'Solo PM']);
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
