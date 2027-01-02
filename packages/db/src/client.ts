import { AsyncLocalStorage } from 'node:async_hooks';
import type { Socket } from 'node:net';
import { sql, type SQL } from 'drizzle-orm';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { PgDialect, type PgTransactionConfig } from 'drizzle-orm/pg-core';
import pg from 'pg';
import * as schema from './schema';
import * as authSchema from './auth-schema';
import { clientConfig, type Connection } from './connection';

export type Db = NodePgDatabase<typeof schema>;
export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];

/**
 * Questions put to a connection together are sent together (`pipeline`), in one write to the socket at the end of
 * the turn they were asked in, and answered in the order they were asked. One question at a time goes as it
 * always did. A page made of many reads asks them so (`withReading`): the wait and the processor time of a
 * read are mostly its trip to the database, and thirty questions make one trip instead of thirty.
 */
function sendTogether(client: pg.PoolClient): void {
  const { stream } = (client as unknown as { connection: { stream: Socket } }).connection;
  const query = client.query.bind(client) as (...args: unknown[]) => unknown;
  let held = false;
  client.query = ((...args: unknown[]) => {
    if (!held) {
      held = true;
      stream.cork();
      process.nextTick(() => {
        held = false;
        stream.uncork();
      });
    }
    return query(...args);
  }) as pg.PoolClient['query'];
}

export function createPool(to: Connection, max = 10): pg.Pool {
  const pool = new pg.Pool({ ...clientConfig(to), max, application_name: 'almodeer', pipeline: true });
  pool.on('connect', sendTogether);
  // The pool listens for a connection's errors only while it is idle. One lost between two queries of a
  // transaction (a restart, a failover) would have no listener, and Node stops the process for that. The
  // transaction still fails: its next query is refused, and the pool drops the connection.
  pool.on('connect', (client) => client.on('error', () => undefined));
  return pool;
}

/**
 * Drizzle over a pool, with a transaction that always gives its connection back. Drizzle's own keeps it when
 * the connection is lost while the transaction opens: after ten of those the pool has none left, and every
 * request waits for ever. A connection goes back to be used again only when the transaction is known to have
 * ended on it. Where opening or ending it failed, the pool drops it and opens another.
 */
function over<S extends Record<string, unknown>>(pool: pg.Pool, tables: S) {
  const db = drizzle(pool, { schema: tables });
  const each = new WeakMap<pg.PoolClient, NodePgDatabase<S>>();
  db.transaction = async (fn, config) => {
    const client = await pool.connect();
    let own = each.get(client);
    if (!own) each.set(client, (own = drizzle(client, { schema: tables })));
    let refused: { by: unknown } | null = null;
    let broken = true;
    try {
      const answer = await own.transaction(async (tx) => {
        try {
          return await fn(tx);
        } catch (error) {
          refused = { by: error };
          throw error;
        }
      }, config);
      broken = false;
      return answer;
    } catch (error) {
      // What `fn` threw comes out as it is only once the transaction was rolled back.
      broken = (refused as { by: unknown } | null)?.by !== error;
      throw error;
    } finally {
      client.release(broken);
    }
  };
  return db;
}

export function createDb(pool: pg.Pool): Db {
  return over(pool, schema);
}

export interface RequestContext {
  userId: string;
  /** The organisation the request acts in. Null before an organisation is chosen. */
  orgId: string | null;
}

type Ask = (query: Parameters<Tx['execute']>[0]) => Promise<unknown>;

const longest = new AsyncLocalStorage<number>();

/** Runs `fn` so that the database gives up on any single question of it that takes more than `ms` milliseconds, however it is asked. */
export const givingUpAfter = <T>(ms: number, fn: () => T): T => longest.run(ms, fn);

/** The transaction with another way to ask, beside its own, which still has to end it. */
const askingWith = (tx: Tx, execute: Ask): Tx => Object.create(tx, { execute: { value: execute } }) as Tx;

/**
 * Runs `fn` in a transaction whose row-level security context is the given person and organisation.
 * Every query the app makes goes through here; there is no other way to reach tenant data. `config` opens
 * it as something other than the usual transaction.
 *
 * `fn` may ask for several things at once. The transaction ends once `fn` has: a question that comes after,
 * from a part of it left running when another failed, is refused and never reaches the connection, which is
 * someone else's by then.
 */
export async function withContext<T>(db: Db, ctx: RequestContext, fn: (tx: Tx) => Promise<T>, config?: PgTransactionConfig): Promise<T> {
  return db.transaction(async (tx) => {
    // Sent ahead of whatever `fn` asks first, in the same trip: a connection answers in the order it is asked,
    // and if this fails the database refuses everything after it.
    const ms = longest.getStore();
    const settled = Promise.resolve(
      tx.execute(sql`select set_config('app.user_id', ${ctx.userId}, true), set_config('app.org_id', ${ctx.orgId ?? ''}, true)${ms ? sql`, set_config('statement_timeout', ${String(ms)}, true)` : sql``}`),
    );
    settled.catch(() => undefined);
    let over = false;
    try {
      return await fn(askingWith(tx, async (query) => {
        if (over) throw new Error('This transaction is over.');
        return tx.execute(query);
      }));
    } finally {
      over = true;
      await settled;
    }
  }, config);
}

const dialect = new PgDialect();

/** What changes a setting of the transaction, and with it whom or which day the rows are read for. */
const SETS = /\bset_config\b|^\s*(?:set|reset)\b/i;

/**
 * One reading as the person in the organisation: a transaction that sees the records as they stood when it
 * opened and can change nothing, so a question asked twice in it has one answer. That question is asked of
 * the database once, and its answer, which whoever asks must leave as it is, ends with the reading. It is
 * opened as one person in one organisation, so nothing in it can be another's. A setting made inside it (the
 * person, the organisation, the day, a replay) can change every answer, so nothing answered before it is given
 * after it.
 */
export function withReading<T>(db: Db, ctx: RequestContext, fn: (tx: Tx) => Promise<T>): Promise<T> {
  return withContext(
    db,
    ctx,
    (tx) => {
      const answers = new Map<string, Promise<unknown>>();
      return fn(
        askingWith(tx, (query) => {
          const { sql: text, params } = typeof query === 'string' ? { sql: query, params: [] } : dialect.sqlToQuery(query.getSQL());
          if (SETS.test(text)) {
            answers.clear();
            return tx.execute(query);
          }
          const key = JSON.stringify([text, params], (_, v: unknown) => (typeof v === 'bigint' ? String(v) : v));
          const found = answers.get(key);
          if (found) return found;
          const asked: Promise<unknown> = tx.execute(query);
          answers.set(key, asked);
          // One that fails is forgotten, so the next to ask hears the refusal for itself.
          asked.catch(() => {
            if (answers.get(key) === asked) answers.delete(key);
          });
          return asked;
        }),
      );
    },
    { isolationLevel: 'repeatable read', accessMode: 'read only' },
  );
}

/** A Drizzle instance over Better Auth's tables, for the sign-in service's own connection pool. */
export function createAuthDb(pool: pg.Pool) {
  return over(pool, authSchema);
}

export { sql };
export type { SQL };
