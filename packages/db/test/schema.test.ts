import { getTableColumns, getTableName } from 'drizzle-orm';
import { PgTable, getTableConfig } from 'drizzle-orm/pg-core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as schema from '../src/schema';
import * as authSchema from '../src/auth-schema';
import pg from 'pg';
import { roleUrl } from '../scripts/env';
import { AUDITED, DEMO, seedDemo } from '../seed/demo';
import { planId } from '../seed/plan';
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

describe('who may run a function', () => {
  it('no function of the app schema is open to every role: each is given to the roles that run it, by name', async () => {
    const open = await owner.as(null, null, (q) =>
      q(`select p.oid::regprocedure::text as name from pg_proc p
         where p.pronamespace = 'app'::regnamespace and exists (select 1 from aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a where a.grantee = 0)
         order by 1`),
    );
    expect(open.map((r) => r.name)).toEqual([]);
  });
});

describe('the demo seed', () => {
  it('pauses every audit trigger in the schema while it removes the old demo', async () => {
    const rows = await owner.as(null, null, (q) =>
      q("select c.relname as table, t.tgname as trigger from pg_trigger t join pg_class c on c.oid = t.tgrelid where t.tgname like '%\\_audit' and not t.tgisinternal"),
    );
    const inDatabase = rows.map((r) => `${r.table as string}.${r.trigger as string}`).sort();
    expect(AUDITED.map(([table, trigger]) => `${table}.${trigger}`).sort()).toEqual(inDatabase);
  });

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

  it('runs again after a payment request was approved and sent, which freezes its acceptance', async () => {
    const c = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
    await c.connect();
    const living = ['contract_setup', 'due_rule', 'due_mark', 'acceptance', 'outgoing', 'outgoing_approval', 'assistant_action', 'assistant_action_event'];
    const rows = async () => {
      const n: Record<string, number> = {};
      for (const table of living) n[table] = (await c.query(`select count(*)::int as n from ${table} where org_id = $1`, [DEMO.org])).rows[0].n;
      return n;
    };
    try {
      await c.query('begin');
      await c.query("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [DEMO.users.layla.id, DEMO.org]);
      const clause = async (ref: string) =>
        (await c.query('select id from passage where document_id = $1 and clause_ref = $2', [DEMO.docContract, ref])).rows[0].id as string;
      const cite = async (subjectType: string, subjectId: string, ref: string, quote: string) =>
        (
          await c.query(
            'insert into citation (id, org_id, project_id, subject_type, subject_id, passage_id, quote, start_offset, end_offset) values (app.uuidv7(), $1, $2, $3, $4, $5, $6, 0, $7) returning id',
            [DEMO.org, DEMO.project, subjectType, subjectId, await clause(ref), quote, quote.length],
          )
        ).rows[0].id as string;
      /** A payment term confirmed by the manager, with its quote. */
      const confirmed = async (fields: Record<string, unknown>, ref: string, quote: string) => {
        const id = (
          await c.query(
            "insert into contract_item (id, org_id, project_id, kind, fields, origin, review_status, reviewed_by, reviewed_at) values (app.uuidv7(), $1, $2, 'payment_term', $3, 'manual', 'confirmed', $4, now()) returning id",
            [DEMO.org, DEMO.project, fields, DEMO.users.layla.id],
          )
        ).rows[0].id as string;
        return { id, quote: await cite('contract_item', id, ref, quote) };
      };
      const fact = await confirmed(
        { trigger: 'on acceptance of the solution design document', amount: null, currency: null, percentage: 20, daysToPay: null },
        '8.2',
        '20% on acceptance of the solution design document',
      );
      const period = await confirmed({ trigger: 'on receipt of a valid invoice', amount: null, currency: null, percentage: null, daysToPay: 45 }, '8.3', 'within forty-five (45) days of receipt');
      const link = [fact.id, `payment_term:${fact.id}`, 'e'.repeat(64), 'Second instalment'];
      const term = { id: period.id, key: `payment_term:${period.id}`, hash: 'd'.repeat(64), label: 'Payment period' };
      // About the contract, with its fee quote stored first so the row can point at it.
      const setup = (await c.query('select app.uuidv7() as id')).rows[0].id as string;
      const feeQuote = await cite('contract_setup', setup, '8.1', 'The total fee is SAR 4,800,000');
      await c.query(
        `insert into contract_setup (id, org_id, project_id, client_party_id, fee_minor, currency, minor_digits, vat_basis, fee_citation_id,
           pay_fact_id, pay_fact_key, pay_fact_hash, pay_fact_label, confirmed_by)
         values ($1, $2, $3, $4, 480000000, 'SAR', 2, 'not_stated', $5, $6, $7, $8, $9, $10)`,
        [setup, DEMO.org, DEMO.project, DEMO.partyClient, feeQuote, term.id, term.key, term.hash, term.label, DEMO.users.layla.id],
      );
      const rule = (
        await c.query(
          "insert into due_rule (id, org_id, project_id, mode, label, owed_by, source, every_n, every_unit, first_on, confirmed_by, confirmed_on) values (app.uuidv7(), $1, $2, 'repeats', 'Progress report', 'supplier', 'manager', 2, 'weeks', '2027-03-11', $3, '2027-03-10') returning id",
          [DEMO.org, DEMO.project, DEMO.users.layla.id],
        )
      ).rows[0].id as string;
      await c.query("insert into due_mark (id, org_id, project_id, rule_id, occurs_on, status, marked_by) values (app.uuidv7(), $1, $2, $3, '2027-03-11', 'done', $4)", [
        DEMO.org, DEMO.project, rule, DEMO.users.layla.id,
      ]);
      const acceptance = (
        await c.query(
          `insert into acceptance (id, org_id, project_id, task_id, party_id, delivered_on, status, accepted_on, evidence,
             pay_fact_id, pay_fact_key, pay_fact_hash, pay_fact_label, recorded_by)
           values (app.uuidv7(), $1, $2, $3, $4, '2027-03-10', 'accepted', '2027-03-10', 'letter', $5, $6, $7, $8, $9) returning id`,
          [DEMO.org, DEMO.project, planId('m2'), DEMO.partyClient, ...link, DEMO.users.layla.id],
        )
      ).rows[0].id as string;
      // As packages/domain composes it, citing the quotes of the fee, the instalment and the payment period.
      const content = {
        kind: 'payment_request',
        milestone: { taskId: planId('m2'), label: 'Solution design accepted' },
        acceptance: { id: acceptance, status: 'accepted', on: '2027-03-10', evidence: 'letter', answeredBy: null, silenceCitationIds: [] },
        event: null,
        basis: {
          method: 'percentage',
          percentage: 20,
          instalment: { id: link[0], key: link[1], hash: link[2], label: link[3] },
          instalmentCitationIds: [fact.quote],
          feeMinor: '480000000',
          currency: 'SAR',
          digits: 2,
          feeCitationId: feeQuote,
        },
        amountMinor: '96000000',
        rounded: false,
        vat: { basis: 'not_stated', citationId: null },
        due: { term, days: 45, unit: 'calendar_days', citationIds: [period.quote] },
        note: '',
      };
      const request = (
        await c.query(
          `insert into outgoing (id, org_id, project_id, kind, title, language, to_party_id, acceptance_id,
             trigger_fact_id, trigger_fact_key, trigger_fact_hash, trigger_fact_label, content, created_by)
           values (app.uuidv7(), $1, $2, 'payment_request', 'Payment request', 'en', $3, $4, $5, $6, $7, $8, $9, $10) returning id`,
          [DEMO.org, DEMO.project, DEMO.partyClient, acceptance, ...link, content, DEMO.users.layla.id],
        )
      ).rows[0].id as string;
      await c.query('select app.approve_outgoing($1, 1)', [request]);
      await c.query("select app.mark_outgoing_sent($1, 2, '2027-03-10', '{}', null, null)", [request]);
      const action = (
        await c.query(
          "insert into assistant_action (id, org_id, project_id, task, subject_type, subject_id, requested_by, input_key, status) values (app.uuidv7(), $1, $2, 'read_documents', 'extraction_run', app.uuidv7(), $3, $4, 'succeeded') returning id",
          [DEMO.org, DEMO.project, DEMO.users.layla.id, 'a'.repeat(64)],
        )
      ).rows[0].id as string;
      await c.query("insert into assistant_action_event (id, org_id, project_id, action_id, event, actor_user_id) values (app.uuidv7(), $1, $2, $3, 'approved', $4)", [
        DEMO.org, DEMO.project, action, DEMO.users.layla.id,
      ]);
      await c.query('commit');
      expect(Object.values(await rows())).toEqual(living.map(() => 1));
      const quotes = async () =>
        (await c.query("select count(*)::int as n from citation where org_id = $1 and subject_type = 'contract_setup'", [DEMO.org])).rows[0].n as number;
      expect(await quotes()).toBe(1);

      await seedDemo(roleUrl('owner', TEST_DB));
      expect(Object.values(await rows())).toEqual(living.map(() => 0));
      expect(await quotes()).toBe(0);
    } finally {
      await c.end();
    }
  });
});
