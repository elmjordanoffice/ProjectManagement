import { parseSetCookieHeader } from 'better-auth/cookies/utils';
import * as SecureStore from 'expo-secure-store';
import { local } from './local';

/**
 * The phone's own safe (Keychain, Keystore). It holds one thing, the session of whoever is signed in, and gives it to nothing but
 * this app on this phone. It opens once the phone has been unlocked after a start, not only while it is unlocked: a question
 * that goes out as the screen locks would otherwise go without the session, and its answer would sign the person out.
 */
const OF_THIS_PHONE: SecureStore.SecureStoreOptions = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY };
const SESSION = 'almodeer_session';

/** The server's cookies by their names, each with the time it ends, or none. The server says what they are, and only the server reads them. */
type Cookies = Record<string, { value: string; until: number | null }>;

/** Whatever is in the safe after this is this installation's own, whether or not it was ever read. */
async function write(now: Cookies): Promise<void> {
  if (Object.keys(now).length) await SecureStore.setItemAsync(SESSION, JSON.stringify(now), OF_THIS_PHONE);
  else await SecureStore.deleteItemAsync(SESSION, OF_THIS_PHONE);
  local.set('opened', '1');
}

/** What was read, as every request needs it and opening the safe takes its time. What can't be put into the safe holds for as long as the app runs. */
let known: Promise<Cookies> | null = null;

async function read(): Promise<Cookies> {
  // An iPhone keeps what is in its safe when an app is deleted. Whoever installs it again starts signed out, as on a new phone.
  if (local.get('opened') === null) {
    await write({});
    return {};
  }
  return JSON.parse((await SecureStore.getItemAsync(SESSION, OF_THIS_PHONE)) ?? '{}') as Cookies;
}

/** A safe that can't be read holds nothing: the person signs in again. It is tried anew each time. */
function cookies(): Promise<Cookies> {
  if (known) return known;
  const now: Promise<Cookies> = read().catch(() => {
    if (known === now) known = null;
    return {};
  });
  return (known = now);
}

async function keep(now: Cookies): Promise<void> {
  known = Promise.resolve(now);
  await write(now);
}

/** Who is signed in, for the head of a request. */
export async function signedInAs(): Promise<{ cookie?: string }> {
  const now = Object.entries(await cookies()).filter(([, { until }]) => until === null || until > Date.now());
  return now.length ? { cookie: now.map(([name, { value }]) => `${name}=${value}`).join('; ') } : {};
}

/** Keeps the session that the server gave, as its `Set-Cookie` says it. */
export async function keepSession(given: string): Promise<void> {
  const now = { ...(await cookies()) };
  for (const [name, { value, expires, 'max-age': seconds }] of parseSetCookieHeader(given)) {
    const until = seconds === undefined ? (expires?.getTime() ?? null) : Date.now() + seconds * 1000;
    if (until !== null && until <= Date.now()) delete now[name];
    else now[name] = { value, until };
  }
  await keep(now);
}

export const forgetSession = (): Promise<void> => keep({});
