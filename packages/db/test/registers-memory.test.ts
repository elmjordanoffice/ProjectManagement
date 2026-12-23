/**
 * Migration 0023 (docs/spaces-and-registers.md sections 11, 13 and 17; docs/architecture.md sections
 * 3.8, 3.8.1 and 4.1): the carry-over of the four Phase 1b plans, run on a fixture project in each
 * of the three states, and the confirmed rows, drafts and proposals (origin `plan`) it leaves; project
 * memory, the same words searched as every role, with Arabic folded; and readiness read from the
 * live registers, counts only. The plans and registers here are HAND-WRITTEN by the test, never
 * Deputy's work.
 */
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { roleUrl } from '../scripts/env';
import { Conn, DEMO, TEST_DB, U, prepareTestDatabase, type Query } from './harness';
import { FIXTURE, OBSERVER, TITLES, addObserver, insertRegisterFixture } from './registers-fixture';

let owner: pg.Client;
let app: Conn;

beforeAll(async () => {
  await prepareTestDatabase();
  owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
  await owner.connect();
  await addObserver(owner);
  await insertRegisterFixture(owner);
  app = await Conn.open('app');
}, 60_000);

afterAll(async () => {
  await app?.close();
  await owner?.end();
});

const LAYLA = U.layla.id;
const HANA = U.hana.id;

// The carry-over.

interface Fixture {
  project: string;
  ours: string;
  client: string;
  layla: string;
  yousef: string;
  salma: string;
  task: string;
  deliverable: string;
  obligation: string;
}

/** A small project of the demo organisation, with its parties, people, a task and two confirmed facts. */
async function fixtureProject(name: string, code: string): Promise<Fixture> {
  const f: Fixture = {
    project: randomUUID(),
    ours: randomUUID(),
    client: randomUUID(),
    layla: randomUUID(),
    yousef: randomUUID(),
    salma: randomUUID(),
    task: randomUUID(),
    deliverable: randomUUID(),
    obligation: randomUUID(),
  };
  const q = (text: string, params: unknown[]) => owner.query(text, params);
  await q('insert into project (id, org_id, name, code) values ($1, $2, $3, $4)', [f.project, DEMO.org, name, code]);
  await q("insert into party (id, org_id, project_id, name, kind) values ($1, $2, $3, 'Sarab Systems', 'internal')", [f.ours, DEMO.org, f.project]);
  await q("insert into party (id, org_id, project_id, name, kind) values ($1, $2, $3, 'Qamar Health Cluster', 'client')", [f.client, DEMO.org, f.project]);
  for (const [id, party, person] of [
    [f.layla, f.ours, 'Layla Haddad'],
    [f.yousef, f.ours, 'Yousef Karim'],
    [f.salma, f.client, 'Salma Rahman'],
  ]) {
    await q('insert into person (id, org_id, project_id, party_id, name) values ($1, $2, $3, $4, $5)', [id, DEMO.org, f.project, party, person]);
  }
  await q("insert into project_member (id, org_id, project_id, user_id, role, party_id, person_id) values (app.uuidv7(), $1, $2, $3, 'manager', $4, $5)", [
    DEMO.org,
    f.project,
    LAYLA,
    f.ours,
    f.layla,
  ]);
  await q("insert into plan_task (id, org_id, project_id, position, name, duration, created_by) values ($1, $2, $3, 0, 'Write the solution design document', 15, $4)", [
    f.task,
    DEMO.org,
    f.project,
    LAYLA,
  ]);
  await q(
    "insert into contract_item (id, org_id, project_id, kind, fields, origin, review_status, reviewed_at) values ($1, $2, $3, 'deliverable', $4, 'manual', 'confirmed', now())",
    [f.deliverable, DEMO.org, f.project, { title: 'Solution design document', description: null, dueDate: null, dueRule: '45 days after the Start Date' }],
  );
  await q(
    "insert into contract_item (id, org_id, project_id, kind, fields, origin, review_status, reviewed_at) values ($1, $2, $3, 'obligation', $4, 'manual', 'confirmed', now())",
    [f.obligation, DEMO.org, f.project, { owedBy: 'supplier', kind: 'report', description: 'Send the Client a written progress report', dueRule: null, recurrence: 'Every two weeks', noticeDays: null }],
  );
  return f;
}

