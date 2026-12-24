import { createAuthClient } from 'better-auth/react';
import type { OrgRole, ProjectRole } from '@almodeer/domain';
import { API_URL } from './config';
import { local } from './local';

export const authClient = createAuthClient({ baseURL: `${API_URL || globalThis.location?.origin || ''}/api/auth` });

const OWED = 'signOutOwed';

/** Whether somebody signed out here and the server hasn't heard of it yet. Until it has, nobody's pages are asked for. */
export const signOutOwed = (): boolean => local.get(OWED) !== null;

/** Ends the session on the server. Where no answer comes it stays owed, also after a reload, and `settleSignOut` finishes it. */
export async function signOutOnServer(): Promise<void> {
  local.set(OWED, '1');
  const { error } = await authClient.signOut();
  if (error && error.status >= 500) throw new Error(`sign-out ${error.status}`);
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
  const res = await fetch(`${API_URL}/api/config`, { credentials: 'include' });
  if (!res.ok) throw new Error(`config ${res.status}`);
  return (await res.json()) as ServerConfig;
}

export async function devSignIn(email: string): Promise<void> {
  const res = await fetch(`${API_URL}/api/auth/dev/sign-in`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  if (!res.ok) throw new Error(`sign-in ${res.status}`);
}
