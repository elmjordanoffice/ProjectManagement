import { sql } from 'drizzle-orm';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import * as schema from './schema';
import * as authSchema from './auth-schema';
import { clientConfig, type Connection } from './connection';

export type Db = NodePgDatabase<typeof schema>;
export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];

export function createPool(to: Connection, max = 10): pg.Pool {
  const pool = new pg.Pool({ ...clientConfig(to), max, application_name: 'almodeer' });
  // The pool listens for a connection's errors only while it is idle. One lost between two queries of a
  // transaction (a restart, a failover) would have no listener, and Node stops the process for that. The
  // transaction still fails: its next query is refused, and the pool drops the connection.
  pool.on('connect', (client) => client.on('error', () => undefined));
  return pool;
}

export function createDb(pool: pg.Pool): Db {
  return drizzle(pool, { schema });
}

export interface RequestContext {
  userId: string;
  /** The organisation the request acts in. Null before an organisation is chosen. */
  orgId: string | null;
}

/**
 * Runs `fn` in a transaction whose row-level security context is the given person and organisation.
 * Every query the app makes goes through here; there is no other way to reach tenant data.
 */
export async function withContext<T>(db: Db, ctx: RequestContext, fn: (tx: Tx) => Promise<T>): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('app.user_id', ${ctx.userId}, true), set_config('app.org_id', ${ctx.orgId ?? ''}, true)`,
    );
    return fn(tx);
  });
}

/** A Drizzle instance over Better Auth's tables, for the sign-in service's own connection pool. */
export function createAuthDb(pool: pg.Pool) {
  return drizzle(pool, { schema: authSchema });
}

export { sql };
