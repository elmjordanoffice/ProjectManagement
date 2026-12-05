import { createAuthClient } from 'better-auth/react';
import type { OrgRole, ProjectRole } from '@almodeer/domain';
import { API_URL } from './config';

export const authClient = createAuthClient({ baseURL: `${API_URL || globalThis.location?.origin || ''}/api/auth` });

export interface ServerConfig {
  providers: { google: boolean; microsoft: boolean };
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