const ref = (f: Fixture, kind: 'fact' | 'finding', id: string, label: string) => ({ kind, id: kind === 'fact' ? id : randomUUID(), label: label || f.project });
const entry = { origin: 'deputy', why: null, check: null };

/** The rows of each of the four plans, as a Phase 1b version held them. */
function rows(f: Fixture, edit: 'approved' | 'draft') {
  const risk = (id: string, risk: string, likelihood: string, owner: string, response: string) => ({
    id,
    cells: { risk, likelihood, impact: 'high', owner, response, trigger: 'No approval a month before the environment is due.' },
    ...entry,
    refs: [ref(f, 'fact', f.deliverable, 'Clause 3.1')],
  });
  const message = (id: string, what: string, frequency: string) => ({
    id,
    cells: { what, audience: 'Qamar Health Cluster', purpose: 'Progress and decisions needed.', frequency, channel: 'Email', owner: 'Yousef Karim' },
    ...entry,
    refs: [ref(f, 'fact', f.obligation, 'Clause 6.2')],
  });
  const person = (id: string, name: string, organisation: string, needs: string, influence: string, engagement: string) => ({
    id,
    cells: { name, organisation, role: '', needs, influence, engagement },
    origin: 'team',
    why: null,
    check: null,
    refs: [],
  });
  const approved = edit === 'approved';
  return {
    risks: {
      language: 'en',
      sections: {
        register: {
          block: 'table',
          rows: approved
            ? [
                risk('r-hosting', 'The production environment is late because hosting is not approved.', 'medium', 'Yousef Karim', 'Ask for the written approval now.'),
                risk('r-annex', 'Scope disputes because Annex A is missing.', 'medium', 'Layla Haddad', 'Ask the client for Annex A.'),
                risk('r-gone', 'A risk the draft removed.', 'low', 'Somebody Else', 'Watch it.'),
              ]
            : [
                // Changed: a new likelihood and response; unchanged: Annex A; removed: r-gone; added: r-new.
                risk('r-hosting', 'The production environment is late because hosting is not approved.', 'high', 'Yousef Karim', 'Escalate to the sponsor.'),
                risk('r-annex', 'Scope disputes because Annex A is missing.', 'medium', 'Layla Haddad', 'Ask the client for Annex A.'),
                risk('r-new', 'Testers are not trained in time.', 'medium', 'Layla Haddad', 'Train them in May.'),
              ],
        },
      },
    },
    communication: {
      language: 'en',
      sections: {
        plan: { block: 'table', rows: approved ? [message('m-report', 'Written progress report', 'Every two weeks')] : [message('m-report', 'Written progress report', 'Every week')] },
      },
    },
    stakeholders: {
      language: 'en',
      sections: {
        register: {
          block: 'table',
          rows: [
            person(f.salma, 'Salma Rahman', 'Qamar Health Cluster', approved ? 'A portal patients use.' : 'Changed only in the draft.', 'high', approved ? 'A short review every two weeks.' : ''),
            person('g-clinic', 'Qamar’s clinic staff', 'Qamar Health Cluster', '', 'medium', ''),
          ],
        },
      },
    },
    responsibilities: {
      language: 'en',
      sections: {
        matrix: {
          block: 'matrix',
          columns: [
            { id: 'c-layla', name: 'Layla Haddad', personId: f.layla },
            { id: 'c-yousef', name: 'Yousef Karim', personId: f.yousef },
            { id: 'c-salma', name: 'Salma Rahman', personId: f.salma },
          ],
          rows: [
            { id: 'x-design', activity: 'Solution design document', cells: approved ? { 'c-layla': 'A', 'c-yousef': 'R' } : { 'c-layla': 'A', 'c-yousef': 'A' }, ...entry, refs: [] },
            { id: 'x-task', activity: 'Write the solution design document', cells: approved ? { 'c-yousef': 'R', 'c-salma': 'C' } : { 'c-yousef': 'R' }, ...entry, refs: [] },
            { id: 'x-report', activity: 'Progress report every two weeks', cells: { 'c-layla': 'A' }, ...entry, refs: [] },
            ...(approved ? [] : [{ id: 'x-new', activity: 'Weekly plan review', cells: { 'c-layla': 'R' }, ...entry, refs: [] }]),
          ],
        },
      },
    },
  } as const;
}

