import { writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { connection, ConnectionError } from './connection';

const PEM = '-----BEGIN CERTIFICATE-----\nMIIB\n-----END CERTIFICATE-----\n';
const url = (rest = '') => `postgresql://almodeer_app:s%40cret@db.example.com:5433/almodeer${rest}`;
const dir = mkdtempSync(path.join(os.tmpdir(), 'connection-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const refusal = (make: () => unknown): string => {
  try {
    make();
  } catch (error) {
    expect(error).toBeInstanceOf(ConnectionError);
    expect((error as Error).message).not.toContain('cret');
    return (error as Error).message;
  }
  return 'accepted';
};

describe('how the database is connected to', () => {
  it('is plain only when nothing asks for encryption, and says so to the driver', () => {
    for (const rest of ['', '?sslmode=disable', '?ssl=false', '?ssl=0']) expect(connection(url(rest))).toEqual({ connectionString: url(), ssl: false });
  });

  it('checks the certificate in every mode that encrypts, also those PostgreSQL’s own tools let pass', () => {
    for (const rest of ['?sslmode=allow', '?sslmode=prefer', '?sslmode=require', '?sslmode=verify-ca', '?sslmode=verify-full', '?ssl=true', '?ssl=1', '?sslmode=require&uselibpqcompat=true']) {
      expect(connection(url(rest))).toEqual({ connectionString: url(), ssl: { rejectUnauthorized: true } });
    }
  });

  it('refuses to accept any server at all as the database', () => {
    for (const rest of ['?sslmode=no-verify', '?ssl=no-verify']) expect(refusal(() => connection(url(rest), undefined, 'AUTH_DATABASE_URL'))).toMatch(/^AUTH_DATABASE_URL says sslmode=no-verify/);
    expect(refusal(() => connection(url('?sslmode=sometimes')))).toMatch(/not a mode of PostgreSQL/);
  });

  it('encrypts whenever a certificate authority is given, and keeps the other options', () => {
    expect(connection(url('?application_name=x&sslmode=require'), PEM)).toEqual({ connectionString: url('?application_name=x'), ssl: { rejectUnauthorized: true, ca: PEM } });
    expect(connection(url(), PEM).ssl).toEqual({ rejectUnauthorized: true, ca: PEM });
    expect(refusal(() => connection(url('?sslmode=disable'), PEM))).toMatch(/turns encryption off/);
    expect(refusal(() => connection(url(), 'not a certificate'))).toMatch(/PEM form/);
  });

  it('reads the files a connection string names, and says which can’t be read', () => {
    const file = path.join(dir, 'ca.pem');
    writeFileSync(file, PEM);
    expect(connection(url(`?sslmode=verify-full&sslrootcert=${file}`))).toEqual({ connectionString: url(), ssl: { rejectUnauthorized: true, ca: PEM } });
    expect(connection(url('?sslmode=verify-full&sslrootcert=system'))).toEqual({ connectionString: url(), ssl: { rejectUnauthorized: true } });
    expect(refusal(() => connection(url('?sslrootcert=/nowhere/ca.pem')))).toBe("The file that sslrootcert in DATABASE_URL names can't be read (ENOENT).");
  });

  it('accepts a socket’s folder, as some hosts give, and nothing that is no connection string', () => {
    const socket = connection('postgresql://almodeer_app:secret@/almodeer?host=/cloudsql/one:two:three');
    expect(socket.ssl).toBe(false);
    expect(new URL(socket.connectionString!).searchParams.get('host')).toBe('/cloudsql/one:two:three');
    for (const wrong of ['', 'almodeer', 'mysql://a:secret@b/c', 'postgresql://a:sec ret@/b']) expect(refusal(() => connection(wrong))).toMatch(/not a connection string of the form/);
  });
});
