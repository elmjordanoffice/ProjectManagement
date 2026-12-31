import { openAuthSessionAsync } from 'expo-web-browser';
import type { SignInEnd } from './authClient';
import { apiUrl } from './config.native';
import { request } from './request.native';
import { forgetSession, keepSession, signedInAs } from './safe.native';
import type { WayIn } from './wayIn';

/** Where the system's browser hands the person back to the app (`scheme` in app.json). The server gives a session to no address but the app's own. */
const APP = 'almodeer://';
export const BACK_IN_APP = `${APP}signed-in`;

/**
 * Asks the server about signing in, and keeps the session that its answer gives or lengthens. The head says which app asks, as
 * a browser's says which site: the server's sign-in answers nobody else (`expo()` in apps/server/src/auth.ts). An answer that
 * comes after somebody else signed in, or out, is no longer about who is signed in.
 */
async function asked(path: string, body?: object): Promise<Response> {
  const before = (await signedInAs()).cookie;
  const answer = await request(`/api/auth${path}`, body ? { method: 'POST', headers: { 'content-type': 'application/json', 'expo-origin': APP }, body: JSON.stringify(body) } : { headers: { 'expo-origin': APP } });
  const given = answer.headers.get('set-cookie');
  if (given && (await signedInAs()).cookie === before) await keepSession(given);
  return answer;
}

export async function isSignedIn(): Promise<boolean> {
  const answer = await asked('/get-session');
  if (!answer.ok) throw new Error(`session ${answer.status}`);
  return !!((await answer.json()) as { user?: unknown } | null)?.user;
}

/**
 * Signs somebody in with an account, in the system's own browser over the app: there the person sees whose page asks for their
 * password, and the app never does.
 */
export async function signInWith(way: WayIn): Promise<SignInEnd> {
  const start = await asked('/sign-in/social', { provider: way, callbackURL: BACK_IN_APP, errorCallbackURL: BACK_IN_APP, disableRedirect: true });
  const { url } = start.ok ? ((await start.json()) as { url?: string }) : {};
  if (!url) return { error: 'failed' };
  // The server sends that browser on to the provider, so that it holds the sign-in's own mark, as if the sign-in had begun in it.
  // `showInRecents`: on Android the page would otherwise be gone for whoever looks up a code in another app on the way.
  const end = await openAuthSessionAsync(`${apiUrl()}/api/auth/expo-authorization-proxy?authorizationURL=${encodeURIComponent(url)}`, BACK_IN_APP, { showInRecents: true });
  if (end.type !== 'success') return { error: 'access_denied' };
  const said = new URL(end.url).searchParams;
  const session = said.get('cookie');
  const refused = said.get('error');
  if (refused || !session) return { error: refused ?? 'failed' };
  await keepSession(session);
  return { error: null, here: true };
}

export const signInAs = (email: string): Promise<number> => asked('/dev/sign-in', { email }).then(({ status }) => status);

/** Asks the server to end the session, and gives its answer's number. The session stays in the safe until there is an answer, or nobody could end it any more. */
export async function signOut(): Promise<number> {
  const { status } = await asked('/sign-out', {});
  if (status < 500) await forgetSession();
  return status;
}
