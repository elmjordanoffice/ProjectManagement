/** The start step and the checks before the first request, on a database of their own. */
import { randomBytes } from 'node:crypto';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { MIGRATIONS } from '@almodeer/db';
import { env as local, roleUrl } from '../../../packages/db/scripts/env';
import { TEST_DB } from '../../../packages/db/test/harness';
import { connectionProblem, missingMigrations, reach } from '../src/database';
import { prepareDatabase, startPlan, type Command } from '../src/deploy';
import { loadEnv } from '../src/env';
import { Health, healthRoutes } from '../src/health';
import { checkBeforeServing } from '../src/run';
import { baseEnv } from './helpers';

const NAME = `${TEST_DB}_start`;
const at = (role: 'owner' | 'app' | 'auth') => roleUrl(role, NAME);
const { DATABASE_URL: _app, AUTH_DATABASE_URL: _auth, ...settings } = { ...baseEnv, NODE_ENV: undefined, ALMODEER_DEV_SIGNIN: undefined };
/** A real copy whose two users were made by someone else, as the test server's are. */
const theirs = { ...settings, DATABASE_URL: at('app'), AUTH_DATABASE_URL: at('auth'), GOOGLE_CLIENT_ID: 'g', GOOGLE_CLIENT_SECRET: 'g', ALMODEER_SIGN_UP_EMAILS: 'owner@home.example' };

let admin: pg.Client;
const plain = `start_test_${randomBytes(4).toString('hex')}`;

beforeAll(async () => {
  admin = new pg.Client({ connectionString: local.superuserUrl });
  await admin.connect();
  await admin.query(`drop database if exists ${NAME} with (force)`);
  await admin.query(`create database ${NAME} owner almodeer_owner`);
});
afterAll(async () => {
  await admin.query(`drop database if exists ${NAME} with (force)`);
  for (const role of [`${plain}_bypass`, `${plain}_member`]) await admin.query(`drop role if exists ${role}`);
  await admin.end();
});

const said = (step: Promise<unknown>) => step.then(() => 'nothing', (error: Error) => error.message);
const before = (change: Record<string, string | undefined> = {}) => said(checkBeforeServing(loadEnv({ ...theirs, ...change }), {}, 0));
const prepare = (change: Record<string, string | undefined> = {}, command: Command = 'prepare') => {
  const plan = startPlan({ DATABASE_OWNER_URL: at('owner'), ...change }, command);
  return prepareDatabase({ ...plan, ownerUrl: plan.ownerUrl! }, MIGRATIONS);
};
async function on<T>(url: string, ask: (db: pg.Client) => Promise<T>): Promise<T> {
  const client = await reach('DATABASE_URL', url, {}, 0);
  try {
    return await ask(client);
  } finally {
    await client.end();
  }
}

describe('what a command needs', () => {
  it('prepares with the owner’s address alone, and serves with the two others alone', () => {
    expect(startPlan({ DATABASE_OWNER_URL: at('owner') }, 'prepare')).toEqual({ ownerUrl: at('owner'), roles: [], seedDemo: false, serverEnv: {} });
    for (const command of ['start', 'serve', 'worker'] as const) expect(startPlan(theirs, command)).toEqual({ ownerUrl: null, roles: [], seedDemo: false, serverEnv: {} });
    // Told to serve only, it leaves the database alone, though it has the owner's address.
    expect(startPlan({ ...theirs, DATABASE_OWNER_URL: at('owner') }, 'serve').ownerUrl).toBeNull();
    expect(startPlan({ ...theirs, DATABASE_OWNER_URL: at('owner') }, 'start').ownerUrl).toBe(at('owner'));
  });

  it('says what is missing', () => {
    expect(() => startPlan(settings, 'prepare')).toThrow(/^DATABASE_OWNER_URL is not set\. The prepare command needs/);
    expect(() => startPlan(settings, 'serve')).toThrow(/set DATABASE_URL and AUTH_DATABASE_URL to their two addresses instead/);
    expect(() => startPlan({ ...theirs, AUTH_DATABASE_URL: undefined }, 'serve')).toThrow('DATABASE_URL is set, but AUTH_DATABASE_URL is not.');
    expect(() => startPlan({ ...theirs, BETTER_AUTH_URL: undefined }, 'serve')).toThrow('BETTER_AUTH_URL is not set.');
  });

  it('takes the address Render gives a service only when no other is set', () => {
    const RENDER_EXTERNAL_URL = 'https://service.onrender.com';
    expect(startPlan({ ...theirs, RENDER_EXTERNAL_URL }, 'serve').serverEnv).toEqual({});
    expect(startPlan({ ...theirs, BETTER_AUTH_URL: undefined, APP_ORIGIN: undefined, RENDER_EXTERNAL_URL }, 'serve').serverEnv).toEqual({ BETTER_AUTH_URL: RENDER_EXTERNAL_URL, APP_ORIGIN: RENDER_EXTERNAL_URL });
  });
});

