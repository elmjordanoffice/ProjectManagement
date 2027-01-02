/** Signing in with a provider of one's own, who may open an account, and the limit on trying, as a real copy has them. */
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPool, DEMO } from '@almodeer/db';
import { roleUrl } from '../../../packages/db/scripts/env';
import { prepareTestDatabase, TEST_DB } from '../../../packages/db/test/harness';
import { createApp } from '../src/app';
import { loadEnv } from '../src/env';
import { checkProvider } from '../src/oidc';
import { baseEnv, client, signIn } from './helpers';
import { OidcStandIn, type Person } from './oidcStandIn';

let pools: { app: pg.Pool; auth: pg.Pool };
let provider: OidcStandIn;
type App = ReturnType<typeof createApp>['app'];

beforeAll(async () => {
  await prepareTestDatabase();
  pools = { app: createPool(baseEnv.DATABASE_URL), auth: createPool(baseEnv.AUTH_DATABASE_URL) };
  provider = await new OidcStandIn().start();
}, 60_000);
afterAll(async () => {
  await provider?.stop();
  await pools?.app.end();
  await pools?.auth.end();
});

const real = { ...baseEnv, NODE_ENV: undefined, ALMODEER_DEV_SIGNIN: undefined };
const copy = (settings: Record<string, string | undefined> = {}) => createApp(loadEnv({ ...real, ...provider.settings(), ...settings }), pools).app;

const cookies = (res: Response) =>
  res.headers
    .getSetCookie()
    .map((c) => c.split(';')[0])
    .join('; ');

const begin = (app: App, headers: Record<string, string> = {}, from?: string) =>
  app.fetch(
    new Request('http://localhost:8787/api/auth/sign-in/social', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: baseEnv.APP_ORIGIN, ...headers },
      body: JSON.stringify({ provider: 'oidc', callbackURL: `${baseEnv.APP_ORIGIN}/`, errorCallbackURL: `${baseEnv.APP_ORIGIN}/sign-in?next=%2F` }),
    }),
    from ? { incoming: { socket: { remoteAddress: from } } } : undefined,
  );

let turn = 0;
/** Goes through the whole sign-in as a browser does. Gives back where it ends and the session's cookie, if there is one. */
async function comeIn(app: App, person: Person | null): Promise<{ at: string; cookie: string | null }> {
  provider.person = person;
  // Each from an address of its own: the limit on trying has a test of its own.
  const start = await begin(app, {}, `198.51.100.${++turn}`);
  expect(start.status).toBe(200);
  const { url } = (await start.json()) as { url: string };
  expect(new URL(url).origin).toBe(provider.issuer);
  const there = await fetch(url, { redirect: 'manual' });
  const back = await app.fetch(new Request(there.headers.get('location')!, { headers: { cookie: cookies(start) }, redirect: 'manual' }));
  expect(back.status).toBe(302);
  const cookie = cookies(back);
  const at = new URL(back.headers.get('location')!);
  // The library repeats the code as a description; the screen reads the code.
  at.searchParams.delete('error_description');
  return { at: at.href, cookie: /session_token=[^;]+/.test(cookie) ? cookie : null };
}

const refused = (code: string) => ({ at: `${baseEnv.APP_ORIGIN}/sign-in?next=%2F&error=${code}`, cookie: null });
const who = async (app: App, cookie: string | null) => (await client(app, cookie, null).me.get.query())!;
const accounts = async (email: string) => (await pools.auth.query('select email_verified from auth."user" where email = $1', [email])).rows as { email_verified: boolean }[];
const everyone = { ALMODEER_SIGN_UP: 'anyone' };

