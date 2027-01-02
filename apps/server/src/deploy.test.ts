import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { describe, expect, it } from 'vitest';
import { connectionAs, DeployError, ensureLoginRole, scramVerifier, startPlan, type Queryable } from './deploy';
import { loadEnv } from './env';

const OWNER = 'postgresql://almodeer_owner:owner%2Fsecret@dpg-demo-a:5432/almodeer?application_name=x';
const APP_PASSWORD = 'Kx9+/vQ=app%40:secret#with?odd&chars';
const AUTH_PASSWORD = 'zZ8/auth+password=that-is-long-enough';

/** What render.yaml gives the demo service, with RENDER_EXTERNAL_URL as Render sets it. */
const demo = {
  NODE_ENV: 'test',
  DATABASE_OWNER_URL: OWNER,
  ALMODEER_APP_DB_PASSWORD: APP_PASSWORD,
  ALMODEER_AUTH_DB_PASSWORD: AUTH_PASSWORD,
  BETTER_AUTH_SECRET: 'b'.repeat(44),
  FILE_ENCRYPTION_SECRET: 'f'.repeat(44),
  FILE_SIGNING_SECRET: 's'.repeat(44),
  FILE_STORAGE_DIR: '/var/data/files',
  ALMODEER_DEV_SIGNIN: '1',
  ALMODEER_DEMO_SEED: '1',
  ALMODEER_TODAY: '2027-03-10',
  RENDER_EXTERNAL_URL: 'https://almodeer-demo.onrender.com',
};

/** How the pg library reads a connection string, without connecting. */
function parsed(connectionString: string) {
  const client = new pg.Client({ connectionString });
  return { user: client.user, password: client.password, host: client.host, port: client.port, database: client.database };
}

describe('the start step', () => {
  it('connects as another role at the same host and database, whatever the password holds', () => {
    for (const password of [APP_PASSWORD, '%41%%2F', 'a b:c@d/e?f#g[h]i', 'كلمة-سر']) {
      expect(parsed(connectionAs(OWNER, 'almodeer_app', password))).toEqual({
        user: 'almodeer_app',
        password,
        host: 'dpg-demo-a',
        port: 5432,
        database: 'almodeer',
      });
    }
    expect(connectionAs(OWNER, 'almodeer_app', 'p'.repeat(24))).toContain('?application_name=x');
  });

  it('never lets anyone move the public demo’s pinned day: render.yaml does not set ALMODEER_DEV_CLOCK', () => {
    const blueprint = readFileSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../render.yaml'), 'utf8');
    expect(blueprint).toMatch(/- key: ALMODEER_TODAY/);
    expect(blueprint).not.toMatch(/- key: ALMODEER_DEV_CLOCK/);
  });

  it('gives the server settings it accepts, for the demo copy as render.yaml describes it', () => {
    const plan = startPlan(demo);
    expect(plan.roles).toEqual([
      { name: 'almodeer_app', password: APP_PASSWORD, setting: 'ALMODEER_APP_DB_PASSWORD' },
      { name: 'almodeer_auth', password: AUTH_PASSWORD, setting: 'ALMODEER_AUTH_DB_PASSWORD' },
    ]);
    expect(plan.seedDemo).toBe(true);
    expect(parsed(plan.serverEnv.DATABASE_URL!).user).toBe('almodeer_app');
    expect(parsed(plan.serverEnv.AUTH_DATABASE_URL!).password).toBe(AUTH_PASSWORD);
    expect(plan.serverEnv.BETTER_AUTH_URL).toBe('https://almodeer-demo.onrender.com');
    expect(plan.serverEnv.APP_ORIGIN).toBe('https://almodeer-demo.onrender.com');
    const env = loadEnv({ ...demo, ...plan.serverEnv });
    expect(env.devSignIn).toBe(true);
    expect(Buffer.from(env.FILE_ENCRYPTION_KEY, 'base64')).toHaveLength(32);
  });

  it('derives the same file key on every start, so files stored before a restart still open', () => {
    expect(startPlan(demo).serverEnv.FILE_ENCRYPTION_KEY).toBe(startPlan(demo).serverEnv.FILE_ENCRYPTION_KEY);
  });

  it('keeps an address and a file key that are set explicitly', () => {
    const key = Buffer.alloc(32, 7).toString('base64');
    const plan = startPlan({ ...demo, BETTER_AUTH_URL: 'https://pm.example.com', APP_ORIGIN: 'https://pm.example.com', FILE_ENCRYPTION_KEY: key });
    expect(plan.serverEnv).not.toHaveProperty('BETTER_AUTH_URL');
    expect(plan.serverEnv).not.toHaveProperty('APP_ORIGIN');
    expect(plan.serverEnv).not.toHaveProperty('FILE_ENCRYPTION_KEY');
  });

  it('still opens the files of a copy that began with a secret and is given a key of its own', () => {
    const FILE_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString('base64');
    const before = startPlan(demo).serverEnv.FILE_ENCRYPTION_KEY;
    expect(startPlan({ ...demo, FILE_ENCRYPTION_KEY }).serverEnv.FILE_ENCRYPTION_OTHER_KEY).toBe(before);
    const FILE_ENCRYPTION_OTHER_KEY = Buffer.alloc(32, 8).toString('base64');
    for (const env of [demo, { ...demo, FILE_ENCRYPTION_KEY: before }, { ...demo, FILE_ENCRYPTION_KEY, FILE_ENCRYPTION_OTHER_KEY }, { ...demo, FILE_ENCRYPTION_KEY, FILE_ENCRYPTION_SECRET: undefined }]) {
      expect(startPlan(env).serverEnv).not.toHaveProperty('FILE_ENCRYPTION_OTHER_KEY');
    }
  });

  it('says plainly what is missing or wrong', () => {
    const refused = (env: Record<string, string | undefined>, message: RegExp) => {
      expect(() => startPlan(env)).toThrow(DeployError);
      expect(() => startPlan(env)).toThrow(message);
    };
    refused({ ...demo, DATABASE_OWNER_URL: undefined }, /DATABASE_OWNER_URL is not set/);
    refused({ ...demo, DATABASE_OWNER_URL: 'not a url' }, /DATABASE_OWNER_URL is not a connection string/);
    refused({ ...demo, ALMODEER_APP_DB_PASSWORD: 'short' }, /ALMODEER_APP_DB_PASSWORD must be at least 24/);
    refused({ ...demo, ALMODEER_AUTH_DB_PASSWORD: 'a password with spaces in it' }, /ALMODEER_AUTH_DB_PASSWORD must be/);
    refused({ ...demo, DATABASE_URL: 'postgres://elsewhere/db' }, /DATABASE_URL is set, but the start step builds it/);
    refused({ ...demo, RENDER_EXTERNAL_URL: undefined }, /BETTER_AUTH_URL is not set/);
    refused({ ...demo, FILE_ENCRYPTION_SECRET: 'short' }, /Set FILE_ENCRYPTION_KEY/);
  });

  it('seeds the demo organisation only outside production, where an unset NODE_ENV counts as production', () => {
    expect(() => startPlan({ ...demo, NODE_ENV: undefined })).toThrow(/ALMODEER_DEMO_SEED is set in production/);
    expect(() => startPlan({ ...demo, NODE_ENV: 'production' })).toThrow(DeployError);
    expect(startPlan({ ...demo, NODE_ENV: 'production', ALMODEER_DEMO_SEED: undefined, ALMODEER_DEV_SIGNIN: undefined }).seedDemo).toBe(false);
  });

  it('hashes a password as PostgreSQL does, so the password itself never reaches the database', () => {
    // Made by PostgreSQL 16: CREATE ROLE ... PASSWORD 'Kx9+/vQ=a long generated password', then read from pg_authid.
    const salt = Buffer.from('ExiwSkoF7e4OOT43/pt7CA==', 'base64');
    expect(scramVerifier('Kx9+/vQ=a long generated password', salt)).toBe(
      'SCRAM-SHA-256$4096:ExiwSkoF7e4OOT43/pt7CA==$n0x0fsMadX06s0TafW7LpaAE62zijleJGI3MbtSBJm4=:wdy2SF7RS1Bug8pf8PJA7PKikKXVxeOQ43Dr6HNmPXU=',
    );
  });
});