describe('a server before its first request', () => {
  it('says that the database was never prepared, and is not ready', async () => {
    expect(await before()).toMatch(/^The database is not ready for this version of Almodeer: \d+ of its changes are still to be made\. Run the prepare command once/);
    const pool = new pg.Pool({ connectionString: at('app'), max: 1 });
    const answer = await healthRoutes(new Health(pool)).request('/readyz');
    expect([answer.status, await answer.json()]).toEqual([503, { ready: false }]);
    await pool.end();
  });

  it('serves once it is prepared, by several at once or again', async () => {
    await Promise.all([prepare(), prepare(theirs, 'start')]);
    await prepare();
    expect(await before()).toBe('nothing');
    expect(await on(at('app'), (db) => missingMigrations(db, MIGRATIONS))).toEqual([]);
  }, 120_000);

  it('sees a change of this version that is not made yet, and no matter in one of a newer version', async () => {
    await on(at('owner'), (db) => db.query("insert into schema_migration (name) values ('9999_newer.sql')"));
    expect(await before()).toBe('nothing');
    await on(at('owner'), (db) => db.query("update schema_migration set name = 'elsewhere' where name = '0165_vibration.sql'"));
    expect(await before()).toMatch(/: 1 of its changes/);
    await on(at('owner'), (db) => db.query("update schema_migration set name = '0165_vibration.sql' where name = 'elsewhere'"));
  });

  it('refuses a database user that could read every organisation', async () => {
    expect(await before({ DATABASE_URL: at('owner') })).toMatch(/^DATABASE_URL signs in to the database as almodeer_owner, but must sign in as almodeer_app/);
    expect(await before({ AUTH_DATABASE_URL: at('app') })).toMatch(/^AUTH_DATABASE_URL signs in to the database as almodeer_app, but must sign in as almodeer_auth/);
    expect(await before({ DATABASE_URL: local.superuserUrl })).toMatch(/must sign in as almodeer_app/);
    // Of the right name, and still not held to one organisation: made with BYPASSRLS, or given the owner's rights.
    const { checkUser } = await import('../src/database');
    await admin.query(`create role ${plain}_bypass login bypassrls password 'only-for-this-test'`);
    await admin.query(`create role ${plain}_member login password 'only-for-this-test' in role almodeer_owner`);
    for (const [role, why] of [['bypass', /superuser or has BYPASSRLS/], ['member', /the owner of the tables or a member of the owner/]] as const) {
      const url = new URL(at('app'));
      url.username = `${plain}_${role}`;
      url.password = 'only-for-this-test';
      expect(await said(on(url.href, (db) => checkUser(db, 'DATABASE_URL', `${plain}_${role}`)))).toMatch(why);
    }
  });

  it('says that nobody could sign in, or open the first account', async () => {
    expect(await before({ GOOGLE_CLIENT_ID: undefined, GOOGLE_CLIENT_SECRET: undefined })).toMatch(/^Nobody could sign in: no sign-in provider is set\./);
    expect(await before({ ALMODEER_SIGN_UP_EMAILS: undefined })).toMatch(/^Nobody could open the first account/);
    expect(await before({ ALMODEER_SIGN_UP_EMAILS: undefined, ALMODEER_SIGN_UP: 'anyone' })).toBe('nothing');
    // The worker signs nobody in.
    expect(await before({ GOOGLE_CLIENT_ID: undefined, GOOGLE_CLIENT_SECRET: undefined, ALMODEER_SIGN_UP_EMAILS: undefined, ALMODEER_WORKER: 'only' })).toBe('nothing');
    await on(at('owner'), (db) => db.query(`insert into auth."user" (id, name, email) values ('01a2309f-0000-7000-8000-0000000000aa', 'First', 'first@home.example')`));
    expect(await before({ ALMODEER_SIGN_UP_EMAILS: undefined })).toBe('nothing');
  });

  it('says what is wrong with the database’s address, without its password', async () => {
    const wrong = (change: (url: URL) => void) => {
      const url = new URL(at('app'));
      change(url);
      return before({ DATABASE_URL: url.href });
    };
    expect(await wrong((u) => (u.password = 'not-the-password'))).toMatch(/does not accept the password of the user almodeer_app \(DATABASE_URL\)\.$/);
    expect(await wrong((u) => (u.pathname = '/nowhere'))).toMatch(/has no database of the name in DATABASE_URL/);
    expect(await wrong((u) => (u.port = '1'))).toMatch(/can't be reached \(ECONNREFUSED\)/);
    for (const [error, words] of [
      [{ code: '28000', message: 'no pg_hba.conf entry for host "10.0.0.4", user "almodeer_app", database "almodeer", no encryption' }, /accepts encrypted connections only\. Add \?sslmode=verify-full to DATABASE_URL/],
      [{ code: 'SELF_SIGNED_CERT_IN_CHAIN', message: 'self-signed certificate in certificate chain' }, /DATABASE_CA_CERT or DATABASE_CA_FILE/],
      [{ code: 'ERR_TLS_CERT_ALTNAME_INVALID', message: '' }, /certificate for another name/],
    ] as const) {
      const text = connectionProblem(error, 'DATABASE_URL', at('app'))!;
      expect(text).toMatch(words);
      expect(text).not.toContain('almodeer_app:');
    }
  });

  it('says each setting that is missing or wrong, by its name and never by its value', () => {
    const words = (change: Record<string, string | undefined>) => {
      try {
        loadEnv({ ...theirs, ...change });
        return 'nothing';
      } catch (error) {
        return (error as Error).message.split('\n')[0];
      }
    };
    expect(words({ BETTER_AUTH_SECRET: undefined })).toBe('BETTER_AUTH_SECRET is not set.');
    expect(words({ BETTER_AUTH_SECRET: '  ' })).toBe('BETTER_AUTH_SECRET is not set.');
    expect(words({ BETTER_AUTH_SECRET: 'short' })).toBe('BETTER_AUTH_SECRET must be at least 32 characters.');
    expect(words({ FILE_ENCRYPTION_KEY: 'short' })).toBe('FILE_ENCRYPTION_KEY must be 32 random bytes in base64 (openssl rand -base64 32).');
    expect(words({ BETTER_AUTH_URL: 'https://example.com/almodeer' })).toMatch(/^BETTER_AUTH_URL must be a web address with nothing after the host/);
    expect(words({ BETTER_AUTH_URL: 'http://almodeer.example.com' })).toMatch(/^BETTER_AUTH_URL must start with https:\/\/ in production/);
    expect(words({ OIDC_ISSUER: 'http://login.example.com', OIDC_CLIENT_ID: 'a', OIDC_CLIENT_SECRET: 'b' })).toMatch(/^OIDC_ISSUER must start with https:\/\/ in production/);
    expect(words({ PORT: 'http' })).toMatch(/^PORT /);
    expect(words({ FILE_STORAGE: 'ftp' })).toBe('FILE_STORAGE must be disk or s3.');
    expect(words({ FILE_STORAGE: 's3' })).toMatch(/^FILE_STORAGE=s3 needs S3_BUCKET/);
    expect(words({ S3_BUCKET: 'uploads', S3_REGION: 'eu-west-1' })).toMatch(/^S3_BUCKET is set, but FILE_STORAGE is not/);
    expect(words({ S3_BUCKET: 'uploads', S3_REGION: 'eu-west-1', FILE_STORAGE: 'disk' })).toBe('nothing');
    expect(words({ GOOGLE_CLIENT_SECRET: '' })).toMatch(/^GOOGLE_CLIENT_ID is set, but GOOGLE_CLIENT_SECRET is not\./);
    expect(words({ OIDC_ISSUER: 'https://login.example.com' })).toMatch(/^OIDC_ISSUER is set, but OIDC_CLIENT_ID and OIDC_CLIENT_SECRET are not\./);
    expect(words({ TRUSTED_PROXIES: 'anyone' })).toMatch(/^TRUSTED_PROXIES must be addresses, ranges/);
    expect(words({ AI_PROVIDER: 'fixture' })).toMatch(/^AI_PROVIDER=fixture is set in production/);
    expect(words({ AI_PROVIDER: 'replay' })).toMatch(/^AI_PROVIDER=replay is set in production/);
    expect(words({ AI_RECORD: '1' })).toMatch(/^AI_RECORD is set in production/);
    const env = loadEnv({ ...theirs, BETTER_AUTH_URL: 'https://PM.example.com/', APP_ORIGIN: undefined });
    expect([env.BETTER_AUTH_URL, env.APP_ORIGIN]).toEqual(['https://pm.example.com', 'https://pm.example.com']);
  });
});

describe('whether a server is ready', () => {
  it('follows the database and the stop, and never says why', async () => {
    const pool = new pg.Pool({ connectionString: at('app'), max: 2 });
    pool.on('error', () => undefined);
    const health = new Health(pool);
    const ask = async (path: string) => {
      const answer = await healthRoutes(health).request(path);
      return [answer.status, await answer.json()];
    };
    expect(await ask('/readyz')).toEqual([200, { ready: true }]);
    health.stopping = true;
    expect(await ask('/readyz')).toEqual([503, { ready: false }]);
    expect(await ask('/healthz')).toEqual([200, { ok: true }]);
    health.stopping = false;
    await pool.end();
    expect(await ask('/readyz')).toEqual([503, { ready: false }]);
    expect(await ask('/healthz')).toEqual([200, { ok: true }]);
  });
});