type State = 'approved' | 'draft' | 'both';

/** The four plans of a fixture project, each in the given state. Returns each plan's versions. */
async function plansIn(f: Fixture, state: State) {
  const out: Record<string, { approved: string | null; draft: string | null }> = {};
  for (const kind of ['risks', 'communication', 'stakeholders', 'responsibilities'] as const) {
    const doc = (await owner.query("insert into plan_document (id, org_id, project_id, kind, created_by) values (app.uuidv7(), $1, $2, $3, $4) returning id", [DEMO.org, f.project, kind, LAYLA]))
      .rows[0].id as string;
    let approved: string | null = null;
    let draft: string | null = null;
    if (state !== 'draft') {
      approved = (
        await owner.query(
          `insert into plan_version (id, org_id, project_id, document_id, number, content, summary, status, created_by, approved_by, approved_at)
           values (app.uuidv7(), $1, $2, $3, 1, $4, '{}', 'approved', $5, $5, '2027-02-01T09:00:00Z') returning id`,
          [DEMO.org, f.project, doc, rows(f, 'approved')[kind], LAYLA],
        )
      ).rows[0].id;
    }
    if (state !== 'approved') {
      draft = (
        await owner.query(
          `insert into plan_version (id, org_id, project_id, document_id, number, content, summary, status, created_by)
           values (app.uuidv7(), $1, $2, $3, $4, $5, '{}', 'draft', $6) returning id`,
          [DEMO.org, f.project, doc, state === 'both' ? 2 : 1, state === 'both' ? rows(f, 'draft')[kind] : rows(f, 'approved')[kind], HANA],
        )
      ).rows[0].id;
    }
    await owner.query('update plan_document set current_version_id = $1, approved_version_id = $2 where id = $3', [draft ?? approved, approved, doc]);
    out[kind] = { approved, draft };
  }
  return out;
}

const carry = async (project: string) => Number((await owner.query('select app.carry_over_plans($1) as n', [project])).rows[0].n);
const select = async <T = Record<string, unknown>>(text: string, params: unknown[]) => (await owner.query(text, params)).rows as T[];

