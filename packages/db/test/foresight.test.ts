/**
 * Phase 4b's rehearsal room at the database (migration 0103; docs/foresight.md sections 10 and 12.3),
 * for every role: the rehearsal, its signs, ways and answers, and Today's dismissed offers are the
 * project's managers' alone, read and written; app.start_rehearsal and app.answer_rehearsal refuse
 * everyone else; an earlier rehearsal is read-only; "Make it a risk" makes a draft risk linked to the
 * tasks its signs name; "Try it in What if…" keeps the scenario once saved, and a scenario
 * removed leaves the answer; readiness counts a rehearsal held before work started; and a suggest_habit
 * row of What Deputy did is read by the person who asked alone. isolation.test.ts covers both organisations.
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { roleUrl } from '../scripts/env';
import { Conn, DEMO, OTHER, TEST_DB, U, prepareTestDatabase, type Query } from './harness';
import { OBSERVER, addObserver } from './registers-fixture';

let app: Conn;
let owner: pg.Client;
const P = DEMO.project;
const ORG = DEMO.org;

const OBS = { id: OBSERVER.id, name: OBSERVER.name };
const MANAGERS = [U.layla, U.hana] as const;
const OTHERS = [U.yousef, U.omar, U.salma, U.rami, U.faris, U.maha, U.noura, U.lina, OBS] as const;
const TABLES = ['rehearsal', 'rehearsal_sign', 'rehearsal_way', 'rehearsal_answer', 'rehearsal_dismissal'] as const;

const SIGNS = JSON.stringify([
  { key: 'party_task_on_critical_path', facts: { taskIds: [], task: 'Client review of the design', party: 'Qamar Health Cluster' }, sources: [] },
  { key: 'holidays_missing', facts: { source: 'Clause 1.3', keyDate: '2027-09-26' }, sources: [{ kind: 'passage', id: null, label: 'Clause 1.3' }] },
]);

const actAs = (q: Query, userId: string) => q("select set_config('app.user_id', $1, true)", [userId]);
const count = async (q: Query, text: string, params: unknown[] = []) => Number((await q(text, params))[0]!.n);
async function attempt(q: Query, text: string, params: unknown[] = []): Promise<string | null> {
  try {
    await q('savepoint a');
    await q(text, params);
    await q('release savepoint a');
    return null;
  } catch (e) {
    await q('rollback to savepoint a');
    return (e as { code?: string }).code ?? 'error';
  }
}

let rehearsal: string;
let way: string;
let sign: string;
let task: string;

beforeAll(async () => {
  await prepareTestDatabase();
  owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
  await owner.connect();
  await addObserver(owner);
  app = await Conn.open('app');
  task = (await owner.query("select id from plan_task where project_id = $1 and name = 'Client review of the design'", [P])).rows[0]!.id;
  const signs = JSON.stringify([{ ...JSON.parse(SIGNS)[0], facts: { taskIds: [task], task: 'Client review of the design', party: 'Qamar Health Cluster' } }, JSON.parse(SIGNS)[1]]);
  rehearsal = await app.commitAs(U.layla.id, ORG, async (q) => (await q("select app.start_rehearsal($1, '2027-03-10', true, 'en', $2::jsonb) as id", [P, signs]))[0]!.id as string);
  await app.commitAs(U.layla.id, ORG, async (q) => {
    way = (
      await q(
        `insert into rehearsal_way (id, org_id, project_id, rehearsal_id, position, title, how, changes, signs)
         values (app.uuidv7(), $1, $2, $3, 1, 'Design acceptance slips and takes the build with it.', 'The review sits on the critical path.', '[{"text": "Agree the dates"}, {"text": "Start other work"}]', '{S1}')
         returning id`,
        [ORG, P, rehearsal],
      )
    )[0]!.id as string;
    await q("update rehearsal set ways_state = 'done', kept = 1, dropped = 0 where id = $1", [rehearsal]);
    await q("insert into rehearsal_dismissal (id, org_id, project_id, stage, dismissed_by) values (app.uuidv7(), $1, $2, 'initiating', $3)", [ORG, P, U.layla.id]);
  });
  sign = (await owner.query("select id from rehearsal_sign where rehearsal_id = $1 and ref = 'S2'", [rehearsal])).rows[0]!.id;
}, 120_000);

afterAll(async () => {
  await app?.close();
  await owner?.end();
});

describe('the rehearsal room’s tables', () => {
  it.each(MANAGERS.map((u) => [u.name, u.id]))('%s, a manager, reads every row of the project’s rehearsal', async (_name, id) => {
    await app.as(id, ORG, async (q) => {
      expect(await count(q, 'select count(*) as n from rehearsal where project_id = $1', [P])).toBe(1);
      expect(await count(q, 'select count(*) as n from rehearsal_sign where rehearsal_id = $1', [rehearsal])).toBe(2);
      expect(await count(q, 'select count(*) as n from rehearsal_way where rehearsal_id = $1', [rehearsal])).toBe(1);
    });
  });

  it.each(OTHERS.map((u) => [u.name, u.id]))('%s reads no row of any of them and is refused every write', async (_name, id) => {
    await app.as(id, ORG, async (q) => {
      for (const table of TABLES) expect([table, await count(q, `select count(*) as n from ${table}`)]).toEqual([table, 0]);
      expect(await attempt(q, "select app.start_rehearsal($1, '2027-03-10', false, 'en', '[]'::jsonb)", [P])).toBe('42501');
      expect(await attempt(q, "select app.answer_rehearsal($1, 'not_likely', 'Not here.', null, null, '2027-03-10')", [way])).toBe('42501');
      expect(await attempt(q, 'select app.rehearsal_scenario($1, $2)', [way, OTHER.scenario])).toBe('42501');
      expect(await attempt(q, "select app.take_back_rehearsal_answer($1, '2027-03-10')", [way])).toBe('P0002');
      expect(
        await attempt(q, "insert into rehearsal (id, org_id, project_id, held_on, held_by, stage, before_work, deputy, ways_state) values (app.uuidv7(), $1, $2, '2027-03-10', $3, 'initiating', true, false, 'off')", [ORG, P, id]),
      ).toBe('42501');
      expect(await attempt(q, "insert into rehearsal_dismissal (id, org_id, project_id, stage, dismissed_by) values (app.uuidv7(), $1, $2, 'initiating', $3)", [ORG, P, id])).toBe('42501');
      expect(await count(q, 'with gone as (delete from rehearsal_dismissal returning id) select count(*) as n from gone')).toBe(0);
      expect(await count(q, "select count(*) as n from rehearsal where ways_state = 'done'")).toBe(0);
    });
  });

  it('lets whoever put Today’s offer away take that back, and nobody else', async () => {
    const back = 'with gone as (delete from rehearsal_dismissal where project_id = $1 returning id) select count(*) as n from gone';
    await app.as(U.hana.id, ORG, async (q) => {
      expect(await count(q, 'select count(*) as n from rehearsal_dismissal where project_id = $1', [P])).toBe(1);
      expect(await count(q, back, [P])).toBe(0);
    });
    await app.as(U.layla.id, ORG, async (q) => expect(await count(q, back, [P])).toBe(1));
  });

  it('keeps answers with who and when, a reason for the last two, and makes a draft risk linked to the tasks its signs name', async () => {
    await app.as(U.hana.id, ORG, async (q) => {
      expect(await attempt(q, "select app.answer_rehearsal($1, 'covered', null, null, null, '2027-03-10')", [way])).toBe('23514');
      const risk = (await q("select app.answer_rehearsal($1, 'risk', null, 'Design acceptance slips and takes the build with it.', null, '2027-03-10') as id", [way]))[0]!.id;
      const made = (await q('select a.answer, a.answered_by, r.state, r.title, r.kind::text as kind from rehearsal_answer a join register_entry r on r.id = a.risk_id where a.id = $1', [risk]))[0];
      expect(made).toEqual({ answer: 'risk', answered_by: U.hana.id, state: 'draft', title: 'Design acceptance slips and takes the build with it.', kind: 'risk' });
      expect(await count(q, "select count(*) as n from record_link l join rehearsal_answer a on a.risk_id = l.from_id where a.way_id = $1 and l.to_id = $2 and l.relation = 'threatens'", [way, task])).toBe(1);
      // Answering again replaces the answer and keeps the draft risk already made.
      await q("select app.answer_rehearsal($1, 'not_likely', 'Two reviewers are named.', null, null, '2027-03-10')", [way]);
      expect(await q('select answer, reason, risk_id from rehearsal_answer where way_id = $1', [way])).toEqual([{ answer: 'not_likely', reason: 'Two reviewers are named.', risk_id: null }]);
      // No one updates or deletes an answer directly.
      expect(await attempt(q, "update rehearsal_answer set reason = 'x' where way_id = $1", [way])).toBe('42501');
      expect(await attempt(q, 'delete from rehearsal_answer where way_id = $1', [way])).toBe('42501');
    });
  });

  it('takes today’s answers back one after the other, each to what it replaced, and never yesterday’s', async () => {
    await app.as(U.hana.id, ORG, async (q) => {
      const says = async () => (await q('select answer, reason, answered_by, answered_on::text as on from rehearsal_answer where way_id = $1', [way]))[0] ?? null;
      const answer = (kind: string, reason: string | null, on: string) => q('select app.answer_rehearsal($1, $2, $3, null, null, $4)', [way, kind, reason, on]);
      const back = (on: string) => q('select app.take_back_rehearsal_answer($1, $2)', [way, on]);
      await answer('covered', 'The review has its dates.', '2027-03-09');
      const yesterday = await says();
      await answer('tried', null, '2027-03-10');
      await answer('not_likely', 'Two reviewers are named.', '2027-03-10');
      await back('2027-03-10');
      expect(await says()).toEqual({ answer: 'tried', reason: null, answered_by: U.hana.id, on: '2027-03-10' });
      await back('2027-03-10');
      expect(await says()).toEqual(yesterday);
      expect(await attempt(q, "select app.take_back_rehearsal_answer($1, '2027-03-10')", [way])).toBe('22023');
      // Each one taken back is in the organisation's audit log, with who did it and by ids alone.
      await actAs(q, U.maha.id);
      expect(await q("select actor_user_id as who, details from audit_event where action = 'rehearsal.take_back' order by at, cmin::text::bigint")).toEqual([
        { who: U.hana.id, details: { way, answer: 'not_likely' } },
        { who: U.hana.id, details: { way, answer: 'tried' } },
      ]);
      // The other manager may answer over it, and can't take back what isn't theirs.
      await actAs(q, U.layla.id);
      expect(await attempt(q, "select app.take_back_rehearsal_answer($1, '2027-03-09')", [way])).toBe('22023');
      // Everyone else is told what they'd be told if there were no answer.
      for (const { id } of OTHERS) {
        await actAs(q, id);
        expect(await attempt(q, "select app.take_back_rehearsal_answer($1, '2027-03-09')", [way])).toBe('P0002');
      }
    });
  });

  it('keeps an earlier rehearsal read-only once a later one is held', async () => {
    await app.as(U.layla.id, ORG, async (q) => {
      await q("select app.start_rehearsal($1, '2027-03-11', false, 'en', '[]'::jsonb)", [P]);
      expect(await attempt(q, "select app.answer_rehearsal($1, 'not_likely', 'Late.', null, null, '2027-03-11')", [sign])).toBe('42501');
    });
  });
});

describe('the scenario "Try it in What if…" opened', () => {
  /** A scenario kept on QPP by Layla, as What if keeps one. */
  const keepScenario = async (q: Query) =>
    (
      await q(
        `insert into scenario (id, org_id, project_id, name, changes, fingerprint, basis, worked_out_on, made_by)
         values (app.uuidv7(), $1, $2, 'Design acceptance slips and takes the build with it.', '[]', md5('tried'), '{}', '2027-03-10', $3) returning id`,
        [ORG, P, U.layla.id],
      )
    )[0]!.id as string;

  it('is kept on the answer once saved, and only on an answer "tried" of the latest rehearsal with no scenario yet', async () => {
    await app.as(U.layla.id, ORG, async (q) => {
      const scenario = await keepScenario(q);
      // Not tried yet: nothing to keep it on.
      expect((await q('select app.rehearsal_scenario($1, $2) as kept', [way, scenario]))[0]!.kept).toBe(false);
      await q("select app.answer_rehearsal($1, 'tried', null, null, null, '2027-03-10')", [way]);
      expect((await q('select app.rehearsal_scenario($1, $2) as kept', [way, scenario]))[0]!.kept).toBe(true);
      expect(await q('select answer, scenario_id from rehearsal_answer where way_id = $1', [way])).toEqual([{ answer: 'tried', scenario_id: scenario }]);
      // Kept once: a second scenario does not replace it.
      expect((await q('select app.rehearsal_scenario($1, $2) as kept', [way, await keepScenario(q)]))[0]!.kept).toBe(false);
      // Another organisation's scenario is never kept on it.
      await q("select app.answer_rehearsal($1, 'tried', null, null, null, '2027-03-10')", [sign]);
      expect((await q('select app.rehearsal_scenario($1, $2) as kept', [sign, OTHER.scenario]))[0]!.kept).toBe(false);
    });
  });

  it('keeps the answer when the scenario is removed: tried, with no scenario kept', async () => {
    await app.as(U.layla.id, ORG, async (q) => {
      const scenario = await keepScenario(q);
      await q("select app.answer_rehearsal($1, 'tried', null, null, null, '2027-03-10')", [way]);
      await q('select app.rehearsal_scenario($1, $2)', [way, scenario]);
      await q('delete from scenario where id = $1', [scenario]);
      expect(await q('select answer, scenario_id, answered_by from rehearsal_answer where way_id = $1', [way])).toEqual([{ answer: 'tried', scenario_id: null, answered_by: U.layla.id }]);
    });
  });

  it('refuses, by its key, a scenario of another project', async () => {
    await owner.query('begin');
    try {
      const refused = await owner
        .query(
          `insert into rehearsal_answer (id, org_id, project_id, rehearsal_id, sign_id, answer, scenario_id, answered_by, answered_on)
           values (app.uuidv7(), $1, $2, $3, $4, 'tried', $5, $6, '2027-03-10')`,
          [ORG, P, rehearsal, sign, OTHER.scenario, U.layla.id],
        )
        .then(() => null, (e: { code?: string }) => e.code);
      expect(refused).toBe('23503');
    } finally {
      await owner.query('rollback');
    }
  });
});

