import net from 'node:net';
import { afterEach, beforeEach, expect, it } from 'vitest';
import pg from 'pg';
import { env } from '../scripts/env';
import { createDb, createPool, givingUpAfter, sql, withContext } from '../src/index';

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

it('connections lost while their transactions open are given back, and the next request is answered', async () => {
  const { hostname, port } = new URL(env.superuserUrl);
  let cut = false;
  // What stands between the server and the database, and can be cut: whatever is sent then ends the connection.
  const between = net.createServer((client) => {
    const server = net.connect(Number(port || 5432), hostname);
    client.on('error', () => server.destroy());
    server.on('error', () => client.destroy());
    client.on('data', (data) => (cut ? client.resetAndDestroy() : server.write(data)));
    client.on('close', () => server.destroy());
    server.on('data', (data) => client.write(data));
    server.on('close', () => client.destroy());
  });
  await new Promise<void>((resolve) => between.listen(0, '127.0.0.1', resolve));
  const url = new URL(env.superuserUrl);
  url.host = `127.0.0.1:${(between.address() as net.AddressInfo).port}`;
  const few = createPool(url.href, 3);
  few.on('error', () => undefined);
  try {
    const db = createDb(few);
    const ways = [
      () => withContext(db, ctx, async (tx) => pidOf((await tx.execute(sql`select pg_backend_pid() as pid, pg_sleep(0.05)`)).rows)),
      () => db.transaction(async (tx) => pidOf((await tx.execute(sql`select pg_backend_pid() as pid, pg_sleep(0.05)`)).rows)),
    ];
    for (const ask of ways) {
      const before = await Promise.all([ask(), ask(), ask()]);
      expect(new Set(before).size).toBe(3);
      cut = true;
      for (const { status } of await Promise.allSettled([ask(), ask(), ask()])) expect(status).toBe('rejected');
      cut = false;
      const after = await Promise.all([ask(), ask(), ask()]);
      expect(after.filter((pid) => before.includes(pid))).toEqual([]);
    }
  } finally {
    await few.end();
    between.close();
  }
}, 15_000);

it('a transaction that its own work refuses keeps the connection for the next', async () => {
  const db = createDb(pool);
  const pid = () => withContext(db, ctx, async (tx) => pidOf((await tx.execute(sql`select pg_backend_pid() as pid`)).rows));
  const before = await pid();
  const no = new Error('Not now');
  await expect(withContext(db, ctx, () => Promise.reject(no))).rejects.toBe(no);
  await expect(withContext(db, ctx, (tx) => tx.execute(sql`select 1 / 0`))).rejects.toMatchObject({ cause: { code: '22012' } });
  expect(await pid()).toBe(before);
  expect(pool.totalCount).toBe(1);
});

it('a question that takes too long is given up, and only where its asker said after how long', async () => {
  const db = createDb(pool);
  const slow = () => withContext(db, ctx, (tx) => tx.execute(sql`select pg_sleep(0.6)`));
  await expect(givingUpAfter(150, slow)).rejects.toMatchObject({ cause: { code: '57014' } });
  // The limit went with that transaction, and the connection serves the next, which has none.
  await expect(slow()).resolves.toBeDefined();
  expect(pool.totalCount).toBe(1);
});
