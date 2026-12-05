/** Test database: a fresh copy migrated and seeded with the demo organisation plus a second, unrelated one. */
import pg from 'pg';
import { setup } from '../scripts/setup';
import { roleUrl } from '../scripts/env';
import { seedDemo, DEMO } from '../seed/demo';

export const TEST_DB = process.env.PG_TEST_DATABASE ?? 'almodeer_test';

export const OTHER = {
  org: '01a2309f-0000-7000-8000-000000000001',
  project: '01a2309f-0000-7000-8000-000000000002',
  party: '01a2309f-0000-7000-8000-000000000003',
  doc: '01a2309f-0000-7000-8000-000000000004',
  passage: '01a2309f-0000-7000-8000-000000000005',
  pm: { id: '01a2309f-0000-7000-8000-000000000006', email: 'pm@other.example', name: 'Other PM' },
  invitation: '01a2309f-0000-7000-8000-000000000007',
} as const;

export async function prepareTestDatabase(): Promise<void> {
  await setup(TEST_DB, true);
  const owner = roleUrl('owner', TEST_DB);
  await seedDemo(owner);
  const c = new pg.Client({ connectionString: owner });
  await c.connect();
  try {
    await c.query('begin');
    await c.query('insert into auth."user" (id, name, email, email_verified) values ($1, $2, $3, true)', [OTHER.pm.id, OTHER.pm.name, OTHER.pm.email]);
    await c.query('insert into app_user (id, email, name) values ($1, $2, $3)', [OTHER.pm.id, OTHER.pm.email, OTHER.pm.name]);
    await c.query("insert into organisation (id, name, kind) values ($1, 'Other Co', 'company')", [OTHER.org]);
    await c.query("insert into membership (id, org_id, user_id, role) values (app.uuidv7(), $1, $2, 'owner')", [OTHER.org, OTHER.pm.id]);
    await c.query("insert into project (id, org_id, name, code) values ($1, $2, 'Other project', 'OTH')", [OTHER.project, OTHER.org]);
    await c.query("insert into party (id, org_id, project_id, name, kind) values ($1, $2, $3, 'Other Co', 'internal')", [OTHER.party, OTHER.org, OTHER.project]);
    await c.query(
      "insert into person (id, org_id, project_id, party_id, name) values (app.uuidv7(), $1, $2, $3, 'Other person')",
      [OTHER.org, OTHER.project, OTHER.party],
    );
    await c.query(
      "insert into project_member (id, org_id, project_id, user_id, role, party_id) values (app.uuidv7(), $1, $2, $3, 'manager', $4)",
      [OTHER.org, OTHER.project, OTHER.pm.id, OTHER.party],
    );
    await c.query(
      "insert into source_document (id, org_id, project_id, kind, title, language, status, shared_with_roles) values ($1, $2, $3, 'contract', 'Other contract', 'en', 'parsed', '{team}')",
      [OTHER.doc, OTHER.org, OTHER.project],
    );
    await c.query("insert into document_text (document_id, org_id, text, page_starts) values ($1, $2, 'Secret clause.', '{0}')", [OTHER.doc, OTHER.org]);
    await c.query(
      "insert into passage (id, org_id, document_id, ordinal, page_start, page_end, text, start_offset, end_offset) values ($1, $2, $3, 1, 1, 1, 'Secret clause.', 0, 14)",
      [OTHER.passage, OTHER.org, OTHER.doc],
    );
    await c.query(
      "insert into invitation (id, org_id, email, org_role, invited_by, expires_at) values ($1, $2, 'someone@other.example', 'member', $3, now() + interval '7 days')",
      [OTHER.invitation, OTHER.org, OTHER.pm.id],
    );
    await c.query('commit');
  } catch (e) {
    await c.query('rollback');
    throw e;
  } finally {
    await c.end();
  }
}

export type Role = 'app' | 'auth' | 'owner';

/** A connection as one of the database roles, with helpers to run statements in a request context. */
export class Conn {
  private constructor(private readonly client: pg.Client) {}

  static async open(role: Role = 'app'): Promise<Conn> {
    const client = new pg.Client({ connectionString: roleUrl(role, TEST_DB) });
    await client.connect();
    return new Conn(client);
  }

  async close(): Promise<void> {
    await this.client.end();
  }

  /** Runs fn inside a transaction acting as userId in orgId, then rolls back so tests stay independent. */
  async as<T>(userId: string | null, orgId: string | null, fn: (q: Query) => Promise<T>): Promise<T> {
    await this.client.query('begin');
    try {
      await this.client.query("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [userId ?? '', orgId ?? '']);
      const q: Query = async (text, params) => (await this.client.query(text, params as unknown[])).rows;
      return await fn(q);
    } finally {
      await this.client.query('rollback');
    }
  }

  /** Like `as`, but commits. */
  async commitAs<T>(userId: string | null, orgId: string | null, fn: (q: Query) => Promise<T>): Promise<T> {
    await this.client.query('begin');
    try {
      await this.client.query("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [userId ?? '', orgId ?? '']);
      const q: Query = async (text, params) => (await this.client.query(text, params as unknown[])).rows;
      const result = await fn(q);
      await this.client.query('commit');
      return result;
    } catch (e) {
      await this.client.query('rollback');
      throw e;
    }
  }
}

export type Query = (text: string, params?: readonly unknown[]) => Promise<Record<string, unknown>[]>;

export const U = DEMO.users;
export { DEMO };

export const TENANT_TABLES = [
  'organisation',
  'membership',
  'project',
  'party',
  'person',
  'project_member',
  'invitation',
  'source_document',
  'document_text',
  'passage',
  'audit_event',
] as const;

export function orgColumn(table: (typeof TENANT_TABLES)[number]): string {
  return table === 'organisation' ? 'id' : 'org_id';
}
