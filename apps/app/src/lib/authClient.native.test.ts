import { beforeEach, describe, expect, it, vi } from 'vitest';
import { safeStandIn } from './phoneStandIn';

const SERVER = 'https://almodeer.example.com';
const COOKIE = '__Secure-almodeer.session_token=one.signed; Max-Age=1209600; Path=/; HttpOnly; Secure; SameSite=Lax';
const HELD = '__Secure-almodeer.session_token=one.signed';

const safe = safeStandIn();
/** What the app keeps by a name, which goes when it is deleted from the phone. */
let device: Map<string, string>;
let asked: { url: string; headers: Headers; init: RequestInit }[];
let answers: (url: string, headers: Headers) => Response | Promise<Response>;
/** What the system's browser comes back with, and the address it was opened at. */
let browser: (url: string) => { type: string; url?: string };

/** The app closed and opened again. */
async function opened() {
  vi.resetModules();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => device.get(key) ?? null,
    setItem: (key: string, value: string) => void device.set(key, value),
    removeItem: (key: string) => void device.delete(key),
  });
  vi.stubGlobal('fetch', async (url: string | URL | Request, init: RequestInit = {}) => {
    const headers = new Headers(init.headers);
    asked.push({ url: String(url), headers, init });
    return answers(String(url), headers);
  });
  vi.doMock('expo-secure-store', () => safe.module);
  vi.doMock('expo-web-browser', () => ({ openAuthSessionAsync: async (url: string) => browser(url) }));
  const { isSignedIn, signInAs, signInWith, signOut } = await import('./authClient.native');
  const { request } = await import('./request.native');
  const { goTo } = await import('../phone/server.native');
  return { goTo, isSignedIn, signInWith, signOut, request, signIn: () => signInAs('layla@almodeer.example') };
}

/** Whom the server hears from when the app asks for something. */
async function heardAs(app: Awaited<ReturnType<typeof opened>>) {
  await app.request('/trpc/me.get');
  return asked.at(-1)!.headers.get('cookie');
}

const signedIn = () => new Response('{"userId":"layla"}', { headers: { 'content-type': 'application/json', 'set-cookie': COOKIE } });

beforeEach(() => {
  safe.held.clear();
  safe.at.broken = false;
  device = new Map([['almodeer.server', SERVER]]);
  asked = [];
  answers = (url) => (url.endsWith('/dev/sign-in') ? signedIn() : Response.json({}));
  browser = () => ({ type: 'cancel' });
});

describe('the session in the phone app', () => {
  it('goes with every request, and is there when the app is opened again', async () => {
    const app = await opened();
    expect(await heardAs(app)).toBeNull();
    expect(await app.signIn()).toBe(200);
    expect(await heardAs(app)).toBe(HELD);
    expect(asked.at(-1)).toMatchObject({ url: `${SERVER}/trpc/me.get`, init: { credentials: 'omit' } });
    expect(await heardAs(await opened())).toBe(HELD);
  });

  it('outlives the first opening of all, in which the app was told its server', async () => {
    device.clear();
    answers = (url) => (url.endsWith('/dev/sign-in') ? signedIn() : Response.json({ providers: {}, devSignIn: true, devUsers: [] }));
    const app = await opened();
    expect(await app.goTo('almodeer.example.com')).toBeNull();
    await app.signIn();
    expect(await heardAs(await opened())).toBe(HELD);
  });

  it('is not what somebody left in the phone’s safe who deleted the app', async () => {
    await (await opened()).signIn();
    device.clear();
    device.set('almodeer.server', SERVER);
    expect(await heardAs(await opened())).toBeNull();
    expect(safe.held.size).toBe(0);
  });

  it('is asked for again where the safe can’t be read, and the app opens', async () => {
    await (await opened()).signIn();
    safe.at.broken = true;
    expect(await heardAs(await opened())).toBeNull();
  });

  it('stays until the server has heard of the sign-out, or nobody could end it there', async () => {
    const app = await opened();
    await app.signIn();
    answers = () => Promise.reject(new Error('java.net.UnknownHostException'));
    await expect(app.signOut()).rejects.toThrow('Failed to fetch');
    expect(await heardAs(app).catch(() => asked.at(-1)!.headers.get('cookie'))).toBe(HELD);
    answers = () => new Response('', { status: 503 });
    expect(await app.signOut()).toBe(503);
    answers = () => Response.json({ success: true });
    expect(await app.signOut()).toBe(200);
    expect(asked.at(-1)!.headers.get('cookie')).toBe(HELD);
    expect(asked.at(-1)!.headers.get('expo-origin')).toBe('almodeer://');
    expect(await heardAs(app)).toBeNull();
  });
});

