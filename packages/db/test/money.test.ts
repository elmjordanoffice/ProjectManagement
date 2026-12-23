/**
 * Migration 0022 and the money tables of 0021 in use (docs/living-plans.md sections 7 and 8.3,
 * docs/spaces-and-registers.md sections 6.10, 9 and 16): a change request is approved only for a
 * request decided as a change and only with its change and three effects written; the quotes it cites
 * reach a client's representative as clause numbers; Deputy's reading of a request is replaced, quotes
 * and all, only by the managers while the decision is open; and a finance import is undone as one
 * change by the managers alone. The rows here are written by the test, never by Deputy.
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { roleUrl } from '../scripts/env';
import { Conn, DEMO, READING, TEST_DB, U, prepareTestDatabase, type Query } from './harness';
import { FIXTURE, addObserver, insertRegisterFixture } from './registers-fixture';

let app: Conn;
const TODAY = '2027-03-10';

beforeAll(async () => {
  await prepareTestDatabase();
  const owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
  await owner.connect();
  try {
    await addObserver(owner);
    await insertRegisterFixture(owner);
  } finally {
    await owner.end();
  }
  app = await Conn.open('app');
}, 60_000);

afterAll(async () => {
  await app?.close();
});

const guarded =
  (q: Query): Query =>
  async (text, params) => {
    await q('savepoint attempt');
    try {
      const result = await q(text, params);
      await q('release savepoint attempt');
      return result;
    } catch (e) {
      await q('rollback to savepoint attempt');
      throw e;
    }
  };
const actAs = (q: Query, userId: string) => q("select set_config('app.user_id', $1, true)", [userId]);

const CONTENT = (effects: { scope: string; dates: string; fee: string }, citationIds: string[] = []) =>
  JSON.stringify({
    kind: 'change_request',
    request: { number: 1, from: 'Salma Rahman', receivedOn: TODAY, text: 'Please train 60 of our staff as trainers before go-live.' },
    why: { citationIds, reason: 'Twenty more trainers is added work.' },
    change: 'Training 60 Client staff as trainers before go-live.',
    effects,
    procedure: { citationIds: [], scopePlanText: null },
  });

/** The fixture's request decision decided as a change by the project manager, then its change request as a draft. */
async function draftChangeRequest(q: Query, decided: string | null, effects = { scope: '', dates: '', fee: '' }, citationIds: string[] = []) {
  await q("update decision set options = $2 where id = $1", [
    FIXTURE.requestDecision,
    JSON.stringify([
      { id: 'in_scope', label: 'Treat it as in scope', origin: 'code', consequence: null },
      { id: 'change', label: 'Treat it as a change', origin: 'code', consequence: null },
      { id: 'ask_client', label: 'Ask the client first', origin: 'code', consequence: null },
    ]),
  ]);
  if (decided) {
    const v = Number((await q('select version from decision where id = $1', [FIXTURE.requestDecision]))[0]!.version);
    await q("select app.decide_decision($1, $2, $3, 'Added work.', '{}', null, null, '{\"facts\": [], \"dueDates\": [], \"tasks\": []}'::jsonb, $4)", [FIXTURE.requestDecision, v, decided, TODAY]);
  }
  return (
    await q(
      `insert into outgoing (id, org_id, project_id, kind, title, language, to_party_id, change_request_id, decision_id, content, content_hash, created_by)
       values (app.uuidv7(), $1, $2, 'change_request', 'Change request 1', 'en', $3, $4, $5, $6::jsonb, repeat('0', 64), $7) returning id, version`,
      [DEMO.org, DEMO.project, DEMO.partyClient, FIXTURE.change, FIXTURE.requestDecision, CONTENT(effects, citationIds), U.layla.id],
    )
  )[0] as { id: string; version: number };
}