describe('sign-in with a provider the settings name', () => {
  it('is offered by its name, and the pages may still send a form nowhere but here', async () => {
    const res = await copy().fetch(new Request('http://localhost:8787/api/config'));
    expect(await res.json()).toEqual({ providers: { google: false, microsoft: false, oidc: 'Example ID' }, devSignIn: false, devUsers: [] });
    expect(res.headers.get('content-security-policy')).toMatch(/; form-action 'self'$/);
  });

  it('signs a person in with a session of their own and an organisation of their own', async () => {
    const app = copy(everyone);
    const { at, cookie } = await comeIn(app, { sub: 'nadia', email: 'Nadia@own.example', email_verified: true, name: 'Nadia Karam' });
    expect(at).toBe(`${baseEnv.APP_ORIGIN}/`);
    const me = await who(app, cookie);
    expect(me.user).toMatchObject({ email: 'nadia@own.example', name: 'Nadia Karam' });
    expect(me.organisations).toMatchObject([{ role: 'owner', kind: 'personal' }]);
    expect(await accounts('nadia@own.example')).toEqual([{ email_verified: true }]);
    // The same person again: the same account.
    const again = await comeIn(app, { sub: 'nadia', email: 'nadia@own.example', email_verified: true, name: 'Nadia Karam' });
    expect((await who(app, again.cookie)).user.id).toBe(me.user.id);
  });

  it('keeps a name and a picture of a sensible length, whatever a provider or the person’s own request sends', async () => {
    const app = copy(everyone);
    const kept = async () => (await pools.auth.query<{ name: string; image: string | null }>(`select name, image from auth."user" where email = 'long@own.example'`)).rows[0]!;
    const { cookie } = await comeIn(app, { sub: 'long', email: 'long@own.example', email_verified: true, name: ` ${'n'.repeat(5000)}` });
    expect((await who(app, cookie)).user.name).toBe('n'.repeat(200));
    expect((await kept()).name).toBe('n'.repeat(200));
    const change = (body: object) =>
      app.fetch(new Request('http://localhost:8787/api/auth/update-user', { method: 'POST', headers: { 'content-type': 'application/json', origin: baseEnv.APP_ORIGIN, cookie: cookie! }, body: JSON.stringify(body) }));
    expect((await change({ image: 'https://pictures.example/me.png' })).status).toBe(200);
    expect((await kept()).image).toBe('https://pictures.example/me.png');
    expect((await change({ name: 'ن'.repeat(40_000), image: `data:image/png;base64,${'A'.repeat(20_000)}` })).status).toBe(200);
    expect(await kept()).toEqual({ name: 'ن'.repeat(200), image: null });
  });

  it('opens no account on an address the provider has not confirmed, even where anyone may open one', async () => {
    const app = copy(everyone);
    for (const [sub, email_verified] of [['one', undefined], ['two', false], ['three', 'false']] as const) {
      expect(await comeIn(app, { sub, email: `${sub}@unsure.example`, email_verified, name: sub })).toEqual(refused('email_not_confirmed'));
      expect(await accounts(`${sub}@unsure.example`)).toEqual([]);
    }
    // Whoever the address belongs to is not kept out by somebody who tried it first.
    const { cookie } = await comeIn(app, { sub: 'the-owner', email: 'two@unsure.example', email_verified: true, name: 'Two' });
    expect((await who(app, cookie)).user).toMatchObject({ email: 'two@unsure.example', emailVerified: true });
    // Someone else's account is not joined on an address nobody confirmed.
    expect(await comeIn(app, { sub: 'thief', email: DEMO.users.layla.email, name: 'Not Layla' })).toEqual(refused('account_not_linked'));
  });

  it('refuses a token that was signed, made or meant for something else', async () => {
    const app = copy(everyone);
    const person = { sub: 'forged', email: 'forged@own.example', email_verified: true, name: 'Forged' };
    for (const claims of [{ iss: 'https://elsewhere.example' }, { aud: 'another-client' }, { nonce: 'another' }, { exp: 1 }]) {
      provider.claims = claims;
      expect((await comeIn(app, person)).cookie, JSON.stringify(claims)).toBeNull();
    }
    provider.claims = {};
    provider.forged = true;
    expect((await comeIn(app, person)).cookie).toBeNull();
    provider.forged = false;
    expect(await accounts(person.email)).toEqual([]);
  });

  it('gives the secret the way the provider takes it', async () => {
    const app = copy(everyone);
    const person = { sub: 'nadia', email: 'nadia@own.example', email_verified: true, name: 'Nadia Karam' };
    for (const [methods, by] of [[['client_secret_basic'], 'client_secret_basic'], [['client_secret_post'], 'client_secret_post'], [undefined, 'client_secret_basic']] as const) {
      provider.methods = methods ? [...methods] : undefined;
      expect((await comeIn(app, person)).cookie).not.toBeNull();
      expect(provider.secretsBy.at(-1)).toBe(by);
    }
    provider.methods = ['client_secret_basic', 'client_secret_post'];
  });

  it('comes back to the sign-in screen when the person cancels', async () => {
    expect(await comeIn(copy(), null)).toEqual(refused('access_denied'));
  });

  it('is asked for at start: a wrong address is said, and a provider that is away keeps nobody out', async () => {
    const asked = (OIDC_ISSUER: string) => checkProvider(loadEnv({ ...real, ...provider.settings(), OIDC_ISSUER })).then(() => 'fine', (error: Error) => error.message);
    expect(await asked(provider.issuer)).toBe('fine');
    expect(await asked(`${provider.issuer}/`)).toBe('fine');
    expect(await asked(`${provider.issuer}/realm`)).toMatch(/no OpenID Connect provider is described at/);
    expect(await asked(provider.issuer.replace('127.0.0.1', 'localhost'))).toMatch(new RegExp(`calls itself ${provider.issuer}`));
    expect(await asked('http://127.0.0.1:65531')).toBe('fine');
  });
});