describe('the step 3b carry-over of the four Phase 1b plans', () => {
  it('approved, with no open draft: each row of the approved version becomes a confirmed row, keeping its sources and where it came from', async () => {
    const f = await fixtureProject('Carry-over, approved', 'FXA');
    const v = await plansIn(f, 'approved');
    expect(await carry(f.project)).toBeGreaterThan(0);
    const risks = await select<{ number: number; title: string; state: string; origin: string; origin_plan_version_id: string; origin_plan_row: string; owner_person_id: string | null; fields: Record<string, unknown>; refs: unknown[] }>(
      "select number, title, state, origin, origin_plan_version_id, origin_plan_row, owner_person_id, fields, refs from register_entry where project_id = $1 and kind = 'risk' order by number",
      [f.project],
    );
    expect(risks.map((r) => [r.number, r.state, r.origin, r.origin_plan_version_id, r.origin_plan_row])).toEqual([
      [1, 'confirmed', 'plan', v.risks!.approved, 'r-hosting'],
      [2, 'confirmed', 'plan', v.risks!.approved, 'r-annex'],
      [3, 'confirmed', 'plan', v.risks!.approved, 'r-gone'],
    ]);
    // Ratings stay three-level until rated again; owners map by name, to no one when nobody of our side has it.
    expect(risks[0]!.fields).toEqual({ likelihood: 'medium', impact: 'high', cause: null, effect: null, response: 'Ask for the written approval now.', earlySign: 'No approval a month before the environment is due.' });
    expect(risks.map((r) => r.owner_person_id)).toEqual([f.yousef, f.layla, null]);
    expect(risks[0]!.refs).toEqual([{ kind: 'fact', id: f.deliverable, label: 'Clause 3.1' }]);

    // The matrix's people map by person id; an activity becomes a deliverable or a task only when its title matches exactly.
    const letters = await select<{ subject_kind: string; deliverable_fact_id: string | null; task_id: string | null; activity: string | null; person_id: string; letter: string; state: string }>(
      'select subject_kind, deliverable_fact_id, task_id, activity, person_id, letter, state from raci_assignment where project_id = $1 order by origin_plan_row, letter',
      [f.project],
    );
    expect(letters).toEqual([
      { subject_kind: 'deliverable', deliverable_fact_id: f.deliverable, task_id: null, activity: null, person_id: f.layla, letter: 'A', state: 'confirmed' },
      { subject_kind: 'deliverable', deliverable_fact_id: f.deliverable, task_id: null, activity: null, person_id: f.yousef, letter: 'R', state: 'confirmed' },
      { subject_kind: 'activity', deliverable_fact_id: null, task_id: null, activity: 'Progress report every two weeks', person_id: f.layla, letter: 'A', state: 'confirmed' },
      { subject_kind: 'task', deliverable_fact_id: null, task_id: f.task, activity: null, person_id: f.salma, letter: 'C', state: 'confirmed' },
      { subject_kind: 'task', deliverable_fact_id: null, task_id: f.task, activity: null, person_id: f.yousef, letter: 'R', state: 'confirmed' },
    ]);

    // Messages: the audience as a party, the owner as a person, the obligation it cites.
    const messages = await select('select what, audience_party_id, frequency, owner_person_id, obligation_fact_id, state from communication_item where project_id = $1', [f.project]);
    expect(messages).toEqual([{ what: 'Written progress report', audience_party_id: f.client, frequency: 'Every two weeks', owner_person_id: f.yousef, obligation_fact_id: f.obligation, state: 'confirmed' }]);

    // Stakeholders: a person and a named group; an approved row's needs and engagement become its first assessment.
    const people = await select<{ id: string; person_id: string | null; group_name: string | null; influence: string; state: string }>(
      'select id, person_id, group_name, influence, state from stakeholder where project_id = $1 order by group_name nulls first',
      [f.project],
    );
    expect(people.map((s) => [s.person_id, s.group_name, s.influence, s.state])).toEqual([
      [f.salma, null, 'high', 'confirmed'],
      [null, 'Qamar’s clinic staff', 'medium', 'confirmed'],
    ]);
    expect(await select('select stakeholder_id, attitude, needs, approach, origin_plan_version_id from stakeholder_assessment where project_id = $1', [f.project])).toEqual([
      { stakeholder_id: people[0]!.id, attitude: 'unknown', needs: 'A portal patients use.', approach: 'A short review every two weeks.', origin_plan_version_id: v.stakeholders!.approved },
    ]);
    expect(await select('select count(*)::int as n from register_proposal where project_id = $1', [f.project])).toEqual([{ n: 0 }]);
  });

  it('a draft, never approved: each row becomes a draft, with no number and no assessment', async () => {
    const f = await fixtureProject('Carry-over, draft', 'FXD');
    const v = await plansIn(f, 'draft');
    await carry(f.project);
    const states = await select<{ t: string; state: string; n: number }>(
      `select 'entry' as t, state::text, count(*)::int as n from register_entry where project_id = $1 group by state
       union all select 'letter', state::text, count(*)::int from raci_assignment where project_id = $1 group by state
       union all select 'message', state::text, count(*)::int from communication_item where project_id = $1 group by state
       union all select 'stakeholder', state::text, count(*)::int from stakeholder where project_id = $1 group by state order by 1`,
      [f.project],
    );
    expect(states).toEqual([
      { t: 'entry', state: 'draft', n: 3 },
      { t: 'letter', state: 'draft', n: 5 },
      { t: 'message', state: 'draft', n: 1 },
      { t: 'stakeholder', state: 'draft', n: 2 },
    ]);
    expect(await select('select count(*)::int as n from register_entry where project_id = $1 and number is not null', [f.project])).toEqual([{ n: 0 }]);
    expect(await select('select count(*)::int as n from stakeholder_assessment where project_id = $1', [f.project])).toEqual([{ n: 0 }]);
    expect(await select('select distinct origin_plan_version_id from register_entry where project_id = $1', [f.project])).toEqual([{ origin_plan_version_id: v.risks!.draft }]);
  });

  it('approved, with an open draft: the confirmed register is exactly the approved plan, and every unapproved edit waits as a draft or a proposal', async () => {
    const f = await fixtureProject('Carry-over, both', 'FXB');
    const v = await plansIn(f, 'both');
    const before = await select('select id, content, version from plan_version where project_id = $1 order by id', [f.project]);
    await carry(f.project);

    const risks = await select<{ id: string; title: string; state: string; origin_plan_row: string }>(
      "select id, title, state, origin_plan_row from register_entry where project_id = $1 and kind = 'risk' order by state, origin_plan_row",
      [f.project],
    );
    expect(risks.map((r) => [r.state, r.origin_plan_row])).toEqual([
      ['draft', 'r-new'],
      ['confirmed', 'r-annex'],
      ['confirmed', 'r-gone'],
      ['confirmed', 'r-hosting'],
    ]);
    const byRow = new Map(risks.map((r) => [r.origin_plan_row, r.id]));
    const proposals = await select<{ subject_table: string; subject_id: string; action: string; changes: Record<string, unknown> | null; origin: string; origin_plan_version_id: string; read_version: number; reason: string | null }>(
      'select subject_table, subject_id, action, changes, origin, origin_plan_version_id, read_version, reason from register_proposal where project_id = $1 order by subject_table, action',
      [f.project],
    );
    const risky = proposals.filter((p) => p.subject_table === 'register_entry');
    // The changed row proposes only what differs; the removed row proposes setting its entry aside; the unchanged row adds nothing.
    expect(risky).toEqual([
      {
        subject_table: 'register_entry',
        subject_id: byRow.get('r-hosting'),
        action: 'change',
        changes: {
          fields: { likelihood: 'high', impact: 'high', cause: null, effect: null, response: 'Escalate to the sponsor.', earlySign: 'No approval a month before the environment is due.' },
        },
        origin: 'plan',
        origin_plan_version_id: v.risks!.draft,
        read_version: 1,
        reason: null,
      },
      { subject_table: 'register_entry', subject_id: byRow.get('r-gone'), action: 'set_aside', changes: null, origin: 'plan', origin_plan_version_id: v.risks!.draft, read_version: 1, reason: null },
    ]);
    expect(proposals.filter((p) => p.subject_table === 'communication_item').map((p) => p.changes)).toEqual([{ frequency: 'Every week' }]);
    // A changed letter is a proposal, an added one a draft, a removed one a proposal to set it aside.
    expect(proposals.filter((p) => p.subject_table === 'raci_assignment').map((p) => [p.action, p.changes])).toEqual([
      ['change', { letter: 'A' }],
      ['set_aside', null],
    ]);
    expect(await select("select activity, letter from raci_assignment where project_id = $1 and state = 'draft'", [f.project])).toEqual([{ activity: 'Weekly plan review', letter: 'R' }]);
    // The stakeholder rows did not change in what a proposal carries; the draft's text is never an assessment.
    expect(proposals.filter((p) => p.subject_table === 'stakeholder')).toEqual([]);
    expect(await select('select needs from stakeholder_assessment where project_id = $1', [f.project])).toEqual([{ needs: 'A portal patients use.' }]);

    // A proposal from the carry-over is applied as any other, at the version it read.
    await app.as(LAYLA, DEMO.org, async (q) => {
      const p = (await q("select id from register_proposal where project_id = $1 and subject_table = 'communication_item'", [f.project]))[0]!.id as string;
      expect((await q("select app.apply_proposal($1, null, '2027-03-10') as r", [p]))[0]!.r).toBe('applied');
      expect((await q('select frequency from communication_item where project_id = $1', [f.project]))[0]!.frequency).toBe('Every week');
    });

    // No version changes, and carrying over again adds nothing.
    expect(await select('select id, content, version from plan_version where project_id = $1 order by id', [f.project])).toEqual(before);
    expect(await carry(f.project)).toBe(0);
  });
});

