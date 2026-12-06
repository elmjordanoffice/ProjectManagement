/** Shared setup for the server tests: the app over the test database, sign-in and a typed client. */
import { createTRPCClient, httpLink, TRPCClientError } from '@trpc/client';
import superjson from 'superjson';
import { expect } from 'vitest';
import { mkdtempSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DEMO } from '@almodeer/db';
import { TEST_DB } from '../../../packages/db/test/harness';
import { roleUrl } from '../../../packages/db/scripts/env';
import { ORG_HEADER, type createApp } from '../src/app';
import type { AppRouter } from '../src/router';

export const baseEnv = {
  NODE_ENV: 'test',
  DATABASE_URL: roleUrl('app', TEST_DB),
  AUTH_DATABASE_URL: roleUrl('auth', TEST_DB),
  BETTER_AUTH_SECRET: 'test-secret-that-is-long-enough-for-better-auth',
  BETTER_AUTH_URL: 'http://localhost:8787',
  APP_ORIGIN: 'http://localhost:8787',
  ALMODEER_DEV_SIGNIN: '1',
  FILE_STORAGE_DIR: mkdtempSync(path.join(os.tmpdir(), 'almodeer-files-')),
  FILE_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString('base64'),
  FILE_SIGNING_SECRET: 'test-signing-secret-that-is-long-enough',
};

type App = ReturnType<typeof createApp>['app'];

export async function signIn(app: App, email: string): Promise<string> {
  const res = await app.fetch(
    new Request('http://localhost:8787/api/auth/dev/sign-in', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: baseEnv.APP_ORIGIN },
      body: JSON.stringify({ email }),
    }),
  );
  expect(res.status).toBe(200);
  return res.headers
    .getSetCookie()
    .map((c) => c.split(';')[0])
    .join('; ');
}

export function client(app: App, cookie: string | null, orgId: string | null = DEMO.org) {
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

export const code = (e: unknown) => (e instanceof TRPCClientError ? (e.data as { code?: string })?.code : undefined);
export const message = (e: unknown) => (e instanceof TRPCClientError ? e.message : undefined);