describe('sign-in from the phone app', () => {
  const PHONE = { headers: { 'expo-origin': 'almodeer://' }, back: 'almodeer://signed-in' };
  /** What the app asks before it opens the system's browser. It sends no `Origin`, as only a browser does. */
  const ask = (app: App, way: string, back = PHONE.back, headers: Record<string, string> = PHONE.headers) =>
    app.fetch(
      new Request('http://localhost:8787/api/auth/sign-in/social', {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...headers },
        body: JSON.stringify({ provider: way, callbackURL: back, errorCallbackURL: back, disableRedirect: true }),
      }),
      { incoming: { socket: { remoteAddress: `198.51.100.${++turn}` } } },
    );
  /** Goes through it as that browser does, and gives the address it hands to the app. */
  const comeBack = async (app: App, person: Person | null) => {
    provider.person = person;
    const start = await ask(app, 'oidc');
    const { url, redirect } = (await start.json()) as { url: string; redirect: boolean };
    expect(redirect).toBe(false);
    const there = await fetch(url, { redirect: 'manual' });
    const back = await app.fetch(new Request(there.headers.get('location')!, { headers: { cookie: cookies(start) }, redirect: 'manual' }));
    return new URL(back.headers.get('location')!);
  };

  it('hands the session to the app, which signs out with it too', async () => {
    const app = copy(everyone);
    const at = await comeBack(app, { sub: 'phone', email: 'phone@own.example', email_verified: true, name: 'Somebody Travelling' });
    expect(at.href.startsWith(`${PHONE.back}?`)).toBe(true);
    const cookie = /(?:__Secure-)?almodeer\.session_token=[^;]+/.exec(at.searchParams.get('cookie')!)![0];
    expect((await who(app, cookie)).user).toMatchObject({ email: 'phone@own.example' });
    const out = await app.fetch(new Request('http://localhost:8787/api/auth/sign-out', { method: 'POST', headers: { 'content-type': 'application/json', cookie, ...PHONE.headers }, body: '{}' }));
    expect(out.status).toBe(200);
    await expect(who(app, cookie)).rejects.toThrow('signInRequired');
  });

  it('says why not, and hands over no session', async () => {
    const cancelled = await comeBack(copy(), null);
    expect(cancelled.searchParams.get('error')).toBe('access_denied');
    const stranger = await comeBack(copy(), { sub: 'stranger', email: 'stranger@elsewhere.example', email_verified: true, name: 'Someone New' });
    expect(stranger.searchParams.get('error')).toBe('not_invited');
    for (const at of [cancelled, stranger]) expect(at.searchParams.get('cookie') ?? '').not.toMatch(/session_token=[^;]/);
  });

  it('starts in the browser at the provider and nowhere else', async () => {
    const app = copy({ GOOGLE_CLIENT_ID: 'g', GOOGLE_CLIENT_SECRET: 's' });
    const { url } = (await (await ask(app, 'google')).json()) as { url: string };
    const through = (to: string) => app.fetch(new Request(`http://localhost:8787/api/auth/expo-authorization-proxy?authorizationURL=${encodeURIComponent(to)}`));
    const on = await through(url);
    expect([on.status, on.headers.get('location')]).toEqual([302, url]);
    // The browser has the state by itself then, as if the sign-in had begun in it.
    expect(cookies(on)).toMatch(/almodeer\.state=/);
    expect((await through(url.replace('accounts.google.com', 'accounts.example'))).status).toBe(400);
  });

  it('gives a session to no other app, and to no page of another site', async () => {
    const app = copy(everyone);
    expect((await ask(app, 'oidc', 'another://signed-in')).status).toBe(403);
    expect((await ask(app, 'oidc', PHONE.back, { ...PHONE.headers, origin: 'https://elsewhere.example', cookie: 'almodeer.session_token=x' })).status).toBe(403);
  });
});