describe('asking the server who is signed in', () => {
  it('keeps the session that it lengthens, until that ends', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      const app = await opened();
      await app.signIn();
      answers = () => Response.json({ user: { id: 'layla' } }, { headers: { 'set-cookie': COOKIE } });
      vi.setSystemTime(Date.now() + 13 * 86_400_000);
      expect(await app.isSignedIn()).toBe(true);
      answers = () => Response.json(null);
      vi.setSystemTime(Date.now() + 13 * 86_400_000);
      expect(await heardAs(app)).toBe(HELD);
      vi.setSystemTime(Date.now() + 2 * 86_400_000);
      expect(await heardAs(app)).toBeNull();
      expect(await app.isSignedIn()).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it('doesn’t bring somebody back who has signed out meanwhile', async () => {
    const app = await opened();
    await app.signIn();
    let late = (_: Response) => undefined as void;
    answers = (url) => (url.endsWith('/get-session') ? new Promise((then) => (late = then)) : Response.json({}));
    const answer = app.isSignedIn();
    await vi.waitFor(() => expect(asked.at(-1)!.url).toContain('/get-session'));
    await app.signOut();
    late(Response.json({ user: { id: 'layla' } }, { headers: { 'set-cookie': COOKIE } }));
    await answer;
    expect(await heardAs(app)).toBeNull();
  });
});

describe('signing in with an account in the phone app', () => {
  const PROVIDER = 'https://accounts.example/authorize?state=abc&scope=openid';
  const begins = () => {
    answers = (url) => (url.endsWith('/sign-in/social') ? Response.json({ url: PROVIDER, redirect: false }) : Response.json({}));
  };

  it('goes through the system’s browser, and brings the session back', async () => {
    begins();
    let at = '';
    browser = (url) => {
      at = url;
      return { type: 'success', url: `almodeer://signed-in?cookie=${encodeURIComponent(COOKIE)}` };
    };
    const app = await opened();
    expect(await app.signInWith('google')).toEqual({ error: null, here: true });
    expect(JSON.parse(asked[0]!.init.body as string)).toEqual({ provider: 'google', callbackURL: 'almodeer://signed-in', errorCallbackURL: 'almodeer://signed-in', disableRedirect: true });
    expect(at).toBe(`${SERVER}/api/auth/expo-authorization-proxy?authorizationURL=${encodeURIComponent(PROVIDER)}`);
    expect(await heardAs(app)).toBe(HELD);
  });

  it('says that the person turned back, or was refused, and keeps nobody', async () => {
    begins();
    const app = await opened();
    expect(await app.signInWith('google')).toEqual({ error: 'access_denied' });
    browser = () => ({ type: 'success', url: 'almodeer://signed-in?error=not_invited&cookie=almodeer.state%3D%3B%20Max-Age%3D0' });
    expect(await app.signInWith('google')).toEqual({ error: 'not_invited' });
    browser = () => ({ type: 'success', url: 'almodeer://signed-in' });
    expect(await app.signInWith('google')).toEqual({ error: 'failed' });
    answers = () => Response.json({ message: 'no such provider' }, { status: 404 });
    expect(await app.signInWith('google')).toEqual({ error: 'failed' });
    expect(await heardAs(app)).toBeNull();
  });

  it('is handed to nobody by a link that no sign-in waits for', async () => {
    await opened();
    const { redirectSystemPath } = await import('../../app/+native-intent');
    const link = `almodeer://signed-in?cookie=${encodeURIComponent(COOKIE)}`;
    expect(redirectSystemPath({ path: link, initial: true })).toBe('/');
    expect(redirectSystemPath({ path: link, initial: false })).toBeNull();
    expect(redirectSystemPath({ path: 'almodeer://projects/one', initial: true })).toBe('almodeer://projects/one');
    expect(safe.held.size).toBe(0);
  });
});
