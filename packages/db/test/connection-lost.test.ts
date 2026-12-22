import { afterEach, beforeEach, expect, it } from 'vitest';
import pg from 'pg';
import { env } from '../scripts/env';
import { createDb, createPool, sql, withContext } from '../src/index';

/**
 * The database can restart or fail over while a request is between two queries of its transaction.
 * That request fails. The process, and everyone else's requests, must go on.
 */

const ctx = { userId: '01a2309f-0000-7000-8000-000000000006', orgId: null };
const pidOf = (rows: Record<string, unknown>[]) => Number(rows[0]!.pid);

let pool: pg.Pool;
let database: pg.Client;

beforeEach(async () => {
  pool = createPool(env.superuserUrl, 1);
  // As the server does for its own pools, in apps/server/src/index.ts.
  pool.on('error', () => undefined);
  database = new pg.Client({ connectionString: env.superuserUrl });
  await database.connect();
});
afterEach(async () => {
  await database.end();
  await pool.end();
});

it('a connection lost between two queries of a transaction fails that transaction alone', async () => {
  const db = createDb(pool);
  let lost = 0;
  const ended = new Promise<void>((resolve) => pool.once('connect', (client) => client.once('end', () => resolve())));

  const request = withContext(db, ctx, async (tx) => {
    lost = pidOf((await tx.execute(sql`select pg_backend_pid() as pid`)).rows);
    // Ends the connection while the transaction holds it and has no query running, and waits until
    // this side has seen it go: an error nobody listens for would stop the process here.
    await database.query('select pg_terminate_backend($1)', [lost]);
    await ended;
    await tx.execute(sql`select 1`);
  });

  await expect(request).rejects.toThrow();
  expect(lost).toBeGreaterThan(0);

  // The pool holds one connection, so this one can only be new.
  const next = await withContext(db, ctx, async (tx) => pidOf((await tx.execute(sql`select pg_backend_pid() as pid`)).rows));
  expect(next).toBeGreaterThan(0);
  expect(next).not.toBe(lost);
});
