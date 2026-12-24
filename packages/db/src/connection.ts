/**
 * How Almodeer connects to PostgreSQL: the connection string, and the certificate authority a managed
 * database signs its own certificate with, when it is not one every computer knows.
 *
 * An encrypted connection always checks the server's certificate and its name. There is no setting that
 * turns this off, and a connection string that asks for it is refused: without the check, whoever stands
 * between the server and the database can read everything.
 */
import { readFileSync } from 'node:fs';
import type pg from 'pg';

/** Something wrong with a connection's settings, in words for the person who set them. It never holds the connection string, which holds a password. */
export class ConnectionError extends Error {}

/** The parts of a connection string that say how it is encrypted, all read here and taken out, because the driver lets them overrule anything passed beside them. */
const TLS_PARTS = ['sslmode', 'ssl', 'sslrootcert', 'sslcert', 'sslkey', 'uselibpqcompat'] as const;

/** Modes that ask for an encrypted connection. Every one of them checks the certificate here, also those PostgreSQL's own tools treat as weaker. */
const ENCRYPTED = new Set(['allow', 'prefer', 'require', 'verify-ca', 'verify-full', 'true', '1']);
const PLAIN = new Set(['disable', 'false', '0']);

function certificate(file: string, setting: string): string {
  try {
    return readFileSync(file, 'utf8');
  } catch (error) {
    throw new ConnectionError(`The file that ${setting} names can't be read (${(error as { code?: string }).code ?? 'unknown'}).`);
  }
}

/** A connection string as a URL. One that names a socket's folder (`user:password@/database?host=/cloudsql/…`) has no host of its own, which a URL needs. */
export function databaseUrl(connectionString: string, setting: string): URL {
  try {
    const url = new URL(/[?&]host=/.test(connectionString) ? connectionString.replace(/@\//, '@localhost/') : connectionString);
    if (/^postgres(ql)?:$/.test(url.protocol)) return url;
  } catch {
    // Said below, without the string: it holds a password.
  }
  throw new ConnectionError(`${setting} is not a connection string of the form postgresql://user:password@host/database.`);
}

/**
 * The driver's settings for a connection string. `ca` holds the certificates of the authority the
 * database's own certificate must be signed by; with it the connection is always encrypted. `setting` is
 * the name of the setting the string comes from, for the messages.
 */
export function connection(connectionString: string, ca?: string, setting = 'DATABASE_URL'): pg.ClientConfig {
  const url = databaseUrl(connectionString, setting);
  const part = Object.fromEntries(TLS_PARTS.map((name) => [name, url.searchParams.get(name) ?? undefined])) as Partial<Record<(typeof TLS_PARTS)[number], string>>;
  for (const name of TLS_PARTS) url.searchParams.delete(name);
  const mode = part.sslmode ?? part.ssl;
  if (mode === 'no-verify') {
    throw new ConnectionError(
      `${setting} says sslmode=no-verify, which would accept any server as the database. Use sslmode=verify-full, and give the certificate authority of the database in DATABASE_CA_CERT or DATABASE_CA_FILE when it has its own.`,
    );
  }
  if (mode !== undefined && !ENCRYPTED.has(mode) && !PLAIN.has(mode)) throw new ConnectionError(`${setting} says sslmode=${mode}, which is not a mode of PostgreSQL. Use sslmode=verify-full.`);
  const authority = ca ?? (part.sslrootcert && part.sslrootcert !== 'system' ? certificate(part.sslrootcert, `sslrootcert in ${setting}`) : undefined);
  if (authority !== undefined && !authority.includes('-----BEGIN CERTIFICATE-----')) {
    throw new ConnectionError('The certificate authority for the database must be certificates in PEM form, which start with -----BEGIN CERTIFICATE-----.');
  }
  if (mode !== undefined && PLAIN.has(mode)) {
    if (authority !== undefined) throw new ConnectionError(`${setting} turns encryption off (sslmode=${mode}), but a certificate authority is given for the database. Remove one of the two.`);
    return { connectionString: url.href, ssl: false };
  }
  // Said outright: left open, the driver would read PGSSLMODE, which can turn the check of the certificate off.
  if (mode === undefined && authority === undefined && !part.sslcert) return { connectionString: url.href, ssl: false };
  return {
    connectionString: url.href,
    ssl: {
      rejectUnauthorized: true,
      ...(authority === undefined ? {} : { ca: authority }),
      ...(part.sslcert ? { cert: certificate(part.sslcert, `sslcert in ${setting}`) } : {}),
      ...(part.sslkey ? { key: certificate(part.sslkey, `sslkey in ${setting}`) } : {}),
    },
  };
}

/** A connection string, or the driver's settings made from one by `connection`. */
export type Connection = string | pg.ClientConfig;

export const clientConfig = (to: Connection): pg.ClientConfig => (typeof to === 'string' ? connection(to) : to);
