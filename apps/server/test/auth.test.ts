import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPool } from '@almodeer/db';
import { prepareTestDatabase } from '../../../packages/db/test/harness';
import { createApp } from '../src/app';
import { loadEnv } from '../src/env';
import { baseEnv } from './helpers';

let pools: { app: pg.Pool; auth: pg.Pool };
let app: ReturnType<typeof createApp>['app'];

beforeAll(async () => {
  await prepareTestDatabase();
  pools = { app: createPool(baseEnv.DATABASE_URL), auth: createPool(baseEnv.AUTH_DATABASE_URL) };
  // Google is set up with placeholder credentials: nothing here reaches Google itself.
  app = createApp(loadEnv({ ...baseEnv, GOOGLE_CLIENT_ID: 'test-client', GOOGLE_CLIENT_SECRET: 'test-secret' }), pools).app;
}, 60_000);

afterAll(async () => {
  await pools?.app.end();
  await pools?.auth.end();
});

const cookiesOf = (res: Response) =>
  res.headers
    .getSetCookie()
    .map((c) => c.split(';')[0])
    .join('; ');

describe('a Google or Microsoft sign-in that does not finish', () => {
  it('comes back to the app’s sign-in screen with the reason when the person cancels', async () => {
    const start = await app.fetch(
      new Request('http://localhost:8787/api/auth/sign-in/social', {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: baseEnv.APP_ORIGIN },
        body: JSON.stringify({ provider: 'google', callbackURL: `${baseEnv.APP_ORIGIN}/` }),
      }),
    );
    expect(start.status).toBe(200);
    const { url } = (await start.json()) as { url: string };
    const state = new URL(url).searchParams.get('state');
    expect(state).toBeTruthy();

    // Google sends the person back like this when they cancel on its consent screen.
    const back = await app.fetch(
      new Request(`http://localhost:8787/api/auth/callback/google?error=access_denied&state=${encodeURIComponent(state!)}`, {
        headers: { cookie: cookiesOf(start) },
        redirect: 'manual',
      }),
    );
    expect(back.status).toBe(302);
    expect(back.headers.get('location')).toBe(`${baseEnv.APP_ORIGIN}/sign-in?error=access_denied`);
  });

  it('never shows the sign-in library’s own English error page', async () => {
    const res = await app.fetch(new Request('http://localhost:8787/api/auth/error?error=state_mismatch', { redirect: 'manual' }));
    expect(res.status).toBe(302);
    expect(res.headers.get('location')).toBe(`${baseEnv.APP_ORIGIN}/sign-in?error=state_mismatch`);
  });
});