describe('approving a change request', () => {
  it('needs the change and its effect on scope, dates and fee, written by the managers', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const doc = await draftChangeRequest(q, 'change');
      await expect(q('select app.approve_outgoing($1, $2)', [doc.id, doc.version])).rejects.toThrow(/changeIncomplete/);
      await q('update outgoing set content = $2::jsonb, version = version + 1 where id = $1', [doc.id, CONTENT({ scope: 'Twenty more trainers.', dates: 'None.', fee: 'SAR 48,000.00' })]);
      const approved = await q('select app.approve_outgoing($1, $2) as v', [doc.id, doc.version + 1]);
      expect(approved).toHaveLength(1);
      expect((await q('select status from outgoing where id = $1', [doc.id]))[0]).toEqual({ status: 'approved' });
    });
  });

  it('is refused for a request not decided as a change, and a co-manager approves nothing', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const open = await draftChangeRequest(q, null, { scope: 'x', dates: 'y', fee: 'z' });
      await expect(q('select app.approve_outgoing($1, $2)', [open.id, open.version])).rejects.toThrow(/decided as a change/);
    });
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const inScope = await draftChangeRequest(q, 'in_scope', { scope: 'x', dates: 'y', fee: 'z' });
      await expect(q('select app.approve_outgoing($1, $2)', [inScope.id, inScope.version])).rejects.toThrow(/decided as a change/);
    });
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const doc = await draftChangeRequest(q, 'change', { scope: 'x', dates: 'y', fee: 'z' });
      await actAs(q, U.hana.id);
      await expect(q('select app.approve_outgoing($1, $2)', [doc.id, doc.version])).rejects.toThrow(/only the project manager approves/);
    });
  });

  it('reaches the client’s representative, once sent, with each quote it cites as its clause number only', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const cited = (
        await q(
          "insert into citation (id, org_id, project_id, subject_type, subject_id, passage_id, quote, start_offset, end_offset) values (app.uuidv7(), $1, $2, 'decision', $3, $4, $5, 0, $6) returning id",
          [DEMO.org, DEMO.project, FIXTURE.requestDecision, READING.passage, READING.quote, READING.quote.length],
        )
      )[0]!.id as string;
      const doc = await draftChangeRequest(q, 'change', { scope: 'Twenty more trainers.', dates: 'None.', fee: 'SAR 48,000.00' }, [cited]);
      const v = Number((await q('select app.approve_outgoing($1, $2) as v', [doc.id, doc.version]))[0]!.v);
      await q("select app.mark_outgoing_sent($1, $2, $3, '{}', null, null)", [doc.id, v, TODAY]);
      await actAs(q, U.salma.id);
      const rows = await q('select kind, content, clauses from app.shared_outgoing($1) where id = $2', [DEMO.project, doc.id]);
      expect(rows).toHaveLength(1);
      expect(rows[0]!.kind).toBe('change_request');
      expect(Object.keys(rows[0]!.clauses as object)).toEqual([cited]);
      expect(JSON.stringify(rows[0])).not.toContain(READING.quote);
      // The team was not ticked: Yousef reads none of it.
      await actAs(q, U.yousef.id);
      expect(await q('select id from app.shared_outgoing($1) where id = $2', [DEMO.project, doc.id])).toEqual([]);
    });
  });
});

describe("Deputy's reading of a request, asked for again", () => {
  it('clears the earlier quotes for the managers while the decision is open, and for no one else', async () => {
    await app.as(U.hana.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await q(
        "insert into citation (id, org_id, project_id, subject_type, subject_id, passage_id, quote, start_offset, end_offset) values (app.uuidv7(), $1, $2, 'decision', $3, $4, $5, 0, $6)",
        [DEMO.org, DEMO.project, FIXTURE.requestDecision, READING.passage, READING.quote, READING.quote.length],
      );
      for (const user of [U.yousef, U.omar, U.salma]) {
        await actAs(q, user.id);
        await expect(q('select app.clear_reading_quotes($1)', [FIXTURE.requestDecision])).rejects.toThrow(/not found/);
      }
      await actAs(q, U.hana.id);
      await expect(q("delete from citation where subject_type = 'decision'")).rejects.toThrow(/permission denied/);
      await q('select app.clear_reading_quotes($1)', [FIXTURE.requestDecision]);
      expect(await q("select id from citation where subject_type = 'decision' and subject_id = $1", [FIXTURE.requestDecision])).toEqual([]);
      await expect(q('select app.clear_reading_quotes($1)', [FIXTURE.sponsorDecision])).rejects.toThrow(/alreadyDecided/);
    });
  });
});

describe('a finance import', () => {
  it('is undone as one change by the managers: its costs go with it; nobody else removes it', async () => {
    await app.as(U.hana.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const line = (await q("select id from budget_line where project_id = $1 and name = 'Build and integrate'", [DEMO.project]))[0]!.id as string;
      const imported = (
        await q(
          "insert into cost_import (id, org_id, project_id, file_key, sha256, file_name, mapping, rows_read, rows_kept, imported_by) values (app.uuidv7(), $1, $2, $3, repeat('a', 64), 'finance-costs.xlsx', '{\"date\": 0}', 2, 1, $4) returning id",
          [DEMO.org, DEMO.project, `${DEMO.org}/${'a'.repeat(64)}`, U.hana.id],
        )
      )[0]!.id as string;
      await q(
        "insert into cost_entry (id, org_id, project_id, line_id, amount_minor, incurred_on, description, source, import_id, created_by) values (app.uuidv7(), $1, $2, $3, 6400000, '2027-03-07', 'Developer tools and licences', 'import', $4, $5)",
        [DEMO.org, DEMO.project, line, imported, U.hana.id],
      );
      const spent = async () => (await q('select sum(amount_minor)::text as s from cost_entry where project_id = $1', [DEMO.project]))[0]!.s;
      expect(await spent()).toBe('47050000');
      for (const user of [U.yousef, U.omar, U.salma]) {
        await actAs(q, user.id);
        expect(await q('delete from cost_import where id = $1 returning id', [imported])).toEqual([]);
      }
      await actAs(q, U.hana.id);
      expect(await q('delete from cost_import where id = $1 returning id', [imported])).toHaveLength(1);
      expect(await spent()).toBe('40650000');
    });
  });
});
