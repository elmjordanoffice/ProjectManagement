/**
 * The start step (start.ts): what a copy needs before its server starts, worked out from the settings.
 *
 * The database has one user that owns it and makes the tables, and two plain ones the server signs in as,
 * so that the database itself keeps each organisation's data apart. A host that gives one user alone, the
 * owner, as most managed databases do, has the other two made here, and their addresses built from the
 * owner's. Where someone else made them, both addresses are given instead. The migrations are applied as
 * the owner, by the start of a single server or by the prepare command, run once before several.
 */
import { createHash, createHmac, pbkdf2Sync, randomBytes } from 'node:crypto';
import pg from 'pg';
import { databaseUrl, DEMO, migrate, MigrationError, seedDemo } from '@almodeer/db';
import { connectionFor, reach, type Queryable } from './database';
import { log } from './logger';
import { PlainError } from './plain';

export type { Queryable } from './database';

/** A problem the person deploying can fix. */
export class DeployError extends PlainError {}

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

/** What start.ts can be asked to do. `start` prepares the database when it has the owner's address, then serves. */
export const COMMANDS = ['start', 'prepare', 'serve', 'worker', 'copy-files', 'seal-again', 'unused-files'] as const;
export type Command = (typeof COMMANDS)[number];

export interface StartPlan {
  /** The owner's address, when the database is to be prepared now. */
  ownerUrl: string | null;
  /** The roles to make. None when someone else made them. */
  roles: LoginRole[];
  seedDemo: boolean;
  /** Settings added to the server's environment before it starts. */
  serverEnv: Record<string, string>;
}

type Source = Record<string, string | undefined>;

/** Letters, digits and punctuation, as a generated secret has: SCRAM treats any other character differently (scramVerifier). */
const PASSWORD = /^[\x21-\x7e]{24,}$/;