describe('the first person of an empty copy', () => {
  it('gets one space of their own, however many pages ask at once, and names it for everyone', async () => {
    const app = copy({ ALMODEER_SIGN_UP_EMAILS: 'first@home.example' });
    const { cookie } = await comeIn(app, { sub: 'first', email: 'first@home.example', email_verified: true, name: 'First Person' });
    // Six connections open already, so the six questions are asked at the same moment.
    await Promise.all(Array.from({ length: 6 }, () => pools.app.query('select pg_sleep(0.05)')));
    const all = await Promise.all(Array.from({ length: 6 }, () => who(app, cookie)));
    const [own] = all[0]!.organisations;
    expect(own).toMatchObject({ kind: 'personal', name: 'First Person', role: 'owner' });
    for (const me of all) expect(me.organisations).toEqual([own]);
    const api = client(app, cookie, own!.id);
    const general = await api.organisation.general.query();
    // Who may create projects says nothing of what it is; a name does.
    const { version } = await api.organisation.updateGeneral.mutate({ name: general.name, projectCreation: 'listed', version: general.version });
    expect((await who(app, cookie)).organisations).toMatchObject([{ kind: 'personal' }]);
    await api.organisation.updateGeneral.mutate({ name: 'Home Projects', projectCreation: 'members', version });
    expect((await who(app, cookie)).organisations).toEqual([{ ...own, kind: 'company', name: 'Home Projects' }]);
  });
});

describe('who may open an account', () => {
  const someone = (email: string, email_verified = true): Person => ({ sub: email, email, email_verified, name: 'Someone New' });

  it('is for invited people alone in production, unless the settings say otherwise', () => {
    expect(loadEnv(real).ALMODEER_SIGN_UP).toBe('invited');
    expect(loadEnv({ ...real, ALMODEER_SIGN_UP: 'anyone' }).ALMODEER_SIGN_UP).toBe('anyone');
    expect(loadEnv(baseEnv).ALMODEER_SIGN_UP).toBe('anyone');
    expect(() => loadEnv({ ...real, ALMODEER_SIGN_UP: 'everyone' })).toThrow('ALMODEER_SIGN_UP must be invited or anyone.');
    expect(() => loadEnv({ ...real, ALMODEER_SIGN_UP_EMAILS: 'example.com' })).toThrow(/holds “example.com”, which is neither/);
  });

  it('refuses a stranger, and leaves nothing of them behind', async () => {
    expect(await comeIn(copy(), someone('stranger@elsewhere.example'))).toEqual(refused('not_invited'));
    expect(await accounts('stranger@elsewhere.example')).toEqual([]);
    expect((await pools.auth.query("select 1 from auth.account where account_id = 'stranger@elsewhere.example'")).rowCount).toBe(0);
  });

  it('lets in the addresses and the domains the settings name, and no address that only looks like one', async () => {
    const app = copy({ ALMODEER_SIGN_UP_EMAILS: 'Owner@home.example, @office.example' });
    for (const email of ['owner@home.example', 'anyone@office.example', 'Capital@OFFICE.example']) expect((await comeIn(app, someone(email))).cookie, email).not.toBeNull();
    for (const email of ['other@home.example', 'a@sub.office.example', 'a@notoffice.example', 'a@office.example.elsewhere.example', 'office.example@elsewhere.example']) {
      expect(await comeIn(app, someone(email)), email).toEqual(refused('not_invited'));
    }
    expect(await comeIn(app, someone('typed@office.example', false))).toEqual(refused('email_not_confirmed'));
  });

  it('lets in someone with an open invitation, to that organisation and not one of their own', async () => {
    const app = copy();
    const layla = client(createApp(loadEnv(baseEnv), pools).app, await signIn(createApp(loadEnv(baseEnv), pools).app, DEMO.users.faris.email));
    await layla.organisation.invite.mutate({ email: 'Invited@Partner.example', role: 'member' });
    expect(await comeIn(app, someone('invited@partner.example', false))).toEqual(refused('email_not_confirmed'));
    const { cookie } = await comeIn(app, someone('invited@partner.example'));
    const me = await who(app, cookie);
    expect(me.organisations).toEqual([]);
    expect(me.pending).toHaveLength(1);
    await client(app, cookie, null).invitations.accept.mutate({ id: me.pending[0]!.id });
    expect((await who(app, cookie)).organisations.map((o) => o.id)).toEqual([DEMO.org]);
  });

  it('refuses someone whose invitation was withdrawn or has run out', async () => {
    const app = copy();
    const dev = createApp(loadEnv(baseEnv), pools).app;
    const faris = client(dev, await signIn(dev, DEMO.users.faris.email));
    const { id } = await faris.organisation.invite.mutate({ email: 'late@partner.example', role: 'member' });
    await faris.invitations.revoke.mutate({ id });
    expect(await comeIn(app, someone('late@partner.example'))).toEqual(refused('not_invited'));
    await faris.organisation.invite.mutate({ email: 'later@partner.example', role: 'member' });
    const owner = createPool(roleUrl('owner', TEST_DB), 1);
    await owner.query("update invitation set expires_at = now() - interval '1 minute' where email = 'later@partner.example'");
    await owner.end();
    expect(await comeIn(app, someone('later@partner.example'))).toEqual(refused('not_invited'));
  });

  it('never asks someone who has an account', async () => {
    // Opened above, while anyone could.
    expect((await comeIn(copy(), { sub: 'nadia', email: 'nadia@own.example', email_verified: true, name: 'Nadia Karam' })).cookie).not.toBeNull();
    expect((await comeIn(copy(), { sub: 'layla', email: DEMO.users.layla.email, email_verified: true, name: 'Layla Haddad' })).cookie).not.toBeNull();
  });

  it('learns whether an address is invited through its own database user alone', async () => {
    await expect(pools.app.query('select app.has_open_invitation($1)', ['a@b.example'])).rejects.toMatchObject({ code: '42501' });
    await expect(pools.app.query('select * from auth.rate_limit')).rejects.toMatchObject({ code: '42501' });
    await expect(pools.auth.query('select * from public.invitation')).rejects.toMatchObject({ code: '42501' });
  });
});

