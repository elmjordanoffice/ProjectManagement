/**
 * The container's start step, for a host that gives the application a single database user, the
 * one that owns the database, as Render does (render.yaml, docs/deploy-render.md). Before the
 * server starts, it makes the two login roles the migrations grant to, applies the migrations as
 * the owner, seeds the demo organisation once when asked, and works out the server's connection
 * settings from these. start.ts runs it.
 */
import { createHash, createHmac, pbkdf2Sync, randomBytes } from 'node:crypto';
import pg from 'pg';
import { DEMO, migrate, seedDemo } from '@almodeer/db';
import { log } from './logger';

/** A problem the person deploying can fix, in plain words. The start step prints it alone, with no stack trace. */
export class DeployError extends Error {}

/** The roles the migrations grant to by name, the settings that hold their passwords, and the server settings built for them. */
export const ROLES = [
  { name: 'almodeer_app', passwordKey: 'ALMODEER_APP_DB_PASSWORD', urlKey: 'DATABASE_URL' },
  { name: 'almodeer_auth', passwordKey: 'ALMODEER_AUTH_DB_PASSWORD', urlKey: 'AUTH_DATABASE_URL' },
] as const;

export interface LoginRole {
  name: string;
  password: string;
  /** The setting the password comes from, for the messages. */
  setting: string;
}

export interface StartPlan {
  ownerUrl: string;
  roles: LoginRole[];
  seedDemo: boolean;
  /** Settings added to the server's environment before it starts. */
  serverEnv: Record<string, string>;
}

/** Letters, digits and punctuation, as a generated secret has: SCRAM treats any other character differently (scramVerifier). */
const PASSWORD = /^[\x21-\x7e]{24,}$/;

/**
 * What the start step will do, from the environment. The public address comes from BETTER_AUTH_URL
 * and APP_ORIGIN when they are set, and otherwise from RENDER_EXTERNAL_URL, which Render sets for a
 * web service. The file key comes from FILE_ENCRYPTION_KEY when it is set, and otherwise is derived
 * from FILE_ENCRYPTION_SECRET, so a generated secret of any shape will do.
 */
export function startPlan(env: Record<string, string | undefined>): StartPlan {
  const ownerUrl = env.DATABASE_OWNER_URL?.trim();
  if (!ownerUrl) {
    throw new DeployError('DATABASE_OWNER_URL is not set. It is the connection string of the database user that owns the database; render.yaml takes it from the database.');
  }
  const roles: LoginRole[] = [];
  const serverEnv: Record<string, string> = {};
  for (const role of ROLES) {
    if (env[role.urlKey]) {
      throw new DeployError(`${role.urlKey} is set, but the start step builds it from DATABASE_OWNER_URL and ${role.passwordKey}. Remove ${role.urlKey}.`);
    }
    const password = env[role.passwordKey] ?? '';
    if (!PASSWORD.test(password)) {
      throw new DeployError(
        `${role.passwordKey} must be at least 24 random letters, digits and punctuation marks, with no spaces. It becomes the password of the database role ${role.name}.`,
      );
    }
    roles.push({ name: role.name, password, setting: role.passwordKey });
    serverEnv[role.urlKey] = connectionAs(ownerUrl, role.name, password);
  }

  const external = env.RENDER_EXTERNAL_URL?.trim();
  for (const key of ['BETTER_AUTH_URL', 'APP_ORIGIN'] as const) {
    if (env[key]) continue;
    if (!external) {
      throw new DeployError(`${key} is not set. Set it to the address people open, such as https://almodeer.example.com. On Render it is taken from RENDER_EXTERNAL_URL when it is not set.`);
    }
    serverEnv[key] = external;
  }

  if (!env.FILE_ENCRYPTION_KEY) {
    const secret = env.FILE_ENCRYPTION_SECRET ?? '';
    if (secret.length < 32) {
      throw new DeployError('Set FILE_ENCRYPTION_KEY (32 random bytes in base64), or FILE_ENCRYPTION_SECRET (at least 32 random characters) for the start step to derive the key from.');
    }
    serverEnv.FILE_ENCRYPTION_KEY = createHash('sha256').update(secret).digest('base64');
  }

  const seed = env.ALMODEER_DEMO_SEED === '1';
  if (seed && env.NODE_ENV !== 'development' && env.NODE_ENV !== 'test') {
    throw new DeployError('ALMODEER_DEMO_SEED is set in production. Remove it: the demo organisation belongs only in a demo copy, which sets NODE_ENV=test.');
  }
  return { ownerUrl, roles, seedDemo: seed, serverEnv };
}

/** The owner's connection string with another role's name and password: the same host, port, database and options. */
export function connectionAs(ownerUrl: string, role: string, password: string): string {
  let url: URL;
  try {
    url = new URL(ownerUrl);
  } catch {
    throw new DeployError('DATABASE_OWNER_URL is not a connection string of the form postgresql://user:password@host/database.');
  }
  // The setters leave a percent sign as it is, so the name and password are encoded first, whole.
  url.username = encodeURIComponent(role);
  url.password = encodeURIComponent(password);
  return url.href;
}

