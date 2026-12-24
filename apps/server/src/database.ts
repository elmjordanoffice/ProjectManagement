/**
 * The database as a server meets it at start: how it is connected to, what is wrong when it can't be, and
 * whether it is ready for this version and keeps each organisation's data apart from the others.
 */
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { connection, databaseUrl, MIGRATIONS, migrationFiles } from '@almodeer/db';
import { SettingError } from './env';
import { log } from './logger';

type Source = Record<string, string | undefined>;

/** The migrations of this version: beside the bundle where there is one (scripts/build.ts), and in the database package otherwise. */
const bundled = fileURLToPath(new URL('./migrations', import.meta.url));
export const migrationsFolder = existsSync(bundled) ? bundled : MIGRATIONS;

/** The certificates DATABASE_CA_CERT holds, or the file DATABASE_CA_FILE names. A host's settings page may keep a new line as the two characters \n. */
export function authorityFrom(source: Source): string | undefined {
  const given = source.DATABASE_CA_CERT?.trim();
  if (given) return given.replaceAll('\\n', '\n');
  const file = source.DATABASE_CA_FILE?.trim();
  if (!file) return undefined;
  try {
    return readFileSync(file, 'utf8');
  } catch (error) {
    throw new SettingError(`The file DATABASE_CA_FILE names can't be read (${(error as { code?: string }).code ?? 'unknown'}): ${file}`);
  }
}

/** The driver's settings for the address one setting holds. */
export const connectionFor = (setting: string, url: string, source: Source = process.env): pg.ClientConfig => connection(url, authorityFrom(source), setting);

const code = (error: unknown): string => String((error as { code?: unknown } | null)?.code ?? '');

/** What a database that is still starting, or a name that is not known yet, answers with. */
const NOT_YET = new Set(['ECONNREFUSED', 'ECONNRESET', 'ENOTFOUND', 'EAI_AGAIN', 'ETIMEDOUT', 'EHOSTUNREACH', 'ENETUNREACH', 'ENOENT', '57P03', '57P01']);
const NO_ANSWER = 'timeout expired';
const notYet = (error: unknown) => NOT_YET.has(code(error)) || (error as Error).message === NO_ANSWER;

const STRANGER = new Set(['SELF_SIGNED_CERT_IN_CHAIN', 'DEPTH_ZERO_SELF_SIGNED_CERT', 'UNABLE_TO_VERIFY_LEAF_SIGNATURE', 'UNABLE_TO_GET_ISSUER_CERT', 'UNABLE_TO_GET_ISSUER_CERT_LOCALLY']);

/** What is wrong with a connection, for the person who set it, or null for something no setting mends. It names the host and the user, never the password. */
export function connectionProblem(error: unknown, setting: string, url: string): string | null {
  const at = databaseUrl(url, setting);
  const host = at.searchParams.get('host') ?? at.hostname;
  const user = decodeURIComponent(at.username);
  const why = code(error);
  const text = (error as Error).message;
  if (notYet(error)) {
    return `The database at ${host} (${setting}) can't be reached (${why || 'no answer'}). Check the address, that the database is running, and that its firewall lets this server in.`;
  }
  if (why === '28P01') return `The database at ${host} does not accept the password of the user ${user} (${setting}).`;
  if (why === '3D000') return `The database at ${host} has no database of the name in ${setting}. Create it, or correct the name after the last slash.`;
  if (why === '28000' && /no encryption|SSL off/i.test(text)) return `The database at ${host} accepts encrypted connections only. Add ?sslmode=verify-full to ${setting}.`;
  if (why === '28000') return `The database at ${host} does not let the user ${user} in from here (${setting}).`;
  if (STRANGER.has(why)) {
    return `The database at ${host} shows a certificate that nobody this server knows vouches for. Give the certificate authority of the database, which your host offers for download, in DATABASE_CA_CERT or DATABASE_CA_FILE.`;
  }
  if (why === 'ERR_TLS_CERT_ALTNAME_INVALID') return `The database at ${host} shows a certificate for another name. Use the name the certificate is for in ${setting}, which is the one your host gives.`;
  if (why === 'CERT_HAS_EXPIRED') return `The certificate of the database at ${host} has run out. Renew it, or give the current certificate authority in DATABASE_CA_CERT or DATABASE_CA_FILE.`;
  if (/does not support SSL/.test(text)) return `The database at ${host} offers no encrypted connection, but ${setting} or a certificate authority asks for one.`;
  return null;
}

const WAIT_MS = 60_000;

/**
 * Connects, waiting up to a minute for a database that is still starting, as one started beside the server
 * is. Anything else that is wrong is said at once.
 */
export async function reach(setting: string, url: string, source: Source = process.env, waitMs = WAIT_MS): Promise<pg.Client> {
  const config = connectionFor(setting, url, source);
  const until = Date.now() + waitMs;
  for (let told = false; ; ) {
    const client = new pg.Client({ ...config, application_name: 'almodeer-start', connectionTimeoutMillis: 10_000 });
    client.on('error', () => undefined);
    try {
      await client.connect();
      return client;
    } catch (error) {
      await client.end().catch(() => undefined);
      if (!notYet(error) || Date.now() >= until) {
        const problem = connectionProblem(error, setting, url);
        throw problem ? new SettingError(problem) : error;
      }
      if (!told) log('info', 'start.waiting_for_database', { code: code(error) });
      told = true;
      await new Promise((resolve) => setTimeout(resolve, Math.min(1000, waitMs)));
    }
  }
}

export interface Queryable {
  query(text: string, values?: unknown[]): Promise<{ rows: Record<string, unknown>[] }>;
}

/** The migrations of this version the database lacks. Later ones it already has, from a newer version, are no matter. */
export async function missingMigrations(db: Queryable, folder: string = migrationsFolder): Promise<string[]> {
  const files = await migrationFiles(folder);
  try {
    const applied = new Set((await db.query('select * from app.migrations_applied() as name')).rows.map((r) => String(r.name)));
    return files.filter((f) => !applied.has(f));
  } catch (error) {
    // No such function or schema: a database never prepared, or last prepared before the function came.
    if (['42883', '3F000', '42P01'].includes(code(error))) return files;
    throw error;
  }
}

/**
 * Refuses a database user that would see past the walls between organisations. Row-level security holds for
 * a plain user alone: PostgreSQL lets a superuser, a user with BYPASSRLS and the owner of the tables read
 * everything, and the server would run just as well while it did. So the address in DATABASE_URL must sign
 * in as almodeer_app, and that in AUTH_DATABASE_URL as almodeer_auth, the two the migrations grant to.
 */
export async function checkUser(db: Queryable, setting: string, expected: string): Promise<void> {
  const found = (
    await db.query(
      `select current_user as name, r.rolsuper or r.rolbypassrls as unbound,
              exists (select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
                      where n.nspname in ('public', 'auth') and c.relkind in ('r', 'p') and pg_has_role(current_user, c.relowner, 'member')) as owns
       from pg_roles r where r.rolname = current_user`,
    )
  ).rows[0]!;
  if (found.name !== expected) {
    throw new SettingError(`${setting} signs in to the database as ${String(found.name)}, but must sign in as ${expected}: only that user is held to one organisation's data at a time. Run the prepare command, which makes it, or create it as docs/deploy.md says.`);
  }
  if (found.unbound === true || found.owns === true) {
    throw new SettingError(`The database user ${expected} may read every organisation's data, because it is ${found.owns === true ? 'the owner of the tables or a member of the owner' : 'a superuser or has BYPASSRLS'}. Make it a plain user with LOGIN alone.`);
  }
}
