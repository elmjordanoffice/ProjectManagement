/** Shared setup for the server tests: the app over the test database, sign-in and a typed client. */
import pg from 'pg';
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

/** What `app.deputy_at_work` tells a person about a run of Deputy's. The connection is the owner's; the function goes by who is asking. */
export async function toldAtWork(owner: pg.Client, userId: string, kind: string, subjectId: string): Promise<boolean> {
  await owner.query('begin');
  try {
    await owner.query("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [userId, DEMO.org]);
    return (await owner.query<{ busy: boolean }>('select app.deputy_at_work($1, $2) as busy', [kind, subjectId])).rows[0]!.busy;
  } finally {
    await owner.query('rollback');
  }
}

/**
 * Reads a page and lets something finish halfway through, as happens when Deputy's words arrive while
 * a page is being read. The read stops at the first statement that needs `table`; `meanwhile` runs
 * then, and the read goes on. The table must be one that `meanwhile` does not read.
 */
export async function whileReading<T>(table: string, read: () => Promise<T>, meanwhile: () => Promise<unknown>): Promise<T> {
  const holder = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
  await holder.connect();
  try {
    await holder.query('begin');
    await holder.query(`lock table ${pg.escapeIdentifier(table)} in access exclusive mode`);
    const reading = read();
    await expect
      .poll(async () => (await holder.query('select count(*)::int as waiting from pg_locks where not granted and relation = $1::regclass', [table])).rows[0].waiting, { timeout: 10_000 })
      .toBeGreaterThan(0);
    await meanwhile();
    await holder.query('rollback');
    return await reading;
  } finally {
    await holder.end();
  }
}
