import { getTableColumns, getTableName } from 'drizzle-orm';
import { PgTable, getTableConfig } from 'drizzle-orm/pg-core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as schema from '../src/schema';
import * as authSchema from '../src/auth-schema';
import pg from 'pg';
import { roleUrl } from '../scripts/env';
import { DEMO, seedDemo } from '../seed/demo';
import { Conn, TEST_DB, prepareTestDatabase } from './harness';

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

describe('the demo seed', () => {
  it('runs again after activity and leaves a clean demo', async () => {
    const c = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
    await c.connect();
    try {
      // Activity in the demo organisation writes audit rows that refer to it.
      await c.query(
        "insert into invitation (id, org_id, email, org_role, project_id, project_role, invited_by, expires_at) values (app.uuidv7(), $1, 'new@sarab.example', 'member', $2, 'team', $3, now() + interval '7 days')",
        [DEMO.org, DEMO.project, DEMO.users.layla.id],
      );
      await seedDemo(roleUrl('owner', TEST_DB));
      const audit = await c.query('select count(*)::int as n from audit_event where org_id = $1', [DEMO.org]);
      const invitations = await c.query('select count(*)::int as n from invitation where org_id = $1', [DEMO.org]);
      const members = await c.query('select count(*)::int as n from project_member where project_id = $1', [DEMO.project]);
      expect([audit.rows[0].n, invitations.rows[0].n, members.rows[0].n]).toEqual([0, 0, 6]);
    } finally {
      await c.end();
    }
  });
});
