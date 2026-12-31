import { createAuthClient } from 'better-auth/react';
import { apiUrl, siteUrl } from './config';
import { request } from './request';
import type { WayIn } from './wayIn';

/** What asks the server about signing in. The phones' is `authClient.native.ts`. */
const authClient = createAuthClient({ baseURL: `${apiUrl() || globalThis.location?.origin || ''}/api/auth` });

/** Whether somebody is signed in here, by the server's word. */
export const isSignedIn = (): Promise<boolean> => authClient.getSession().then(({ data }) => !!data?.user);

/** What became of a sign-in with an account: the server's word for why not, or whether the person is in already. A browser has left the app for it instead, and loads it again at `next`. */
export type SignInEnd = { error: string } | { error: null; here: boolean };

export async function signInWith(way: WayIn, next: string): Promise<SignInEnd> {
  const site = siteUrl();
  const { error } = await authClient.signIn.social({ provider: way, callbackURL: `${site}${next}`, errorCallbackURL: `${site}/sign-in?next=${encodeURIComponent(next)}` });
  return error ? { error: 'failed' } : { error: null, here: false };
}

/** Signs in one of the people the server lists for development, and gives its answer's number. */
export async function signInAs(email: string): Promise<number> {
  const { status } = await request('/api/auth/dev/sign-in', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email }) });
  return status;
}

/** Asks the server to end the session, and gives its answer's number. */
export async function signOut(): Promise<number> {
  const { error } = await authClient.signOut();
  return error?.status ?? 200;
}
