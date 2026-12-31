import type { OrgRole, ProjectRole } from '@almodeer/domain';
import { signInAs, signOut } from './authClient';
import { local } from './local';
import { request } from './request';

const OWED = 'signOutOwed';

/** Whether somebody signed out here and the server hasn't heard of it yet. Until it has, nobody's pages are asked for. */
export const signOutOwed = (): boolean => local.get(OWED) !== null;

/** Ends the session on the server. Where no answer comes it stays owed, also after a reload, and `settleSignOut` finishes it. */
export async function signOutOnServer(): Promise<void> {
  local.set(OWED, '1');
  const status = await signOut();
  if (status >= 500) throw new Error(`sign-out ${status}`);
  local.set(OWED, null);
}

/** Finishes a sign-out that is owed. It fails while the server can't be reached, so nobody signs in over a session that is still open. */
export async function settleSignOut(): Promise<void> {
  if (signOutOwed()) await signOutOnServer();
}

export interface ServerConfig {
  /** The ways to sign in this copy has; `oidc` is the name of a provider of its own, for the button. */
  providers: { google: boolean; microsoft: boolean; oidc: string | null };
  devSignIn: boolean;
  devUsers: { email: string; name: string; orgRole: OrgRole; projectRole: ProjectRole | null }[];
}

export async function fetchServerConfig(): Promise<ServerConfig> {
  const res = await request('/api/config');
  if (!res.ok) throw new Error(`config ${res.status}`);
  return (await res.json()) as ServerConfig;
}

export async function devSignIn(email: string): Promise<void> {
  const status = await signInAs(email);
  if (status >= 300) throw new Error(`sign-in ${status}`);
}
