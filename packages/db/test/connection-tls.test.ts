/**
 * An encrypted connection to the database, for real: a small server in front of the test database speaks
 * TLS with certificates made for this run, as a managed database does with an authority of its own.
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import tls from 'node:tls';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { env } from '../scripts/env';
import { connection, createPool } from '../src/index';

let dir: string;
const file = (name: string) => path.join(dir, name);
const openssl = (...args: string[]) => execFileSync('openssl', args, { cwd: dir, stdio: 'pipe' });

function authority(name: string): void {
  openssl('req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', `/CN=${name}`, '-keyout', `${name}.key`, '-out', `${name}.pem`);
}
function certificate(name: string, by: string, names: string): void {
  openssl('req', '-newkey', 'rsa:2048', '-nodes', '-subj', `/CN=${name}`, '-keyout', `${name}.key`, '-out', `${name}.csr`);
  writeFileSync(file(`${name}.ext`), `subjectAltName=${names}\n`);
  openssl('x509', '-req', '-in', `${name}.csr`, '-CA', `${by}.pem`, '-CAkey', `${by}.key`, '-CAcreateserial', '-days', '2', '-extfile', `${name}.ext`, '-out', `${name}.pem`);
}

/** PostgreSQL behind TLS: answers the driver's question whether it encrypts, then passes everything on to the test database. */
class Encrypted {
  encrypted = 0;
  /** How many times something came from a client, whatever it held. */
  came = 0;
  private readonly server: net.Server;

  constructor(cert: string, says: 'S' | 'N' = 'S') {
    const { hostname, port } = new URL(env.superuserUrl);
    this.server = net.createServer((socket) => {
      socket.on('error', () => undefined);
      socket.once('data', () => {
        socket.write(says);
        if (says === 'N') return;
        const secure = new tls.TLSSocket(socket, { isServer: true, key: readFileSync(file(`${cert}.key`)), cert: readFileSync(file(`${cert}.pem`)) });
        secure.on('error', () => socket.destroy());
        secure.once('secure', () => {
          this.encrypted += 1;
          const database = net.connect(Number(port || 5432), hostname);
          database.on('error', () => secure.destroy());
          secure.on('data', () => (this.came += 1));
          secure.pipe(database).pipe(secure);
        });
      });
    });
  }

  async start(): Promise<this> {
    await new Promise<void>((resolve) => this.server.listen(0, '127.0.0.1', resolve));
    return this;
  }
  /** The superuser's connection string, through this server. */
  url(host = 'localhost'): string {
    const url = new URL(env.superuserUrl);
    url.host = `${host}:${(this.server.address() as net.AddressInfo).port}`;
    return url.href;
  }
  stop() {
    this.server.close();
  }
}

let managed: Encrypted;
let another: Encrypted;
let plain: Encrypted;

beforeAll(async () => {
  dir = mkdtempSync(path.join(os.tmpdir(), 'tls-'));
  authority('authority');
  authority('stranger');
  certificate('database', 'authority', 'DNS:localhost');
  certificate('elsewhere', 'authority', 'DNS:another.example');
  managed = await new Encrypted('database').start();
  another = await new Encrypted('elsewhere').start();
  plain = await new Encrypted('database', 'N').start();
});
afterAll(() => {
  for (const server of [managed, another, plain]) server?.stop();
  rmSync(dir, { recursive: true, force: true });
});

const ca = (name: string) => readFileSync(file(`${name}.pem`), 'utf8');
async function answer(config: pg.ClientConfig): Promise<string> {
  const client = new pg.Client(config);
  client.on('error', () => undefined);
  try {
    await client.connect();
    return String((await client.query('select 1 as one')).rows[0].one);
  } catch (error) {
    return (error as { code?: string }).code ?? (error as Error).message;
  } finally {
    await client.end().catch(() => undefined);
  }
}

describe('an encrypted connection to the database', () => {
  it('works with the database’s own certificate authority, for one connection and for a pool', async () => {
    expect(await answer(connection(managed.url(), ca('authority')))).toBe('1');
    expect(managed.encrypted).toBe(1);
    const pool = createPool(connection(managed.url('localhost'), ca('authority')), 2);
    try {
      expect((await pool.query('select 2 as two')).rows[0].two).toBe(2);
    } finally {
      await pool.end();
    }
    expect(managed.encrypted).toBe(2);
    expect(await answer(connection(`${managed.url()}?sslmode=verify-full&sslrootcert=${file('authority.pem')}`))).toBe('1');
  });

  it('carries questions asked together in one trip, as a connection without encryption does', async () => {
    const pool = createPool(connection(managed.url(), ca('authority')), 1);
    try {
      const client = await pool.connect();
      try {
        const question = (n: number) => client.query('select $1::int as n, $2::text as words', [n, 'x'.repeat(200)]);
        const numbers = Array.from({ length: 30 }, (_, n) => n);
        const trips = async (ask: () => Promise<pg.QueryResult[]>) => {
          const before = managed.came;
          expect((await ask()).map((r) => r.rows[0].n)).toEqual(numbers);
          return managed.came - before;
        };
        expect(await trips(() => Promise.all(numbers.map(question)))).toBe(1);
        expect(
          await trips(async () => {
            const answers = [];
            for (const n of numbers) answers.push(await question(n));
            return answers;
          }),
        ).toBe(30);
      } finally {
        client.release();
      }
    } finally {
      await pool.end();
    }
  });

  it('is refused when nobody vouches for the certificate, or someone else does', async () => {
    for (const mode of ['require', 'prefer', 'verify-ca', 'verify-full']) {
      expect(await answer(connection(`${managed.url()}?sslmode=${mode}`)), mode).toMatch(/SELF_SIGNED_CERT_IN_CHAIN|UNABLE_TO_VERIFY_LEAF_SIGNATURE/);
    }
    expect(await answer(connection(managed.url(), ca('stranger')))).toMatch(/SELF_SIGNED_CERT_IN_CHAIN|UNABLE_TO_VERIFY_LEAF_SIGNATURE/);
  });

  it('is refused when the certificate is another server’s', async () => {
    expect(await answer(connection(another.url(), ca('authority')))).toBe('ERR_TLS_CERT_ALTNAME_INVALID');
  });

  it('never goes on without encryption when the database offers none', async () => {
    expect(await answer(connection(plain.url(), ca('authority')))).toBe('The server does not support SSL connections');
  });

  it('is checked whatever PGSSLMODE says', async () => {
    const before = process.env.PGSSLMODE;
    process.env.PGSSLMODE = 'no-verify';
    try {
      expect(await answer(connection(`${managed.url()}?sslmode=require`))).toMatch(/SELF_SIGNED_CERT_IN_CHAIN|UNABLE_TO_VERIFY_LEAF_SIGNATURE/);
      expect(connection(managed.url()).ssl).toBe(false);
    } finally {
      if (before === undefined) delete process.env.PGSSLMODE;
      else process.env.PGSSLMODE = before;
    }
  });
});