// Project memory.

const find = async (q: Query, words: string) =>
  (await q('select kind, id, title, state, sub from app.search_memory($1, $2)', [DEMO.project, words])) as { kind: string; id: string; title: string; state: string | null; sub: string | null }[];

describe('project memory', () => {
  it('runs as the caller, so each role finds only what it may read', async () => {
    const annex = TITLES.annexA;
    // The managers find the risk, the passages and the reading's issue.
    for (const who of [LAYLA, HANA]) {
      await app.as(who, DEMO.org, async (q) => {
        const hits = await find(q, 'Annex');
        expect(hits.some((h) => h.kind === 'entry' && h.title === annex)).toBe(true);
        expect(hits.some((h) => h.kind === 'passage')).toBe(true);
      });
    }
    // Yousef neither owns it nor is named in it; the sponsor reads every confirmed entry.
    await app.as(U.yousef.id, DEMO.org, async (q) => {
      const hits = await find(q, 'Annex');
      expect(hits.some((h) => h.title === annex)).toBe(false);
      expect(hits.some((h) => h.kind === 'finding' || h.kind === 'change_request')).toBe(false);
      expect((await find(q, 'hosting')).filter((h) => h.kind === 'entry').map((h) => h.title)).toContain(TITLES.hosting);
    });
    await app.as(U.omar.id, DEMO.org, async (q) => {
      expect((await find(q, 'Annex')).some((h) => h.title === annex)).toBe(true);
    });
    // Client and vendor representatives, the observer and leaders without a project role find no entry, decision or stakeholder.
    for (const who of [U.salma.id, U.rami.id, OBSERVER.id, U.faris.id]) {
      await app.as(who, DEMO.org, async (q) => {
        for (const words of ['Annex', 'hosting', 'Salma', 'trainers']) {
          expect((await find(q, words)).filter((h) => ['entry', 'decision', 'stakeholder', 'change_request', 'finding'].includes(h.kind))).toEqual([]);
        }
      });
    }
  });

  it('finds drafts for the managers alone, and never a row set aside', async () => {
    await app.as(LAYLA, DEMO.org, async (q) => {
      expect((await find(q, 'testers')).find((h) => h.id === FIXTURE.draftAssumption)).toMatchObject({ state: 'draft', sub: 'assumption' });
      expect((await find(q, 'again')).some((h) => h.id === FIXTURE.setAside)).toBe(false);
    });
    await app.as(U.omar.id, DEMO.org, async (q) => {
      expect((await find(q, 'testers')).some((h) => h.id === FIXTURE.draftAssumption)).toBe(false);
    });
  });

  it('finds stakeholders for the managers and the sponsor only, by name, never by an assessment', async () => {
    for (const who of [LAYLA, U.omar.id]) {
      await app.as(who, DEMO.org, async (q) => {
        expect((await find(q, 'Salma')).filter((h) => h.kind === 'stakeholder').map((h) => h.id)).toEqual([FIXTURE.stakeholder('salma')]);
        // The words of the assessment are not searched, even by the managers who write them.
        expect((await find(q, 'Early sight')).filter((h) => h.kind === 'stakeholder')).toEqual([]);
      });
    }
    await app.as(U.yousef.id, DEMO.org, async (q) => {
      expect((await find(q, 'Salma')).filter((h) => h.kind === 'stakeholder')).toEqual([]);
    });
  });

  it('folds Arabic: a decision is found with «الاشعار», typed without the hamza, and «الاستضافه»', async () => {
    await app.as(LAYLA, DEMO.org, async (q) => {
      await q(
        `insert into decision (id, org_id, project_id, kind, question, context, involved_person_ids, options, raised_on, created_by)
         values (app.uuidv7(), $1, $2, 'general', 'من يرسل الإشعار إلى شركة الاستضافة؟', 'الموافقة الكتابية على الاستضافة لم تصل بعد.', '{}', '[]', '2027-03-10', $3)`,
        [DEMO.org, DEMO.project, LAYLA],
      );
      for (const words of ['الاشعار', 'الاستضافه', 'إشعار', 'استضافة']) {
        expect((await find(q, words)).filter((h) => h.kind === 'decision').map((h) => h.title), words).toEqual(['من يرسل الإشعار إلى شركة الاستضافة؟']);
      }
      // A broken plural shares no stem: the limit the design states.
      expect((await find(q, 'مواعيد')).filter((h) => h.kind === 'decision')).toEqual([]);
    });
    // Rami finds no decision.
    await app.as(U.rami.id, DEMO.org, async (q) => {
      expect((await find(q, 'الاستضافه')).filter((h) => h.kind === 'decision')).toEqual([]);
    });
  });

  it('finds nothing for nothing searchable', async () => {
    await app.as(LAYLA, DEMO.org, async (q) => {
      expect(await find(q, 'the')).toEqual([]);
      expect(await find(q, '  ')).toEqual([]);
    });
  });
});

