/**
 * The date a risk's owner reviews it next (migration 0024, docs/spaces-and-registers.md sections 6.2
 * and 18.3, journey R4): app.next_report_date gives the next date of a progress report in the
 * communication plan to everyone with a register role on the project (the project manager, the
 * co-manager, a team member, the sponsor) and to no one else, and gives that one date, nothing of the
 * rules behind it. It dates the reports as the calendar does: confirmed reports only, from their live
 * rule, the earliest after the project's today, and none where only the Schedule could say.
 *
 * The communication plan is the hand-written register fixture; the report answers the obligation of
 * the test reading (harness.ts), confirmed here, with a rule every two weeks from 25 February 2027,
 * so on 10 March 2027 its next date is 11 March 2027, as journey J1's rule for clause 6.2 gives.
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { roleUrl } from '../scripts/env';
import { Conn, DEMO, OTHER, READING, TEST_DB, U, prepareTestDatabase } from './harness';
import { FIXTURE, OBSERVER, addObserver, insertRegisterFixture } from './registers-fixture';

const TODAY = '2027-03-10';
const P = DEMO.project;
let app: Conn;
let owner: pg.Client;
let rule = '';

beforeAll(async () => {
  await prepareTestDatabase();
  owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
  await owner.connect();
  await addObserver(owner);
  await insertRegisterFixture(owner);
  // The reading's obligation confirmed, its rule every two weeks, and the written progress report answering it.
  await owner.query("update contract_item set review_status = 'confirmed', reviewed_by = $2, reviewed_at = now() where id = $1", [READING.item, U.layla.id]);
  const fact = (await owner.query("select app.fact_key(kind::text, fields) as key, app.fact_hash(kind::text, fields) as hash from contract_item where id = $1", [READING.item])).rows[0];
  rule = (
    await owner.query(
      `insert into due_rule (id, org_id, project_id, mode, label, owed_by, source, fact_fact_id, fact_fact_key, fact_fact_hash, fact_fact_label,
         every_n, every_unit, first_on, confirmed_by, confirmed_on)
       values (app.uuidv7(), $1, $2, 'repeats', 'Written progress report', 'supplier', 'fact', $3, $4, $5, 'Report progress', 2, 'weeks', '2027-02-25', $6, '2027-02-20')
       returning id`,
      [DEMO.org, P, READING.item, fact.key, fact.hash, U.layla.id],
    )
  ).rows[0].id;
  await owner.query('update communication_item set obligation_fact_id = $2, obligation_fact_key = $3, obligation_fact_hash = $4, obligation_fact_label = $5 where id = $1', [
    FIXTURE.message('report'), READING.item, fact.key, fact.hash, 'Report progress',
  ]);
  app = await Conn.open('app');
}, 60_000);

afterAll(async () => {
  await app?.close();
  await owner?.end();
});

const nextFor = (userId: string, orgId: string = DEMO.org) =>
  app.as(userId, orgId, async (q) => (await q('select app.next_report_date($1, $2)::text as on', [P, TODAY]))[0]!.on as string | null);

/**
 * Changes the plan or the rule in a transaction of the owner's, reads the date as the project manager
 * would, and undoes the change. The function's own rule (who may read the date) is tested through the
 * app role above; here only how the date is worked out changes.
 */
