import { getTableColumns, getTableName } from 'drizzle-orm';
import { PgTable, getTableConfig } from 'drizzle-orm/pg-core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as schema from '../src/schema';
import * as authSchema from '../src/auth-schema';
import { Conn, prepareTestDatabase } from './harness';

let owner: Conn;
beforeAll(async () => {
  await prepareTestDatabase();
  owner = await Conn.open('owner');
}, 60_000);
afterAll(async () => owner?.close());

const tables = (mod: Record<string, unknown>) => Object.values(mod).filter((v): v is PgTable => v instanceof PgTable);

describe('typed schema matches the migrations', () => {
  it.each([...tables(schema), ...tables(authSchema)].map((t) => [`${getTableConfig(t).schema ?? 'public'}.${getTableName(t)}`, t] as const))(
    '%s',
    async (_name, table) => {
      const config = getTableConfig(table);
      const rows = await owner.as(null, null, (q) =>
        q('select column_name, is_nullable from information_schema.columns where table_schema = $1 and table_name = $2', [config.schema ?? 'public', config.name]),
      );
      const db = new Map(rows.map((r) => [r.column_name as string, r.is_nullable === 'YES']));
      const typed = Object.values(getTableColumns(table));
      expect(typed.map((c) => c.name).sort()).toEqual([...db.keys()].sort());
      for (const c of typed) expect([c.name, !c.notNull]).toEqual([c.name, db.get(c.name)]);
    },
  );
});