// Readiness.

describe('readiness read from the live registers', () => {
  const evidence = async (q: Query, today: string) => ((await q('select app.readiness_evidence($1, $2) as e', [DEMO.project, today]))[0]!.e as { registers: Record<string, number> } | null);

  it('counts confirmed rows only, on the project’s date, and gives the same counts to everyone who sees readiness', async () => {
    const counts = await app.as(LAYLA, DEMO.org, (q) => evidence(q, '2027-03-10'));
    expect(counts!.registers).toEqual({
      partiesWithoutStakeholder: 0,
      deliverables: 0,
      deliverablesWithoutOneAccountable: 0,
      risks: 5,
      openRisksWithoutOwnerOrResponse: 0,
      openRisksWithoutReviewDate: 0,
      openRisksPastReview: 0,
      partiesNotReached: 1,
      decisionsDecided: 1,
      decisionsOpenPastDate: 0,
      changes: 0,
      changesSent: 0,
      requestsOpenPastDate: 0,
      requestsOpenWithoutDate: 0,
    });
    // Later: the risks' review date and the request's assessment date have passed, and the open decision is past its date, as are the
    // seed's two questions to the sponsor (step 3c), needed by 15 and 24 March.
    const later = await app.as(U.noura.id, DEMO.org, (q) => evidence(q, '2027-03-25'));
    expect(later!.registers).toMatchObject({ openRisksPastReview: 5, decisionsOpenPastDate: 3, requestsOpenPastDate: 1 });
    // The observer sees the same counts, never a row; the client sees no readiness.
    expect((await app.as(OBSERVER.id, DEMO.org, (q) => evidence(q, '2027-03-10')))!.registers).toEqual(counts!.registers);
    expect(await app.as(U.salma.id, DEMO.org, (q) => evidence(q, '2027-03-10'))).toBeNull();
    // The draft assumption and the risk set aside count nowhere.
    expect(JSON.stringify(counts)).not.toContain(TITLES.testers);
  });
});