/** A database that answers the role lookup with `role` and refuses the statements that start with any of `refuse`. */
function database(role: Record<string, boolean> | null, refuse: string[] = []) {
  const statements: string[] = [];
  const db: Queryable = {
    async query(text) {
      statements.push(text);
      if (text.startsWith('select')) return { rows: role ? [role] : [] };
      if (refuse.some((r) => text.startsWith(r))) throw Object.assign(new Error('permission denied'), { code: '42501' });
      return { rows: [] };
    },
  };
  return { db, statements };
}

const PLAIN = { rolsuper: false, rolbypassrls: false, rolcanlogin: true };
const role = { name: 'almodeer_app', password: APP_PASSWORD, setting: 'ALMODEER_APP_DB_PASSWORD' };
const never = async () => false;

describe('the database roles', () => {
  it('makes a missing role a login role without BYPASSRLS, from its hashed password', async () => {
    const { db, statements } = database(null);
    await ensureLoginRole(db, 'almodeer_owner', role, never);
    expect(statements[1]).toMatch(/^create role "almodeer_app" login nobypassrls password 'SCRAM-SHA-256\$4096:/);
    expect(statements.join('\n')).not.toContain(APP_PASSWORD);
  });

  it('sets the password of a role that is there on every start', async () => {
    const { db, statements } = database(PLAIN);
    await ensureLoginRole(db, 'almodeer_owner', role, never);
    expect(statements[1]).toMatch(/^alter role "almodeer_app" password 'SCRAM-SHA-256\$4096:/);
  });

  it('says what to do when the owner may not create roles', async () => {
    const { db } = database(null, ['create role']);
    const making = ensureLoginRole(db, 'almodeer_owner', role, never);
    await expect(making).rejects.toThrow(DeployError);
    await expect(making).rejects.toThrow(/almodeer_owner may not create the database role almodeer_app.*LOGIN and NOBYPASSRLS/);
  });

  it('refuses a role that could read every organisation', async () => {
    for (const found of [{ ...PLAIN, rolbypassrls: true }, { ...PLAIN, rolsuper: true }, { ...PLAIN, rolcanlogin: false }]) {
      const { db, statements } = database(found);
      await expect(ensureLoginRole(db, 'almodeer_owner', role, never)).rejects.toThrow(/is not a plain login role/);
      expect(statements).toHaveLength(1);
    }
  });

  it('uses a role someone else made only when it signs in with the password the service holds', async () => {
    const { db } = database(PLAIN, ['alter role']);
    await expect(ensureLoginRole(db, 'almodeer_owner', role, async () => true)).resolves.toBeUndefined();
    await expect(ensureLoginRole(db, 'almodeer_owner', role, never)).rejects.toThrow(/may not set its password, and it does not sign in .* ALMODEER_APP_DB_PASSWORD setting/);
  });
});