async function dateAfter(...changes: [string, unknown[]?][]): Promise<string | null> {
  await owner.query('begin');
  try {
    await owner.query("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [U.layla.id, DEMO.org]);
    for (const [text, params] of changes) await owner.query(text, params ?? []);
    return (await owner.query('select app.next_report_date($1, $2)::text as on', [P, TODAY])).rows[0].on as string | null;
  } finally {
    await owner.query('rollback');
  }
}

describe('who reads the next report date', () => {
  it('the project manager, the co-manager, Yousef Karim (a team member) and Omar Saleh (the sponsor) read 11 March 2027', async () => {
    for (const user of [U.layla, U.hana, U.yousef, U.omar]) expect([user.name, await nextFor(user.id)]).toEqual([user.name, '2027-03-11']);
  });

  it('no one else reads it: client and vendor representatives, the observer, the leaders without a project role, another organisation', async () => {
    for (const user of [U.salma, U.rami, OBSERVER, U.faris, U.maha, U.noura]) expect([user.name, await nextFor(user.id)]).toEqual([user.name, null]);
    expect(await nextFor(OTHER.pm.id, OTHER.org)).toBeNull();
    expect(await nextFor(U.layla.id, OTHER.org)).toBeNull();
  });

  it('gives a date and nothing else, and Yousef still reads no rule, obligation or fact', async () => {
    const returns = (await owner.query("select pg_get_function_result('app.next_report_date(uuid, date)'::regprocedure) as r")).rows[0].r;
    expect(returns).toBe('date');
    await app.as(U.yousef.id, DEMO.org, async (q) => {
      expect(await q('select id from due_rule')).toEqual([]);
      expect(await q('select id from contract_item')).toEqual([]);
    });
  });
});

describe('how the date is worked out', () => {
  const report = FIXTURE.message('report');

  it('counts only a confirmed report of the communication plan, from a rule that is live', async () => {
    expect(await dateAfter()).toBe('2027-03-11');
    expect(await dateAfter(["update communication_item set kind = 'meeting' where id = $1", [report]])).toBeNull();
    // The report set aside, and a draft answering the same obligation in its place: a draft is not yet part of the plan.
    expect(
      await dateAfter(
        ["update communication_item set state = 'set_aside', set_aside_reason = 'A duplicate.' where id = $1", [report]],
        [
          `insert into communication_item (id, org_id, project_id, what, kind, obligation_fact_id, obligation_fact_key, obligation_fact_hash, obligation_fact_label, state, origin, created_by)
           select app.uuidv7(), org_id, project_id, what, kind, obligation_fact_id, obligation_fact_key, obligation_fact_hash, obligation_fact_label, 'draft', 'contract', created_by
           from communication_item where id = $1`,
          [report],
        ],
      ),
    ).toBeNull();
    expect(await dateAfter(["update due_rule set status = 'stopped' where id = $1", [rule]])).toBeNull();
    // A rule whose fact is gone gives no date until a manager gives it a source again.
    expect(await dateAfter(["update contract_item set review_status = 'rejected', rejection_reason = 'wrong_reading' where id = $1", [READING.item]])).toBeNull();
  });

  it('gives the first date after today, counted from the first date every time, and none past the rule’s last date', async () => {
    expect(await dateAfter(["update due_rule set first_on = '2027-03-11' where id = $1", [rule]])).toBe('2027-03-11');
    expect(await dateAfter(["update due_rule set first_on = '2027-03-10' where id = $1", [rule]])).toBe('2027-03-24');
    expect(await dateAfter(["update due_rule set until_on = '2027-03-10' where id = $1", [rule]])).toBeNull();
    // Monthly from 31 January: 28 February, then 31 March, never drifting to the 28th.
    expect(await dateAfter(["update due_rule set every_n = 1, every_unit = 'months', first_on = '2027-01-31' where id = $1", [rule]])).toBe('2027-03-31');
  });

  it('dates a report due once from a fixed date, in working days of the project’s calendar too, none once that date has passed, and none where the Schedule decides', async () => {
    const once = (anchor: string, offset: number, unit: string, task: string | null = null): [string, unknown[]] => [
      `update due_rule set mode = 'once', every_n = null, every_unit = null, first_on = null, anchor = $2::due_anchor, anchor_on = case when $2 = 'date' then date '2027-03-01' end,
         anchor_task_id = $5, offset_n = $3, offset_unit = $4::due_unit, offset_direction = 'after' where id = $1`,
      [rule, anchor, offset, unit, task],
    ];
    expect(await dateAfter(once('date', 2, 'weeks'))).toBe('2027-03-15');
    expect(await dateAfter(once('date', 1, 'months'))).toBe('2027-04-01');
    expect(await dateAfter(once('date', 3, 'calendar_days'))).toBeNull();
    // Ten working days of the project's calendar, Sunday to Thursday with 14 March a holiday.
    expect(await dateAfter(["update project set working_weekdays = '{0,1,2,3,4}', holidays = '{2027-03-14}' where id = $1", [P]], once('date', 10, 'working_days'))).toBe('2027-03-16');
    const task = (await owner.query('select id from plan_task where project_id = $1 order by position limit 1', [P])).rows[0].id as string;
    expect(await dateAfter(once('task_start', 2, 'weeks', task))).toBeNull();
  });

  it('the earliest of several reports wins; a repeating report whose next date is past the contract’s finish is left to the owner', async () => {
    const hash = '0'.repeat(64);
    const steering: [string, unknown[]][] = [
      [
        "update communication_item set kind = 'report', obligation_fact_id = $2, obligation_fact_key = 'steering', obligation_fact_hash = $3, obligation_fact_label = 'Steering' where id = $1",
        [FIXTURE.message('steering'), READING.item, hash],
      ],
      [
        `insert into due_rule (id, org_id, project_id, mode, label, owed_by, source, fact_fact_id, fact_fact_key, fact_fact_hash, fact_fact_label,
           every_n, every_unit, first_on, confirmed_by, confirmed_on)
         values (app.uuidv7(), $1, $2, 'repeats', 'Steering report', 'supplier', 'fact', $3, 'steering', $4, 'Steering', 1, 'months', '2027-01-12', $5, '2027-01-10')`,
        [DEMO.org, P, READING.item, hash, U.layla.id],
      ],
    ];
    const later: [string, unknown[]] = ["update due_rule set first_on = '2027-03-25' where id = $1", [rule]];
    expect(await dateAfter(...steering)).toBe('2027-03-11');
    expect(await dateAfter(...steering, later)).toBe('2027-03-12');
    // The steering report's next date, 12 March, comes after the contract's finish: whether it still falls due is the Schedule's to say.
    expect(await dateAfter(...steering, later, ["update project set finishes_on = '2027-03-11' where id = $1", [P]])).toBeNull();
  });
});