/**
 * The SCRAM-SHA-256 verifier PostgreSQL stores for a password, made here as psql's \password makes
 * it, so the password itself never appears in a statement the database might log. PostgreSQL
 * normalises a password before hashing it; for letters, digits and punctuation that changes nothing.
 */
export function scramVerifier(password: string, salt: Buffer = randomBytes(16), iterations = 4096): string {
  const salted = pbkdf2Sync(password, salt, iterations, 32, 'sha256');
  const storedKey = createHash('sha256').update(createHmac('sha256', salted).update('Client Key').digest()).digest();
  const serverKey = createHmac('sha256', salted).update('Server Key').digest();
  return `SCRAM-SHA-256$${iterations}:${salt.toString('base64')}$${storedKey.toString('base64')}:${serverKey.toString('base64')}`;
}

/** What the role setup needs of a database connection: pg.Client has it, and tests stand in for it. */
export interface Queryable {
  query(text: string, values?: unknown[]): Promise<{ rows: Record<string, unknown>[] }>;
}

const INSUFFICIENT_PRIVILEGE = '42501';

function isRefusal(error: unknown): boolean {
  return (error as { code?: unknown } | null)?.code === INSUFFICIENT_PRIVILEGE;
}

function userOf(connectionString: string): string {
  return decodeURIComponent(new URL(connectionString).username);
}

/**
 * Makes a login role without BYPASSRLS when it is missing, and sets its password on every start.
 * A role someone else made, whose password the owner may not set, is still used when it already
 * signs in with the password this service holds.
 */
export async function ensureLoginRole(db: Queryable, owner: string, role: LoginRole, signsIn: (role: LoginRole) => Promise<boolean>): Promise<void> {
  const name = pg.escapeIdentifier(role.name);
  const password = pg.escapeLiteral(scramVerifier(role.password));
  const found = (await db.query('select rolsuper, rolbypassrls, rolcanlogin from pg_roles where rolname = $1', [role.name])).rows[0];
  if (!found) {
    try {
      await db.query(`create role ${name} login nobypassrls password ${password}`);
    } catch (error) {
      if (!isRefusal(error)) throw error;
      throw new DeployError(
        `The database user ${owner} may not create the database role ${role.name}. Almodeer signs in to the database as two roles of its own, almodeer_app and almodeer_auth, so that the database keeps each organisation's data apart. ` +
          `Have them created once by a user that may create roles (on Render, ask Render support): each with LOGIN and NOBYPASSRLS, almodeer_app with the password in this service's ALMODEER_APP_DB_PASSWORD setting and almodeer_auth with the one in ALMODEER_AUTH_DB_PASSWORD. Then deploy again.`,
      );
    }
    log('info', 'start.role_created', { role: role.name });
    return;
  }
  if (found.rolsuper === true || found.rolbypassrls === true || found.rolcanlogin !== true) {
    throw new DeployError(
      `The database role ${role.name} exists, but it is not a plain login role: it must have LOGIN, and neither SUPERUSER nor BYPASSRLS, because either would let it read every organisation's data. Change the role, then deploy again.`,
    );
  }
  try {
    await db.query(`alter role ${name} password ${password}`);
  } catch (error) {
    if (!isRefusal(error)) throw error;
    if (!(await signsIn(role))) {
      throw new DeployError(
        `The database role ${role.name} exists, but the database user ${owner} may not set its password, and it does not sign in with the password this service holds. Have its password set to the value of this service's ${role.setting} setting, then deploy again.`,
      );
    }
  }
}

async function signsInAs(ownerUrl: string, role: LoginRole): Promise<boolean> {
  const client = new pg.Client({ connectionString: connectionAs(ownerUrl, role.name, role.password) });
  try {
    await client.connect();
    return true;
  } catch {
    return false;
  } finally {
    await client.end().catch(() => undefined);
  }
}

/**
 * Makes the roles, applies the migrations from `migrations` and, when the plan says so, seeds the
 * demo organisation if it is not there yet, so a restart neither seeds it again nor undoes what
 * people did in it. Two starts at once (a deploy while the last one is still starting) take turns.
 */
export async function prepareDatabase(plan: StartPlan, migrations: string): Promise<void> {
  const owner = new pg.Client({ connectionString: plan.ownerUrl, application_name: 'almodeer-start' });
  await owner.connect();
  try {
    await owner.query("select pg_advisory_lock(hashtext('almodeer start step'))");
    for (const role of plan.roles) await ensureLoginRole(owner, userOf(plan.ownerUrl), role, (r) => signsInAs(plan.ownerUrl, r));
    const applied = await migrate(plan.ownerUrl, migrations);
    log('info', 'start.migrated', { applied: applied.length });
    if (plan.seedDemo) {
      const present = (await owner.query('select 1 from organisation where id = $1', [DEMO.org])).rows.length > 0;
      if (!present) await seedDemo(plan.ownerUrl);
      log('info', present ? 'start.demo_present' : 'start.demo_seeded');
    }
  } finally {
    // Closing the connection releases the lock.
    await owner.end();
  }
}