/** The two roles' addresses or passwords, from the settings. */
function rolesFrom(env: Source, ownerUrl: string | undefined, command: Command): Pick<StartPlan, 'roles' | 'serverEnv'> {
  const given = ROLES.filter((role) => env[role.urlKey]?.trim());
  const passwords = ROLES.filter((role) => env[role.passwordKey]?.trim());
  if (passwords.length === 0 && (given.length > 0 || (command === 'prepare' && ownerUrl))) {
    if (given.length === 1) {
      const other = ROLES.find((role) => role !== given[0])!;
      throw new DeployError(`${given[0]!.urlKey} is set, but ${other.urlKey} is not. Set both, or neither: with DATABASE_OWNER_URL, ALMODEER_APP_DB_PASSWORD and ALMODEER_AUTH_DB_PASSWORD the start step makes both users and works out both addresses.`);
    }
    return { roles: [], serverEnv: {} };
  }
  if (!ownerUrl) {
    throw new DeployError(
      'DATABASE_OWNER_URL is not set. It is the connection string of the database user that owns the database. Where the users almodeer_app and almodeer_auth were made by someone else, set DATABASE_URL and AUTH_DATABASE_URL to their two addresses instead.',
    );
  }
  const roles: LoginRole[] = [];
  const serverEnv: Record<string, string> = {};
  for (const role of ROLES) {
    if (env[role.urlKey]) {
      throw new DeployError(`${role.urlKey} is set, but the start step builds it from DATABASE_OWNER_URL and ${role.passwordKey}. Remove ${role.urlKey}, or remove both passwords and set both addresses.`);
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
  return { roles, serverEnv };
}

/**
 * What the start step will do, from the environment. The public address comes from BETTER_AUTH_URL,
 * and otherwise from RENDER_EXTERNAL_URL, which Render sets for a web service. The file key comes from
 * FILE_ENCRYPTION_KEY when it is set, and otherwise is derived from FILE_ENCRYPTION_SECRET, so a
 * generated secret of any shape will do.
 */
export function startPlan(env: Source, command: Command = 'start'): StartPlan {
  const ownerUrl = env.DATABASE_OWNER_URL?.trim() || undefined;
  if (command === 'prepare' && !ownerUrl) {
    throw new DeployError('DATABASE_OWNER_URL is not set. The prepare command needs the connection string of the database user that owns the database.');
  }
  const { roles, serverEnv } = rolesFrom(env, ownerUrl, command);
  const seed = env.ALMODEER_DEMO_SEED === '1';
  if (seed && env.NODE_ENV !== 'development' && env.NODE_ENV !== 'test') {
    throw new DeployError('ALMODEER_DEMO_SEED is set in production. Remove it: the demo organisation belongs only in a demo copy, which sets NODE_ENV=test.');
  }
  const prepares = command === 'prepare' || command === 'start';
  const plan: StartPlan = { ownerUrl: prepares ? (ownerUrl ?? null) : null, roles, seedDemo: seed, serverEnv };
  if (command === 'prepare') return plan;

  const external = env.RENDER_EXTERNAL_URL?.trim();
  if (!env.BETTER_AUTH_URL) {
    if (!external) {
      throw new DeployError('BETTER_AUTH_URL is not set. Set it to the address people open, such as https://almodeer.example.com. (On Render alone it may be left out: the address Render gives the service is used.)');
    }
    serverEnv.BETTER_AUTH_URL = external;
    if (!env.APP_ORIGIN) serverEnv.APP_ORIGIN = external;
  }

  const secret = env.FILE_ENCRYPTION_SECRET ?? '';
  const derived = secret.length < 32 ? null : createHash('sha256').update(secret).digest('base64');
  if (!env.FILE_ENCRYPTION_KEY) {
    if (!derived) {
      throw new DeployError('Set FILE_ENCRYPTION_KEY (32 random bytes in base64), or FILE_ENCRYPTION_SECRET (at least 32 random characters) for the start step to derive the key from.');
    }
    serverEnv.FILE_ENCRYPTION_KEY = derived;
  } else if (derived && !env.FILE_ENCRYPTION_OTHER_KEY && derived !== env.FILE_ENCRYPTION_KEY) {
    // A copy that began with the secret is being given a key of its own.
    serverEnv.FILE_ENCRYPTION_OTHER_KEY = derived;
  }
  return plan;
}

/** The owner's connection string with another role's name and password: the same host, port, database and options. */
export function connectionAs(ownerUrl: string, role: string, password: string): string {
  let url: URL;
  try {
    url = databaseUrl(ownerUrl, 'DATABASE_OWNER_URL');
  } catch (error) {
    throw new DeployError((error as Error).message);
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

const INSUFFICIENT_PRIVILEGE = '42501';

function isRefusal(error: unknown): boolean {
  return (error as { code?: unknown } | null)?.code === INSUFFICIENT_PRIVILEGE;
}

/** Which change to the database was refused, by what, and how things stand. The database's own words are left out: they can quote what people wrote. */
function notMade({ file, cause }: MigrationError): string {
  const { code, table, constraint } = cause as { code?: string; table?: string; constraint?: string };
  const met = [`PostgreSQL's code ${code ?? 'is not known'}`, table && `table ${table}`, constraint && `rule ${constraint}`].filter(Boolean).join(', ');
  return `The database could not be made ready for this version: its change ${file} was refused (${met}). Nothing of that change was kept, and the changes before it stand. Run the version that ran before until this is mended.`;
}

function userOf(connectionString: string): string {
  return decodeURIComponent(databaseUrl(connectionString, 'DATABASE_OWNER_URL').username);
}

function refuseUnlessPlain(name: string, found: Record<string, unknown>): void {
  if (found.rolsuper !== true && found.rolbypassrls !== true && found.rolcanlogin === true) return;
  throw new DeployError(
    `The database role ${name} exists, but it is not a plain login role: it must have LOGIN, and neither SUPERUSER nor BYPASSRLS, because either would let it read every organisation's data. Change the role, then start again.`,
  );
}

/** A role someone else made: it must be there, and be plain, before the migrations grant to it. Whether its address signs in is asked when the server starts. */
export async function checkLoginRole(db: Queryable, name: string): Promise<void> {
  const found = (await db.query('select rolsuper, rolbypassrls, rolcanlogin from pg_roles where rolname = $1', [name])).rows[0];
  if (!found) {
    throw new DeployError(
      `The database has no role ${name}. Set ALMODEER_APP_DB_PASSWORD and ALMODEER_AUTH_DB_PASSWORD for the start step to make both roles, or have them created first, as docs/deploy.md shows.`,
    );
  }
  refuseUnlessPlain(name, found);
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
          `Have them created once by a user that may create roles, as docs/deploy.md shows: each with LOGIN and NOBYPASSRLS, almodeer_app with the password in this service's ALMODEER_APP_DB_PASSWORD setting and almodeer_auth with the one in ALMODEER_AUTH_DB_PASSWORD. Then start again.`,
      );
    }
    log('info', 'start.role_created', { role: role.name });
    return;
  }
  refuseUnlessPlain(role.name, found);
  try {
    await db.query(`alter role ${name} password ${password}`);
  } catch (error) {
    if (!isRefusal(error)) throw error;
    if (!(await signsIn(role))) {
      throw new DeployError(
        `The database role ${role.name} exists, but the database user ${owner} may not set its password, and it does not sign in with the password this service holds. Have its password set to the value of this service's ${role.setting} setting, then start again.`,
      );
    }
  }
}

async function signsInAs(ownerUrl: string, role: LoginRole): Promise<boolean> {
  const client = new pg.Client(connectionFor('DATABASE_OWNER_URL', connectionAs(ownerUrl, role.name, role.password)));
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
 * Makes the roles, or checks those someone else made, applies the migrations from `migrations` and, when
 * the plan says so, seeds the demo organisation if it is not there yet, so a restart neither seeds it again
 * nor undoes what people did in it. Two starts at once (a deploy while the last one is still starting) take
 * turns.
 */
export async function prepareDatabase(plan: StartPlan & { ownerUrl: string }, migrations: string): Promise<void> {
  const owner = await reach('DATABASE_OWNER_URL', plan.ownerUrl);
  const again = connectionFor('DATABASE_OWNER_URL', plan.ownerUrl);
  try {
    await owner.query("select pg_advisory_lock(hashtext('almodeer start step'))");
    for (const role of plan.roles) await ensureLoginRole(owner, userOf(plan.ownerUrl), role, (r) => signsInAs(plan.ownerUrl, r));
    if (plan.roles.length === 0) for (const { name } of ROLES) await checkLoginRole(owner, name);
    const applied = await migrate(again, migrations, ({ file, facts }) => log('warn', 'start.migration_found', { migration: file, ...facts })).catch((error: unknown) => {
      if (error instanceof MigrationError) throw new DeployError(notMade(error));
      if (!isRefusal(error)) throw error;
      throw new DeployError(`The database user ${userOf(plan.ownerUrl)} may not make tables in this database. DATABASE_OWNER_URL must be the address of the user that owns the database.`);
    });
    log('info', 'start.migrated', { applied: applied.length });
    if (plan.seedDemo) {
      const present = (await owner.query('select 1 from organisation where id = $1', [DEMO.org])).rows.length > 0;
      if (!present) await seedDemo(again);
      log('info', present ? 'start.demo_present' : 'start.demo_seeded');
    }
  } finally {
    // Closing the connection releases the lock.
    await owner.end();
  }
}