describe('the limit on starting a sign-in', () => {
  const statuses = async (app: App, times: number, from: string, forwarded?: string) => {
    const seen = new Set<number>();
    for (let i = 0; i < times; i++) seen.add((await begin(app, forwarded ? { 'x-forwarded-for': forwarded } : {}, from)).status);
    return [...seen];
  };

  it('counts each address by itself, over two servers together', async () => {
    const [one, two] = [copy(), copy()];
    expect(await statuses(one, 20, '203.0.113.1')).toEqual([200]);
    expect(await statuses(two, 10, '203.0.113.1')).toEqual([200]);
    expect(await statuses(two, 1, '203.0.113.1')).toEqual([429]);
    expect(await statuses(one, 1, '203.0.113.1')).toEqual([429]);
    expect(await statuses(one, 1, '203.0.113.2')).toEqual([200]);
  });

  it('is not escaped by writing another address in the request, nor by the header the server uses itself', async () => {
    const app = copy({ TRUSTED_PROXIES: 'private' });
    for (let i = 0; i < 30; i++) expect((await begin(app, { 'x-forwarded-for': `192.0.2.${i}`, 'x-almodeer-client-address': `192.0.2.${i}` }, '203.0.113.9')).status).toBe(200);
    expect((await begin(app, { 'x-forwarded-for': '192.0.2.99', 'x-almodeer-client-address': '192.0.2.99' }, '203.0.113.9')).status).toBe(429);
  });

  it('counts people behind the named proxy apart, by what the proxy says', async () => {
    const app = copy({ TRUSTED_PROXIES: 'private' });
    expect(await statuses(app, 30, '10.0.0.7', '192.0.2.200')).toEqual([200]);
    expect(await statuses(app, 1, '10.0.0.7', '192.0.2.200')).toEqual([429]);
    expect(await statuses(app, 1, '10.0.0.8', 'made-up, 192.0.2.200, 10.0.0.7')).toEqual([429]);
    expect(await statuses(app, 1, '10.0.0.7', '192.0.2.201')).toEqual([200]);
  });
});