describe('readiness and the offer', () => {
  it('counts a rehearsal held only before work starts: QPP, under way, reads no rehearsal in its readiness', async () => {
    await app.as(U.layla.id, ORG, async (q) => {
      const evidence = (await q("select app.readiness_evidence($1, '2027-03-10') as e", [P]))[0]!.e as Record<string, unknown>;
      expect(evidence.rehearsal).toBeUndefined();
      expect((await q('select app.work_started($1) as yes', [P]))[0]!.yes).toBe(true);
    });
  });

  it('gives a project in Starting up with no task started whether a rehearsal is held, answered way by way', async () => {
    await app.as(U.layla.id, ORG, async (q) => {
      await q("update plan_task set status = 'not_started', percent_complete = 0 where project_id = $1", [P]);
      const held = async () => ((await q("select app.readiness_evidence($1, '2027-03-10') as e", [P]))[0]!.e as { rehearsal?: { held: boolean } }).rehearsal;
      expect(await held()).toEqual({ held: false });
      await q("select app.answer_rehearsal($1, 'tried', null, null, null, '2027-03-10')", [way]);
      expect(await held()).toEqual({ held: true });
    });
  });

  it('tells whether work started or a rehearsal is held only to someone who sees the project, never the other organisation', async () => {
    await app.as(U.layla.id, ORG, async (q) => {
      await q("select app.answer_rehearsal($1, 'tried', null, null, null, '2027-03-10')", [way]);
      const read = async () => (await q('select app.work_started($1) as started, app.rehearsal_held($1) as held', [P]))[0];
      expect(await read()).toEqual({ started: true, held: true });
      // The other organisation's project manager, in their own organisation and pointing at the demo's.
      for (const org of [OTHER.org, ORG]) {
        await q("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [OTHER.pm.id, org]);
        expect([org, await read()]).toEqual([org, { started: false, held: false }]);
      }
    });
  });
});

describe('What Deputy did for suggest_habit', () => {
  it('is read by the person who asked alone, the managers included', async () => {
    const action = await app.commitAs(U.layla.id, ORG, async (q) =>
      (
        await q(
          `insert into assistant_action (id, org_id, project_id, task, subject_type, subject_id, requested_by, status, kept, dropped, input_tokens, output_tokens, cache_read_tokens, cache_write_tokens)
           values (app.uuidv7(), $1, $2, 'suggest_habit', 'project', $2, $3, 'failed', 0, 0, 0, 0, 0, 0) returning id`,
          [ORG, P, U.layla.id],
        )
      )[0]!.id,
    );
    await app.as(U.layla.id, ORG, async (q) => expect(await count(q, 'select count(*) as n from assistant_action where id = $1', [action])).toBe(1));
    for (const u of [U.hana, U.maha, U.faris]) {
      await app.as(u.id, ORG, async (q) => expect([u.name, await count(q, 'select count(*) as n from assistant_action where id = $1', [action])]).toEqual([u.name, 0]));
    }
    await app.as(U.hana.id, ORG, async (q) => {
      expect(
        await attempt(
          q,
          `insert into assistant_action (id, org_id, project_id, task, subject_type, subject_id, requested_by, status, kept, dropped, input_tokens, output_tokens, cache_read_tokens, cache_write_tokens)
           values (app.uuidv7(), $1, $2, 'suggest_habit', 'project', $2, $3, 'failed', 0, 0, 0, 0, 0, 0)`,
          [ORG, P, U.layla.id],
        ),
      ).toBe('42501');
    });
  });
});
