/**
 * The registers (migration 0021, docs/spaces-and-registers.md sections 5, 6 and 16, docs/architecture.md
 * sections 3.8 and 4.1): who reads and writes each table, role by role; drafts and proposals reaching
 * the managers only; a team member reading the entries they own or are named in, the whole
 * responsibility matrix and the quality checks where they hold R or A, and no stakeholder row; the
 * sponsor reading stakeholders only through app.shared_stakeholders; the owner's one tap; one record
 * seen through the risk register and the RAID log; proposals applied only at the version they read;
 * links that show only with both ends; the check-in behind an issue; the versions of the plans drawn
 * from the registers; the numbers, the states, the audit trail and isolation from another organisation.
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ENTRY_STATUSES, GAP_CHECKS, PROPOSABLE_COLUMNS, REGISTER_KINDS, REGISTER_ORIGINS, REGISTER_STATES, REGISTER_TABLES as DOMAIN_TABLES } from '@almodeer/domain';
import { roleUrl } from '../scripts/env';
import { planId } from '../seed/plan';
import { Conn, DEMO, OTHER, TEST_DB, U, prepareTestDatabase, type Query } from './harness';
import { FIXTURE, OBSERVER, REGISTER_TABLES, REGISTER_VIEWS, SEEDED, TITLES, addObserver, insertRegisterFixture } from './registers-fixture';

let app: Conn;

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

const TODAY = '2027-03-10';
const P = DEMO.people;
const count = async (q: Query, text: string, params?: unknown[]) => Number((await q(text, params))[0]!.n);
const actAs = (q: Query, userId: string) => q("select set_config('app.user_id', $1, true)", [userId]);
const rows = (q: Query, table: string) => count(q, `select count(*) as n from ${table}`);

/** Runs each statement in a savepoint, so one refusal does not abort the rest of the test's transaction. */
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

/** Everyone in the organisation who reads no register row: the client and vendor representatives, the observer, and the leaders without a project role. */
const NO_READERS = [
  ['Salma Rahman (client representative)', U.salma.id],
  ['Rami Aoun (vendor representative)', U.rami.id],
  ['the observer', OBSERVER.id],
  ['Faris Nasser (owner, no project role)', U.faris.id],
  ['Maha Qasim (admin, no project role)', U.maha.id],
  ['Noura Al-Faisal (portfolio lead, no project role)', U.noura.id],
] as const;

/** What the managers read of each table: every row, drafts and rows set aside included. */
const EVERY_ROW: Record<(typeof REGISTER_TABLES)[number], number> = {
  register_entry: 17,
  stakeholder: 11,
  stakeholder_assessment: 1,
  raci_assignment: 24,
  communication_item: 4,
  quality_check: 2,
  register_proposal: 1,
  budget_line: 7,
  cost_import: 0,
  cost_entry: 3,
  change_request: 1,
  // The fixture's two, the seed's decided one and, from step 3c, its two questions to the sponsor.
  decision: 5,
  record_link: 2,
  gap_check_answer: 1,
};

const entryTitles = (q: Query) => q('select title from register_entry order by title').then((r) => r.map((x) => x.title as string));

describe('who reads the registers', () => {
  it('the project manager and co-manager read every row of every register table, drafts and rows set aside included', async () => {
    for (const user of [U.layla, U.hana]) {
      await app.as(user.id, DEMO.org, async (q) => {
        for (const [table, n] of Object.entries(EVERY_ROW)) expect([user.name, table, await rows(q, table)]).toEqual([user.name, table, n]);
        expect(await count(q, "select count(*) as n from register_entry where state = 'draft'")).toBe(1);
        expect(await count(q, "select count(*) as n from register_entry where state = 'set_aside'")).toBe(1);
      });
    }
  });

  it('Yousef Karim, a team member, reads the confirmed entries they own or are named in, and no draft, no row set aside, no proposal', async () => {
    await app.as(U.yousef.id, DEMO.org, async (q) => {
      expect(await entryTitles(q)).toEqual([
        'A single review workshop settles comments faster.',
        'The interface specification of the hospital information system.',
        TITLES.hosting,
      ]);
      expect(await entryTitles(q)).not.toContain(TITLES.annexA);
      expect(await rows(q, 'register_proposal')).toBe(0);
      expect(await q("select id from risk_register")).toEqual([{ id: FIXTURE.risk('hosting') }]);
      expect((await q('select id from raid_log order by id')).map((r) => r.id)).toEqual([FIXTURE.dependencyInterface, FIXTURE.risk('hosting')].sort());
    });
  });

  it('the sponsor reads every confirmed entry, read-only, and nothing waiting for the managers', async () => {
    await app.as(U.omar.id, DEMO.org, async (q) => {
      expect(await rows(q, 'register_entry')).toBe(15);
      expect(await count(q, "select count(*) as n from register_entry where state <> 'confirmed'")).toBe(0);
      expect(await rows(q, 'risk_register')).toBe(5);
      expect(await rows(q, 'raid_log')).toBe(12);
      expect(await rows(q, 'register_proposal')).toBe(0);
      expect(await q('update register_entry set title = $1 returning id', ['Renamed'])).toEqual([]);
    });
  });

  it('client and vendor representatives, the observer and the leaders without a project role read no register row, budget line or figure', async () => {
    for (const [who, id] of NO_READERS) {
      await app.as(id, DEMO.org, async (q) => {
        for (const table of [...REGISTER_TABLES, ...REGISTER_VIEWS]) expect([who, table, await rows(q, table)]).toEqual([who, table, 0]);
        expect([who, await q('select * from app.shared_stakeholders($1)', [DEMO.project])]).toEqual([who, []]);
      });
    }
  });

  it('team members and the sponsor read every confirmed letter of the responsibility matrix; nobody else reads any', async () => {
    for (const user of [U.yousef, U.omar]) {
      await app.as(user.id, DEMO.org, async (q) => {
        expect([user.name, await rows(q, 'raci_assignment')]).toEqual([user.name, 24]);
      });
    }
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await q(
        `insert into raci_assignment (id, org_id, project_id, subject_kind, activity, person_id, letter, origin, why, created_by)
         values (app.uuidv7(), $1, $2, 'activity', 'Weekly risk review', $3, 'R', 'deputy', 'A draft letter.', $4)`,
        [DEMO.org, DEMO.project, P.yousef, U.layla.id],
      );
      expect(await rows(q, 'raci_assignment')).toBe(25);
      await actAs(q, U.yousef.id);
      expect(await rows(q, 'raci_assignment')).toBe(24);
    });
  });

  it('stakeholder rows and assessments are the managers’; the sponsor reads the confirmed rows through app.shared_stakeholders, without our side’s ratings or any assessment', async () => {
    await app.as(U.yousef.id, DEMO.org, async (q) => {
      expect(await rows(q, 'stakeholder')).toBe(0);
      expect(await rows(q, 'stakeholder_assessment')).toBe(0);
      expect(await q('select * from app.shared_stakeholders($1)', [DEMO.project])).toEqual([]);
    });
    await app.as(U.omar.id, DEMO.org, async (q) => {
      expect(await rows(q, 'stakeholder')).toBe(0);
      expect(await rows(q, 'stakeholder_assessment')).toBe(0);
      const shared = await q('select * from app.shared_stakeholders($1)', [DEMO.project]);
      expect(shared).toHaveLength(10);
      expect(shared.find((s) => s.name === 'Salma Rahman')).toMatchObject({ our_side: false, influence: 'high', interest: 'high', relationship_owner_name: 'Layla Haddad' });
      expect(shared.find((s) => s.name === 'Rami Aoun')).toMatchObject({ our_side: false, influence: 'medium', interest: 'high' });
      // A manager rated Omar; the rating of a colleague stays with the managers.
      expect(shared.find((s) => s.name === 'Omar Saleh')).toMatchObject({ our_side: true, influence: null, interest: null });
      expect(shared.filter((s) => s.our_side).every((s) => s.influence === null && s.interest === null)).toBe(true);
      // The draft group is not shared, and no column carries an assessment.
      expect(shared.map((s) => s.name)).not.toContain('Qamar’s clinic staff');
      expect(Object.keys(shared[0]!).sort()).toEqual(
        ['group_name', 'id', 'influence', 'interest', 'name', 'origin', 'our_side', 'party_id', 'party_name', 'person_id', 'relationship_owner_id', 'relationship_owner_name', 'role', 'version'].sort(),
      );
    });
    for (const user of [U.layla, U.hana]) {
      await app.as(user.id, DEMO.org, async (q) => {
        expect(await q('select * from app.shared_stakeholders($1)', [DEMO.project])).toEqual([]);
        expect((await q('select influence, interest from stakeholder where id = $1', [FIXTURE.stakeholder('omar')]))[0]).toEqual({ influence: 'high', interest: 'medium' });
      });
    }
  });

  it('communication items reach a team member only when they own them or are named in them, and the sponsor in full', async () => {
    await app.as(U.yousef.id, DEMO.org, async (q) => {
      expect(await q('select what from communication_item')).toEqual([{ what: 'Team stand-up' }]);
    });
    await app.as(U.omar.id, DEMO.org, async (q) => {
      expect(await rows(q, 'communication_item')).toBe(4);
    });
  });

  it('quality checks reach a team member only for the subjects where they hold R or A; only the managers record them', async () => {
    await app.as(U.yousef.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      expect(await q('select id from quality_check')).toEqual([{ id: FIXTURE.checkDesign }]);
      expect(await q("update quality_check set status = 'passed', checked_on = $1 returning id", [TODAY])).toEqual([]);
      await actAs(q, U.omar.id);
      expect(await rows(q, 'quality_check')).toBe(2);
      await actAs(q, U.layla.id);
      // Yousef is made accountable for the training materials: their check then reaches them.
      await q(
        `insert into raci_assignment (id, org_id, project_id, subject_kind, deliverable_fact_id, deliverable_fact_key, deliverable_fact_hash, deliverable_fact_label,
           person_id, letter, state, origin, created_by)
         select app.uuidv7(), org_id, project_id, 'deliverable', deliverable_fact_id, deliverable_fact_key, deliverable_fact_hash, deliverable_fact_label, $2, 'A', 'confirmed', 'manager', $3
         from quality_check where id = $1`,
        [FIXTURE.checkTraining, P.yousef, U.layla.id],
      );
      const recorded = await q("update quality_check set status = 'passed', checked_on = $2 where id = $1 returning checked_by", [FIXTURE.checkTraining, TODAY]);
      expect(recorded).toEqual([{ checked_by: U.layla.id }]);
      await actAs(q, U.yousef.id);
      expect(await rows(q, 'quality_check')).toBe(2);
    });
  });

  it('budget lines, finance imports and costs are the managers’ alone, and no cost names a person', async () => {
    for (const user of [U.yousef, U.omar]) {
      await app.as(user.id, DEMO.org, async (q) => {
        for (const table of ['budget_line', 'cost_import', 'cost_entry']) expect([user.name, table, await rows(q, table)]).toEqual([user.name, table, 0]);
      });
    }
    await app.as(U.layla.id, DEMO.org, async (q) => {
      expect(await count(q, 'select sum(amount_minor) as n from cost_entry')).toBe(40_650_000);
      expect(await count(q, 'select sum(planned_minor) as n from budget_line')).toBe(360_000_000);
      const columns = (await q("select column_name from information_schema.columns where table_name in ('cost_entry', 'budget_line', 'cost_import')")).map((r) => r.column_name as string);
      expect(columns.filter((c) => /person|user|owner|employee|staff/.test(c))).toEqual([]);
    });
  });

  it('decisions reach a team member or the sponsor only when they involve them, and never one on a client request; change requests and gap checks are the managers’', async () => {
    await app.as(U.yousef.id, DEMO.org, async (q) => {
      expect(await q('select question from decision')).toEqual([{ question: 'How do we run the client’s design review?' }]);
      expect(await rows(q, 'change_request')).toBe(0);
      expect(await rows(q, 'gap_check_answer')).toBe(0);
    });
    await app.as(U.omar.id, DEMO.org, async (q) => {
      expect(await q('select id from decision where addressed_to_person_id is null')).toEqual([{ id: FIXTURE.sponsorDecision }]);
      expect(await rows(q, 'change_request')).toBe(0);
      expect(await rows(q, 'gap_check_answer')).toBe(0);
    });
  });

  it('a task’s history gives a team member the plan’s own events and their own check-ins, never a draft letter, a quality check, a decision or someone else’s check-in', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const task = planId('sdd');
      // On Yousef's task: a change to the plan, Dana assigned and her check-in recorded by the project
      // manager, Deputy's draft letter, a draft quality check and a decision Yousef is not involved in.
      await q("update plan_task set notes = 'Section 5 next.', version = version + 1 where id = $1", [task]);
      await q('insert into task_assignment (id, org_id, project_id, task_id, person_id) values (app.uuidv7(), $1, $2, $3, $4)', [DEMO.org, DEMO.project, task, P.dana]);
      await q("select app.check_in($1, $2, 'at_risk', null, null, null, $3)", [task, P.dana, TODAY]);
      await q(
        `insert into raci_assignment (id, org_id, project_id, subject_kind, task_id, person_id, letter, why, state, origin, created_by)
         values (app.uuidv7(), $1, $2, 'task', $3, $4, 'A', 'Dana designs the screens.', 'draft', 'deputy', $5)`,
        [DEMO.org, DEMO.project, task, P.dana, U.layla.id],
      );
      await q(
        `insert into quality_check (id, org_id, project_id, subject_kind, task_id, check_text, state, origin, created_by)
         values (app.uuidv7(), $1, $2, 'task', $3, 'The client signs off every section.', 'draft', 'manager', $4)`,
        [DEMO.org, DEMO.project, task, U.layla.id],
      );
      await q(
        `insert into decision (id, org_id, project_id, kind, question, task_id, involved_person_ids, options, raised_on, created_by)
         values (app.uuidv7(), $1, $2, 'general', 'Who reviews section 5?', $3, $4, '[]', $5, $6)`,
        [DEMO.org, DEMO.project, task, [P.dana], TODAY, U.layla.id],
      );
      const actions = async () => (await q('select action, details from app.task_history($1)', [task])) as { action: string; details: { person?: string } }[];
      // The managers read every event on the task.
      expect(new Set((await actions()).map((e) => e.action.split('.')[0]))).toEqual(
        new Set(['plan_task', 'task_assignment', 'commitment', 'raci_assignment', 'quality_check', 'decision']),
      );
      await actAs(q, U.yousef.id);
      await q("select app.check_in($1, $2, 'likely', null, null, null, $3)", [task, P.yousef, TODAY]);
      const history = await actions();
      expect(new Set(history.map((e) => e.action.split('.')[0]))).toEqual(new Set(['plan_task', 'task_assignment', 'commitment']));
      expect(history.filter((e) => e.action === 'commitment.check_in').map((e) => e.details.person)).toEqual([P.yousef]);
      // Yousef reads none of those rows himself either.
      expect(await count(q, "select count(*) as n from raci_assignment where state = 'draft'")).toBe(0);
      expect(await count(q, 'select count(*) as n from quality_check where task_id = $1', [task])).toBe(0);
      expect(await count(q, 'select count(*) as n from decision where task_id = $1', [task])).toBe(0);
    });
  });

  it('a link shows only to someone who reads both of its ends', async () => {
    await app.as(U.yousef.id, DEMO.org, async (q) => {
      expect(await q('select id from record_link')).toEqual([{ id: FIXTURE.linkHosting }]);
    });
    await app.as(U.omar.id, DEMO.org, async (q) => {
      expect(await rows(q, 'record_link')).toBe(2);
    });
  });
});

describe('the check-in behind an issue', () => {
  it('no one reads the column through the app role; the managers and the person whose check-in it is read it through app.entry_checkin_source', async () => {
    for (const user of [U.layla, U.yousef, U.omar]) {
      await expect(app.as(user.id, DEMO.org, (q) => q('select source_checkin_id from register_entry'))).rejects.toThrow(/permission denied/);
      await expect(app.as(user.id, DEMO.org, (q) => q('select * from register_entry'))).rejects.toThrow(/permission denied/);
    }
    for (const user of [U.layla, U.hana]) {
      await app.as(user.id, DEMO.org, async (q) => {
        expect(await q('select checkin_id, confidence from app.entry_checkin_source($1)', [FIXTURE.issue])).toEqual([{ checkin_id: SEEDED.danaCheckin, confidence: 'at_risk' }]);
      });
    }
    // The sponsor reads the issue, and neither the check-in nor its words.
    await app.as(U.omar.id, DEMO.org, async (q) => {
      expect(await q('select title from register_entry where id = $1', [FIXTURE.issue])).toEqual([{ title: TITLES.bookingFlow }]);
      expect(await q('select * from app.entry_checkin_source($1)', [FIXTURE.issue])).toEqual([]);
    });
  });

  it('an issue drafted from Yousef’s own check-in gives Yousef its source once it is confirmed, and gives the sponsor nothing', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      const own = (await q("select id from commitment_checkin where task_id = $1 and checked_on = '2027-03-02'", [planId('sdd')]))[0]!.id as string;
      const [issue] = await q(
        `insert into register_entry (id, org_id, project_id, kind, title, owner_person_id, status, raised_on, fields, origin, source_checkin_id, created_by)
         values (app.uuidv7(), $1, $2, 'issue', 'Section 5 of the design waits on the interface specification.', $3, 'open', $4, '{}', 'checkin', $5, $6) returning id`,
        [DEMO.org, DEMO.project, P.yousef, TODAY, own, U.layla.id],
      );
      await actAs(q, U.yousef.id);
      expect(await q('select * from app.entry_checkin_source($1)', [issue!.id])).toEqual([]);
      await actAs(q, U.layla.id);
      await q("update register_entry set state = 'confirmed' where id = $1", [issue!.id]);
      await actAs(q, U.yousef.id);
      expect((await q('select checkin_id from app.entry_checkin_source($1)', [issue!.id]))).toEqual([{ checkin_id: own }]);
      await actAs(q, U.omar.id);
      expect(await q('select title from register_entry where id = $1', [issue!.id])).toHaveLength(1);
      expect(await q('select * from app.entry_checkin_source($1)', [issue!.id])).toEqual([]);
    });
  });

  it('only an issue drafted from a check-in keeps one', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await expect(
        q(
          `insert into register_entry (id, org_id, project_id, kind, title, status, raised_on, fields, origin, source_checkin_id, created_by)
           values (app.uuidv7(), $1, $2, 'issue', 'An issue', 'open', $3, '{}', 'manager', $4, $5)`,
          [DEMO.org, DEMO.project, TODAY, SEEDED.danaCheckin, U.layla.id],
        ),
      ).rejects.toThrow(/check constraint/);
    });
  });
});

describe('who writes', () => {
  const newRisk = (q: Query, state: 'draft' | 'confirmed', by: string, owner: string | null = P.yousef) =>
    q(
      `insert into register_entry (id, org_id, project_id, kind, title, owner_person_id, status, raised_on, fields, state, origin, created_by)
       values (app.uuidv7(), $1, $2, 'risk', 'Testers are not trained in time.', $3, 'open', $4, '{}', $5, 'manager', $6) returning id, number, confirmed_by`,
      [DEMO.org, DEMO.project, owner, TODAY, state, by],
    );

  it('a manager’s own entry is confirmed when saved, numbered after every risk confirmed before, a set-aside one included', async () => {
    await app.as(U.hana.id, DEMO.org, async (q) => {
      const [row] = await newRisk(q, 'confirmed', U.hana.id);
      expect(row).toMatchObject({ number: 7, confirmed_by: U.hana.id });
      const [draft] = await newRisk(q, 'draft', U.hana.id);
      expect(draft).toMatchObject({ number: null, confirmed_by: null });
      // Confirming the draft assumption numbers it after the four confirmed ones, as the co-manager.
      expect(await q("update register_entry set state = 'confirmed' where id = $1 returning number, confirmed_by", [FIXTURE.draftAssumption])).toEqual([
        { number: 5, confirmed_by: U.hana.id },
      ]);
    });
  });

  it('a number cannot be chosen, and nobody but a manager adds, confirms, corrects or sets aside a row', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await expect(q('update register_entry set number = 99 where id = $1', [FIXTURE.risk('hosting')])).rejects.toThrow(/permission denied/);
      await expect(q("update register_entry set confirmed_by = $2 where id = $1", [FIXTURE.risk('hosting'), U.hana.id])).rejects.toThrow(/permission denied/);
      for (const user of [U.yousef, U.omar, U.salma, U.faris]) {
        await actAs(q, user.id);
        await expect(newRisk(q, 'confirmed', user.id)).rejects.toThrow(/row-level security|permission denied/);
        expect(await q("update register_entry set state = 'confirmed' where id = $1 returning id", [FIXTURE.draftAssumption])).toEqual([]);
        expect(await q("update register_entry set title = 'Changed' where id = $1 returning id", [FIXTURE.risk('hosting')])).toEqual([]);
        for (const table of ['stakeholder', 'communication_item', 'quality_check', 'raci_assignment', 'budget_line', 'cost_entry', 'change_request', 'gap_check_answer']) {
          expect([user.name, table, await q(`update ${table} set version = version where true returning id`)]).toEqual([user.name, table, []]);
        }
      }
    });
  });

  it('a confirmed row is set aside only with a reason, recorded as the person who does it, and then stays as it was', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await expect(q("update register_entry set state = 'set_aside' where id = $1", [FIXTURE.risk('integration')])).rejects.toThrow(/with a reason/);
      await actAs(q, U.hana.id);
      expect(
        await q("update register_entry set state = 'set_aside', set_aside_reason = 'A duplicate of R2.' where id = $1 returning set_aside_by, set_aside_at is not null as at", [
          FIXTURE.risk('integration'),
        ]),
      ).toEqual([{ set_aside_by: U.hana.id, at: true }]);
      await expect(q("update register_entry set title = 'Back' where id = $1", [FIXTURE.risk('integration')])).rejects.toThrow(/stays as it was/);
      await expect(q("update register_entry set state = 'confirmed' where id = $1", [FIXTURE.setAside])).rejects.toThrow(/stays as it was/);
      // A draft is set aside without one; a confirmed row never goes back to a draft.
      expect(await q("update register_entry set state = 'set_aside' where id = $1 returning state", [FIXTURE.draftAssumption])).toEqual([{ state: 'set_aside' }]);
      await expect(q("update register_entry set state = 'draft' where id = $1", [FIXTURE.risk('hosting')])).rejects.toThrow(/back to a draft/);
      // Nothing is deleted.
      await expect(q('delete from register_entry where id = $1', [FIXTURE.risk('hosting')])).rejects.toThrow(/permission denied/);
    });
  });

  it('a draft set aside by a slip is put back by whoever set it aside, within a day, and what was once confirmed stays set aside', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const back = (id: string) => q('select app.put_back_draft($1)', [id]);
      await q("update register_entry set state = 'set_aside' where id = $1", [FIXTURE.draftAssumption]);
      await actAs(q, U.hana.id);
      await expect(back(FIXTURE.draftAssumption)).rejects.toThrow(/only whoever set/);
      await actAs(q, U.yousef.id);
      await expect(back(FIXTURE.draftAssumption)).rejects.toThrow(/draft not found/);
      await actAs(q, U.layla.id);
      await back(FIXTURE.draftAssumption);
      expect(await q('select state, set_aside_by, set_aside_at from register_entry where id = $1', [FIXTURE.draftAssumption])).toEqual([{ state: 'draft', set_aside_by: null, set_aside_at: null }]);
      // Among the drafts again, there is nothing to put back.
      await expect(back(FIXTURE.draftAssumption)).rejects.toThrow(/only whoever set/);
      await q("update register_entry set state = 'set_aside', set_aside_reason = 'A duplicate of R2.' where id = $1", [FIXTURE.risk('integration')]);
      await expect(back(FIXTURE.risk('integration'))).rejects.toThrow(/never once it was confirmed/);
    });
  });

  it('a Deputy draft a manager changes becomes theirs and loses Deputy’s reason; an origin cannot be made up', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      expect(await q("update register_entry set title = 'Hosting approval is late.', origin = 'manager' where id = $1 returning origin, why", [FIXTURE.risk('hosting')])).toEqual([
        { origin: 'manager', why: null },
      ]);
      await expect(q("update register_entry set origin = 'deputy' where id = $1", [FIXTURE.risk('hosting')])).rejects.toThrow(/becomes theirs/);
      await expect(q("update register_entry set why = 'Made up.' where id = $1", [FIXTURE.lesson])).rejects.toThrow(/check constraint/);
    });
  });

  it('a draft code composed that Deputy fills becomes Deputy’s, with its reason; a confirmed row or a manager’s draft does not', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const [item] = await q(
        `insert into communication_item (id, org_id, project_id, what, frequency, state, origin, created_by)
         values (app.uuidv7(), $1, $2, 'Send the Client the minutes of each review', 'After each review', 'draft', 'contract', $3) returning id`,
        [DEMO.org, DEMO.project, U.layla.id],
      );
      expect(await q("update communication_item set owner_person_id = $2, origin = 'deputy', why = 'Hana sends the reports.' where id = $1 returning origin, why", [item!.id, P.hana])).toEqual([
        { origin: 'deputy', why: 'Hana sends the reports.' },
      ]);
      // A confirmed row, or a draft a manager wrote, is not made Deputy's.
      await expect(q("update communication_item set origin = 'deputy', why = 'Made up.' where id = $1", [FIXTURE.message('report')])).rejects.toThrow(/becomes theirs/);
      await expect(q("update stakeholder set origin = 'deputy', why = 'Made up.' where id = $1", [FIXTURE.stakeholder('salma')])).rejects.toThrow(/becomes theirs/);
      await expect(q("update stakeholder set origin = 'deputy', why = 'Made up.' where id = $1", [FIXTURE.draftStakeholder])).rejects.toThrow(/becomes theirs/);
    });
  });

  it('an owner and the people named are people of the project on our side; a person who leaves keeps the entry', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await expect(newRisk(q, 'confirmed', U.layla.id, P.salma)).rejects.toThrow(/on our side/);
      await expect(q('update register_entry set owner_person_id = $2 where id = $1', [FIXTURE.risk('hosting'), P.rami])).rejects.toThrow(/on our side/);
      await expect(q('update register_entry set named_person_ids = $2 where id = $1', [FIXTURE.lesson, [P.yousef, P.khalid]])).rejects.toThrow(/on our side/);
      await expect(q('update register_entry set owner_person_id = $2 where id = $1', [FIXTURE.risk('hosting'), OTHER.person])).rejects.toThrow(/on our side/);
      await expect(
        q("update communication_item set owner_person_id = $2 where id = $1", [FIXTURE.message('report'), P.salma]),
      ).rejects.toThrow(/on our side/);
    });
  });

  it('Deputy rates no one on our side, and a stakeholder row about a person sits on their party', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await q("update stakeholder set state = 'set_aside', set_aside_reason = 'Drafted again.' where id = $1", [FIXTURE.stakeholder('hana')]);
      await expect(
        q(
          "insert into stakeholder (id, org_id, project_id, person_id, party_id, influence, interest, origin, why, created_by) values (app.uuidv7(), $1, $2, $3, $4, 'high', 'high', 'deputy', 'Rated.', $5)",
          [DEMO.org, DEMO.project, P.hana, DEMO.partyUs, U.layla.id],
        ),
      ).rejects.toThrow(/rates no one on our side/);
      await expect(
        q("insert into stakeholder (id, org_id, project_id, person_id, party_id, origin, created_by) values (app.uuidv7(), $1, $2, $3, $4, 'team', $5)", [
          DEMO.org, DEMO.project, P.hana, DEMO.partyClient, U.layla.id,
        ]),
      ).rejects.toThrow(/on their party/);
      // One live row per person.
      await expect(
        q("insert into stakeholder (id, org_id, project_id, person_id, party_id, origin, created_by) values (app.uuidv7(), $1, $2, $3, $4, 'team', $5)", [
          DEMO.org, DEMO.project, P.salma, DEMO.partyClient, U.layla.id,
        ]),
      ).rejects.toThrow(/duplicate key/);
    });
  });

  it('assessments are written by the managers alone, on confirmed rows, and never changed or deleted', async () => {
    await app.as(U.hana.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await q("insert into stakeholder_assessment (id, org_id, project_id, stakeholder_id, attitude, assessed_by) values (app.uuidv7(), $1, $2, $3, 'neutral', $4)", [
        DEMO.org, DEMO.project, FIXTURE.stakeholder('khalid'), U.hana.id,
      ]);
      await expect(
        q("insert into stakeholder_assessment (id, org_id, project_id, stakeholder_id, attitude, assessed_by) values (app.uuidv7(), $1, $2, $3, 'neutral', $4)", [
          DEMO.org, DEMO.project, FIXTURE.draftStakeholder, U.hana.id,
        ]),
      ).rejects.toThrow(/row-level security/);
      await expect(q("update stakeholder_assessment set attitude = 'opposed'")).rejects.toThrow(/permission denied/);
      await expect(q('delete from stakeholder_assessment')).rejects.toThrow(/permission denied/);
      for (const user of [U.yousef, U.omar]) {
        await actAs(q, user.id);
        await expect(
          q("insert into stakeholder_assessment (id, org_id, project_id, stakeholder_id, attitude, assessed_by) values (app.uuidv7(), $1, $2, $3, 'neutral', $4)", [
            DEMO.org, DEMO.project, FIXTURE.stakeholder('khalid'), user.id,
          ]),
        ).rejects.toThrow(/row-level security/);
      }
    });
  });

  it('nobody reads or writes an assessment of themself, whoever manages the project, and by whichever of their names they stand there', async () => {
    const assess = 'insert into stakeholder_assessment (id, org_id, project_id, stakeholder_id, attitude, assessed_by) values (app.uuidv7(), $1, $2, $3, $4, $5)';
    const [again, line] = ['01a2309f-0000-7000-8000-000000200001', '01a2309f-0000-7000-8000-000000200002'];
    const owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
    await owner.connect();
    try {
      // One account may stand twice among the project's people.
      await owner.query("insert into person (id, org_id, project_id, party_id, name, user_id) values ($1, $2, $3, $4, 'H. Aziz', $5)", [again, DEMO.org, DEMO.project, DEMO.partyUs, U.hana.id]);
      await owner.query("insert into stakeholder (id, org_id, project_id, person_id, party_id, state, origin, confirmed_by, created_by) values ($1, $2, $3, $4, $5, 'confirmed', 'team', $6, $6)", [line, DEMO.org, DEMO.project, again, DEMO.partyUs, U.layla.id]);
      await app.as(U.layla.id, DEMO.org, async (raw) => {
        const q = guarded(raw);
        const of = async (id: string) => (await q('select attitude from stakeholder_assessment where stakeholder_id = $1 order by attitude', [id])).map((r) => r.attitude);
        await q(assess, [DEMO.org, DEMO.project, FIXTURE.stakeholder('hana'), 'supportive', U.layla.id]);
        await q(assess, [DEMO.org, DEMO.project, line, 'neutral', U.layla.id]);
        expect([await of(FIXTURE.stakeholder('hana')), await of(line), await rows(q, 'stakeholder_assessment')]).toEqual([['supportive'], ['neutral'], 3]);
        // The co-manager still reads her lines, and every assessment but her own.
        await actAs(q, U.hana.id);
        expect(await rows(q, 'stakeholder')).toBe(12);
        expect([await of(FIXTURE.stakeholder('hana')), await of(line), await of(FIXTURE.stakeholder('salma'))]).toEqual([[], [], ['supportive']]);
        for (const id of [FIXTURE.stakeholder('hana'), line]) await expect(q(assess, [DEMO.org, DEMO.project, id, 'supportive', U.hana.id])).rejects.toThrow(/row-level security/);
        await q(assess, [DEMO.org, DEMO.project, FIXTURE.stakeholder('khalid'), 'neutral', U.hana.id]);
        await actAs(q, U.layla.id);
        expect(await rows(q, 'stakeholder_assessment')).toBe(4);
      });
    } finally {
      await owner.query('delete from stakeholder where id = $1', [line]);
      await owner.query('delete from person where id = $1', [again]);
      await owner.end();
    }
  });

  it('proposals are the managers’ to read, write, apply and set aside', async () => {
    await app.as(U.yousef.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await expect(
        q(
          `insert into register_proposal (id, org_id, project_id, subject_table, subject_id, read_version, action, changes, reason, origin, created_by)
           values (app.uuidv7(), $1, $2, 'register_entry', $3, 1, 'change', '{"title": "x"}', 'Why.', 'deputy', $4)`,
          [DEMO.org, DEMO.project, FIXTURE.risk('hosting'), U.yousef.id],
        ),
      ).rejects.toThrow(/row-level security/);
      await expect(q("select app.apply_proposal($1, null, '2027-03-10')", [FIXTURE.proposal])).rejects.toThrow(/not found/);
      expect(await q("update register_proposal set state = 'set_aside', decided_by = $1, decided_at = now() returning id", [U.yousef.id])).toEqual([]);
      await actAs(q, U.hana.id);
      expect(await q("update register_proposal set state = 'set_aside', decided_by = $1, decided_at = now() returning state", [U.hana.id])).toEqual([{ state: 'set_aside' }]);
    });
  });
});

describe('the owner’s one tap: app.set_entry_status', () => {
  const tap = (q: Query, id: string, version: number, status: string | null, reviewOn: string | null, reviewedOn: string | null, note: string | null = null) =>
    q('select app.set_entry_status($1, $2, $3, $4, $5, $6, $7) as version', [id, version, status, reviewOn, reviewedOn, note, TODAY]);
  const read = (q: Query, id: string) =>
    q('select title, description, owner_person_id, status, review_on::text, last_reviewed_on::text, closed_on::text, note, fields, version from register_entry where id = $1', [id]).then(
      (r) => r[0]!,
    );

  it('Yousef records “Still likely” on their risk: the review is recorded and the next review date moves, and nothing else changes', async () => {
    await app.as(U.yousef.id, DEMO.org, async (q) => {
      const before = await read(q, FIXTURE.risk('hosting'));
      const [result] = await tap(q, FIXTURE.risk('hosting'), before.version as number, 'open', '2027-03-11', TODAY);
      expect(result!.version).toBe((before.version as number) + 1);
      const after = await read(q, FIXTURE.risk('hosting'));
      expect(after).toEqual({ ...before, review_on: '2027-03-11', last_reviewed_on: TODAY, version: (before.version as number) + 1 });
    });
  });

  it('the audit trail records the tap as a status change, with ids, states and versions only', async () => {
    await app.as(U.yousef.id, DEMO.org, async (q) => {
      const { version } = await read(q, FIXTURE.risk('hosting'));
      await tap(q, FIXTURE.risk('hosting'), version as number, 'open', '2027-03-11', TODAY, 'Approval asked for on 9 March.');
      await actAs(q, U.faris.id);
      const [audit] = await q("select action, actor_user_id, details from audit_event where subject_id = $1 order by at desc, cmin::text::bigint desc limit 1", [FIXTURE.risk('hosting')]);
      expect(audit).toMatchObject({ action: 'register_entry.status', actor_user_id: U.yousef.id });
      expect(Object.keys(audit!.details as object).sort()).toEqual(['kind', 'number', 'origin', 'state', 'status', 'version']);
      expect(JSON.stringify(audit!.details)).not.toMatch(/Approval|hosting|2027/);
    });
  });

  it('Happened and Closed set the status and the closing date; reopening clears it; a note is kept with it', async () => {
    await app.as(U.yousef.id, DEMO.org, async (q) => {
      let { version } = await read(q, FIXTURE.risk('hosting'));
      [{ version }] = (await tap(q, FIXTURE.risk('hosting'), version as number, 'happened', null, null)) as [{ version: number }];
      expect(await read(q, FIXTURE.risk('hosting'))).toMatchObject({ status: 'happened', closed_on: TODAY });
      [{ version }] = (await tap(q, FIXTURE.risk('hosting'), version as number, 'closed', null, null, 'Hosting approved in writing.')) as [{ version: number }];
      expect(await read(q, FIXTURE.risk('hosting'))).toMatchObject({ status: 'closed', closed_on: TODAY, note: 'Hosting approved in writing.' });
      await tap(q, FIXTURE.risk('hosting'), version as number, 'open', null, null);
      expect(await read(q, FIXTURE.risk('hosting'))).toMatchObject({ status: 'open', closed_on: null, note: 'Hosting approved in writing.' });
    });
  });

  it('nobody else sets it: not someone only named in the entry, not the sponsor who owns one, not a guest; it checks the version, the status and the dates', async () => {
    await app.as(U.yousef.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const lesson = await read(q, FIXTURE.lesson);
      await expect(tap(q, FIXTURE.lesson, lesson.version as number, 'applied', null, null)).rejects.toThrow(/only the owner/);
      await expect(tap(q, FIXTURE.risk('annex'), 1, 'closed', null, null)).rejects.toThrow(/not found/);
      await expect(tap(q, FIXTURE.draftAssumption, 1, 'confirmed', null, null)).rejects.toThrow(/not found/);
      const risk = await read(q, FIXTURE.risk('hosting'));
      await expect(tap(q, FIXTURE.risk('hosting'), (risk.version as number) - 1, 'closed', null, null)).rejects.toThrow(/version_conflict/);
      await expect(tap(q, FIXTURE.risk('hosting'), risk.version as number, 'met', null, null)).rejects.toThrow(/register_entry_status/);
      await expect(tap(q, FIXTURE.risk('hosting'), risk.version as number, null, null, '2027-03-12')).rejects.toThrow(/day that has come/);
      await expect(tap(q, FIXTURE.risk('hosting'), risk.version as number, null, '2027-03-01', TODAY)).rejects.toThrow(/after the last one/);
      // The owner writes nothing else directly.
      expect(await q("update register_entry set status = 'closed' where id = $1 returning id", [FIXTURE.risk('hosting')])).toEqual([]);
      await actAs(q, U.omar.id);
      const penalty = await read(q, FIXTURE.risk('penalty'));
      await expect(tap(q, FIXTURE.risk('penalty'), penalty.version as number, 'closed', null, null)).rejects.toThrow(/only the owner/);
      const benefit = await read(q, FIXTURE.benefit(1));
      await expect(tap(q, FIXTURE.benefit(1), benefit.version as number, 'realised', null, null)).rejects.toThrow(/only the owner/);
      for (const user of [U.salma, U.rami, OBSERVER, U.faris]) {
        await actAs(q, user.id);
        await expect(tap(q, FIXTURE.risk('hosting'), risk.version as number, 'closed', null, null)).rejects.toThrow(/not found/);
      }
      // A manager may; a benefit is realised only once it is measured, in Phase 5.
      await actAs(q, U.hana.id);
      await expect(tap(q, FIXTURE.benefit(1), benefit.version as number, 'realised', null, null)).rejects.toThrow(/register_entry_status_3b/);
      await tap(q, FIXTURE.risk('penalty'), penalty.version as number, 'open', '2027-03-25', TODAY);
    });
  });
});

describe('one record, many views', () => {
  it('a risk is one row seen through the risk register and the RAID log, and a change made through one shows in the other', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      expect(await count(q, 'select count(*) as n from register_entry where title = $1', [TITLES.hosting])).toBe(1);
      const register = await q('select id, number, title, review_on::text from risk_register where id = $1', [FIXTURE.risk('hosting')]);
      const raid = await q('select id, kind, number, title, due_on::text from raid_log where id = $1', [FIXTURE.risk('hosting')]);
      expect(register).toEqual([{ id: FIXTURE.risk('hosting'), number: 3, title: TITLES.hosting, review_on: '2027-03-15' }]);
      expect(raid).toEqual([{ id: FIXTURE.risk('hosting'), kind: 'risk', number: 3, title: TITLES.hosting, due_on: '2027-03-15' }]);
      // Changed through the risk register, read in the RAID log.
      await q("update risk_register set title = 'Hosting is not approved, so production is late.' where id = $1", [FIXTURE.risk('hosting')]);
      expect(await q('select title from raid_log where id = $1', [FIXTURE.risk('hosting')])).toEqual([{ title: 'Hosting is not approved, so production is late.' }]);
      // Changed by its owner's tap, read in both.
      await actAs(q, U.yousef.id);
      const { version } = (await q('select version from risk_register where id = $1', [FIXTURE.risk('hosting')]))[0]!;
      await q('select app.set_entry_status($1, $2, $3, $4, $5, null, $6)', [FIXTURE.risk('hosting'), version, 'open', '2027-03-11', TODAY, TODAY]);
      expect(await q('select review_on::text, last_reviewed_on::text from risk_register where id = $1', [FIXTURE.risk('hosting')])).toEqual([
        { review_on: '2027-03-11', last_reviewed_on: TODAY },
      ]);
      expect(await q('select due_on::text from raid_log where id = $1', [FIXTURE.risk('hosting')])).toEqual([{ due_on: '2027-03-11' }]);
      // Changed in the RAID log's terms (closed), gone from its open entries and from the register's open risks alike.
      await actAs(q, U.layla.id);
      await q("update register_entry set status = 'closed', closed_on = $2 where id = $1", [FIXTURE.risk('hosting'), TODAY]);
      expect(await q('select open from raid_log where id = $1', [FIXTURE.risk('hosting')])).toEqual([{ open: false }]);
      expect(await q('select status from risk_register where id = $1', [FIXTURE.risk('hosting')])).toEqual([{ status: 'closed' }]);
    });
  });

  it('the RAID log gives each kind the date that matters for it, and lists no draft and nothing set aside', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      const due = Object.fromEntries((await q('select id, due_on::text from raid_log')).map((r) => [r.id, r.due_on]));
      expect(due[FIXTURE.assumption('sponsor')]).toBe('2027-01-10');
      expect(due[FIXTURE.assumption('annex')]).toBeNull();
      expect(due[FIXTURE.dependencyInterface]).toBe('2027-01-25');
      expect(due[FIXTURE.risk('testing')]).toBe('2027-03-15');
      expect(FIXTURE.draftAssumption in due).toBe(false);
      expect(FIXTURE.setAside in due).toBe(false);
      expect(await count(q, "select count(*) as n from raid_log where kind not in ('risk', 'assumption', 'issue', 'dependency')")).toBe(0);
    });
  });

  it('a date in an entry’s fields must be a calendar date', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await expect(q("update register_entry set fields = fields || '{\"confirmBy\": \"2027-02-30\"}' where id = $1", [FIXTURE.assumption('annex')])).rejects.toThrow(/register_entry_dates/);
    });
  });
});

describe('proposed changes: app.apply_proposal', () => {
  const version = async (q: Query, id: string) => Number((await q('select version from register_entry where id = $1', [id]))[0]!.version);

  it('applies a proposal while the entry is still at the version it read, and the audit trail names the proposal', async () => {
    await app.as(U.hana.id, DEMO.org, async (q) => {
      const before = await version(q, FIXTURE.risk('hosting'));
      expect(await q("select app.apply_proposal($1, null, '2027-03-10') as outcome", [FIXTURE.proposal])).toEqual([{ outcome: 'applied' }]);
      expect(await q('select review_on::text, version from register_entry where id = $1', [FIXTURE.risk('hosting')])).toEqual([{ review_on: '2027-03-11', version: before + 1 }]);
      expect(await q('select state, decided_by from register_proposal where id = $1', [FIXTURE.proposal])).toEqual([{ state: 'applied', decided_by: U.hana.id }]);
      await actAs(q, U.faris.id);
      const [audit] = await q("select action, details from audit_event where subject_id = $1 order by at desc, cmin::text::bigint desc limit 1", [FIXTURE.risk('hosting')]);
      expect(audit).toMatchObject({ action: 'register_entry.apply', details: { proposal: FIXTURE.proposal } });
      await actAs(q, U.hana.id);
      await expect(q("select app.apply_proposal($1, null, '2027-03-10')", [FIXTURE.proposal])).rejects.toThrow(/notOpen/);
    });
  });

  it('a proposal read at an earlier version of the entry is not applied and turns stale', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      // Yousef records a review after the proposal was read.
      await actAs(q, U.yousef.id);
      await q('select app.set_entry_status($1, $2, $3, $4, $5, null, $6)', [FIXTURE.risk('hosting'), await version(q, FIXTURE.risk('hosting')), 'open', '2027-03-25', TODAY, TODAY]);
      await actAs(q, U.layla.id);
      expect(await q("select app.apply_proposal($1, null, '2027-03-10') as outcome", [FIXTURE.proposal])).toEqual([{ outcome: 'stale' }]);
      expect(await q('select review_on::text from register_entry where id = $1', [FIXTURE.risk('hosting')])).toEqual([{ review_on: '2027-03-25' }]);
      expect(await q('select state, decided_by from register_proposal where id = $1', [FIXTURE.proposal])).toEqual([{ state: 'stale', decided_by: U.layla.id }]);
    });
  });

  it('a proposed change of status closes the entry on the project’s today, as the owner’s status does, and one that reopens it clears the date', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const propose = async (changes: unknown) => {
        const v = await version(q, FIXTURE.dependencyHosting);
        return (
          await q(
            `insert into register_proposal (id, org_id, project_id, subject_table, subject_id, read_version, action, changes, origin, created_by)
             values (app.uuidv7(), $1, $2, 'register_entry', $3, $4, 'change', $5, 'code', $6) returning id`,
            [DEMO.org, DEMO.project, FIXTURE.dependencyHosting, v, JSON.stringify(changes), U.layla.id],
          )
        )[0]!.id as string;
      };
      const entry = () => q('select status, closed_on::text from register_entry where id = $1', [FIXTURE.dependencyHosting]);
      // Deputy's "dependency met": closed on the project's today.
      const met = await propose({ status: 'met' });
      expect(await q('select app.apply_proposal($1, null, $2) as outcome', [met, TODAY])).toEqual([{ outcome: 'applied' }]);
      expect(await entry()).toEqual([{ status: 'met', closed_on: TODAY }]);
      // Waiting again: open, with no closing date, rather than refused by the entry's own rule.
      const reopen = await propose({ status: 'open' });
      expect(await q('select app.apply_proposal($1, null, $2) as outcome', [reopen, '2027-03-12'])).toEqual([{ outcome: 'applied' }]);
      expect(await entry()).toEqual([{ status: 'open', closed_on: null }]);
      // The project's date is needed to apply it.
      const again = await propose({ status: 'dropped' });
      await expect(q('select app.apply_proposal($1, null, null)', [again])).rejects.toThrow(/project date is required/);
    });
  });

  it('applies the proposals of every register table, column by column, and a proposal to set a row aside needs the manager’s reason', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const propose = async (table: string, id: string, action: string, changes: unknown) => {
        const v = Number((await q(`select version from ${table} where id = $1`, [id]))[0]!.version);
        return (
          await q(
            `insert into register_proposal (id, org_id, project_id, subject_table, subject_id, read_version, action, changes, origin, created_by)
             values (app.uuidv7(), $1, $2, $3, $4, $5, $6, $7, 'code', $8) returning id`,
            [DEMO.org, DEMO.project, table, id, v, action, changes === null ? null : JSON.stringify(changes), U.layla.id],
          )
        )[0]!.id as string;
      };
      const entry = await propose('register_entry', FIXTURE.assumption('sponsor'), 'change', {
        status: 'confirmed',
        closed_on: TODAY,
        named_person_ids: [P.layla],
        fields: { restsOn: null, whoCanConfirm: P.layla, confirmBy: '2027-01-10' },
      });
      expect(await q("select app.apply_proposal($1, null, '2027-03-10') as outcome", [entry])).toEqual([{ outcome: 'applied' }]);
      expect(await q('select status, closed_on::text, named_person_ids, fields from register_entry where id = $1', [FIXTURE.assumption('sponsor')])).toEqual([
        { status: 'confirmed', closed_on: TODAY, named_person_ids: [P.layla], fields: { restsOn: null, whoCanConfirm: P.layla, confirmBy: '2027-01-10' } },
      ]);
      const stakeholder = await propose('stakeholder', FIXTURE.stakeholder('khalid'), 'change', { interest: 'high' });
      expect(await q("select app.apply_proposal($1, null, '2027-03-10') as outcome", [stakeholder])).toEqual([{ outcome: 'applied' }]);
      expect(await q('select influence, interest from stakeholder where id = $1', [FIXTURE.stakeholder('khalid')])).toEqual([{ influence: 'medium', interest: 'high' }]);
      const message = await propose('communication_item', FIXTURE.message('steering'), 'change', { channel: 'Meeting at Qamar' });
      expect(await q("select app.apply_proposal($1, null, '2027-03-10') as outcome", [message])).toEqual([{ outcome: 'applied' }]);
      expect(await q('select channel from communication_item where id = $1', [FIXTURE.message('steering')])).toEqual([{ channel: 'Meeting at Qamar' }]);
      const check = await propose('quality_check', FIXTURE.checkDesign, 'change', { status: 'passed', checked_on: TODAY });
      expect(await q("select app.apply_proposal($1, null, '2027-03-10') as outcome", [check])).toEqual([{ outcome: 'applied' }]);
      expect(await q('select status, checked_by from quality_check where id = $1', [FIXTURE.checkDesign])).toEqual([{ status: 'passed', checked_by: U.layla.id }]);
      const letter = (await q("select id from raci_assignment where activity is not null and letter = 'I'"))[0]!.id as string;
      const raci = await propose('raci_assignment', letter, 'change', { letter: 'C' });
      expect(await q("select app.apply_proposal($1, null, '2027-03-10') as outcome", [raci])).toEqual([{ outcome: 'applied' }]);
      expect(await q('select letter from raci_assignment where id = $1', [letter])).toEqual([{ letter: 'C' }]);

      const remove = await propose('register_entry', FIXTURE.risk('integration'), 'set_aside', null);
      await expect(q("select app.apply_proposal($1, null, '2027-03-10')", [remove])).rejects.toThrow(/with a reason/);
      expect(await q("select app.apply_proposal($1, 'The plan’s draft removed this row.', '2027-03-10') as outcome", [remove])).toEqual([{ outcome: 'applied' }]);
      expect(await q('select state, set_aside_by, set_aside_reason from register_entry where id = $1', [FIXTURE.risk('integration')])).toEqual([
        { state: 'set_aside', set_aside_by: U.layla.id, set_aside_reason: 'The plan’s draft removed this row.' },
      ]);
      // A proposal names only the columns a proposal may change, on a row of its own project.
      await expect(propose('register_entry', FIXTURE.risk('testing'), 'change', { sharing: 'external_safe' })).rejects.toThrow(/may change/);
      await expect(propose('register_entry', FIXTURE.risk('testing'), 'change', {})).rejects.toThrow(/may change/);
      await expect(
        q(
          `insert into register_proposal (id, org_id, project_id, subject_table, subject_id, read_version, action, changes, origin, created_by)
           values (app.uuidv7(), $1, $2, 'register_entry', $3, 1, 'change', '{"title": "x"}', 'code', $4)`,
          [DEMO.org, DEMO.project, OTHER.entry, U.layla.id],
        ),
      ).rejects.toThrow(/row of its project/);
      // A proposal Deputy wrote gives its reason.
      await expect(
        q(
          `insert into register_proposal (id, org_id, project_id, subject_table, subject_id, read_version, action, changes, origin, created_by)
           values (app.uuidv7(), $1, $2, 'register_entry', $3, 1, 'change', '{"title": "x"}', 'deputy', $4)`,
          [DEMO.org, DEMO.project, FIXTURE.risk('testing'), U.layla.id],
        ),
      ).rejects.toThrow(/check constraint/);
    });
  });
});

describe('links between records', () => {
  it('both ends are in the link’s project, and a link goes when either end is deleted', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const link = (fromType: string, fromId: string, toType: string, toId: string) =>
        q("insert into record_link (id, org_id, project_id, from_type, from_id, to_type, to_id, relation, created_by) values (app.uuidv7(), $1, $2, $3, $4, $5, $6, 'related', $7) returning id", [
          DEMO.org, DEMO.project, fromType, fromId, toType, toId, U.layla.id,
        ]);
      await expect(link('register_entry', FIXTURE.risk('testing'), 'plan_task', OTHER.taskA)).rejects.toThrow(/own project/);
      await expect(link('register_entry', OTHER.entry, 'plan_task', planId('m4'))).rejects.toThrow(/own project/);
      await expect(link('decision', FIXTURE.requestDecision, 'register_entry', FIXTURE.risk('testing'))).resolves.toHaveLength(1);
      // Deleting the open decision takes its links with it; deleting the task takes the hosting risk's.
      await q('delete from decision where id = $1', [FIXTURE.requestDecision]);
      expect(await count(q, "select count(*) as n from record_link where from_type = 'decision'")).toBe(0);
      await q('delete from plan_task where id = $1', [planId('hosting')]);
      expect(await q('select id from record_link where id = $1', [FIXTURE.linkHosting])).toEqual([]);
      for (const user of [U.yousef, U.omar, U.salma]) {
        await actAs(q, user.id);
        await expect(link('register_entry', FIXTURE.risk('testing'), 'plan_task', planId('m4'))).rejects.toThrow(/row-level security/);
      }
    });
  });
});

describe('deleting a task and putting it back', () => {
  it('takes the letters, checks and links on the task with it, and puts them back with the budget line, decision and issue that pointed at it', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      // The hosting task: a letter and a quality check on it, the hosting risk's link to it, its budget line, a decision about it.
      await q(
        "insert into raci_assignment (id, org_id, project_id, subject_kind, task_id, person_id, letter, state, origin, created_by) values (app.uuidv7(), $1, $2, 'task', $3, $4, 'A', 'confirmed', 'manager', $5)",
        [DEMO.org, DEMO.project, planId('hosting'), P.yousef, U.layla.id],
      );
      await q(
        "insert into quality_check (id, org_id, project_id, subject_kind, task_id, check_text, state, origin, created_by) values (app.uuidv7(), $1, $2, 'task', $3, 'The environment passes the load test.', 'confirmed', 'manager', $4)",
        [DEMO.org, DEMO.project, planId('hosting'), U.layla.id],
      );
      await q("update decision set task_id = $2 where id = $1", [FIXTURE.sponsorDecision, planId('hosting')]);
      // Rami's check-in on the hosting task is the source of an issue.
      const rami = (await q('select id from commitment_checkin where task_id = $1', [planId('hosting')]))[0]!.id as string;
      const [issue] = await q(
        "insert into register_entry (id, org_id, project_id, kind, title, status, raised_on, fields, state, origin, source_checkin_id, created_by) values (app.uuidv7(), $1, $2, 'issue', 'Hosting is waiting on the approval.', 'open', $3, '{}', 'confirmed', 'checkin', $4, $5) returning id",
        [DEMO.org, DEMO.project, TODAY, rami, U.layla.id],
      );
      const snapshot = async () => ({
        letters: await count(q, 'select count(*) as n from raci_assignment where task_id = $1', [planId('hosting')]),
        checks: await count(q, 'select count(*) as n from quality_check where task_id = $1', [planId('hosting')]),
        links: await count(q, 'select count(*) as n from record_link where to_id = $1', [planId('hosting')]),
        line: (await q("select task_id from budget_line where name = 'Hosting (Bayan Hosting)'"))[0]!.task_id,
        decision: (await q('select task_id from decision where id = $1', [FIXTURE.sponsorDecision]))[0]!.task_id,
        issue: (await q('select checkin_id from app.entry_checkin_source($1)', [issue!.id]))[0]?.checkin_id ?? null,
      });
      const before = await snapshot();
      expect(before).toEqual({ letters: 1, checks: 1, links: 1, line: planId('hosting'), decision: planId('hosting'), issue: rami });
      const version = Number((await q('select version from plan_task where id = $1', [planId('hosting')]))[0]!.version);
      const [{ trash }] = (await q('select app.delete_tasks($1, $2) as trash', [DEMO.project, JSON.stringify([{ id: planId('hosting'), version }])])) as [{ trash: string }];
      expect(await snapshot()).toEqual({ letters: 0, checks: 0, links: 0, line: null, decision: null, issue: null });
      await q('select * from app.restore_tasks($1)', [trash]);
      expect(await snapshot()).toEqual(before);
    });
  });
});

describe('the versions of the plans drawn from the registers', () => {
  it('team members read every approved version of the matrix and none of the risk register, stakeholder register or communication plan; the sponsor reads no stakeholder version that was not composed', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      const approved = async (kind: string, composed: boolean) => {
        const [doc] =
          (await q('select id from plan_document where kind = $1', [kind])).length > 0
            ? await q('select id from plan_document where kind = $1', [kind])
            : await q('insert into plan_document (id, org_id, project_id, kind, created_by) values (app.uuidv7(), $1, $2, $3, $4) returning id', [DEMO.org, DEMO.project, kind, U.layla.id]);
        const number = Number((await q('select coalesce(max(number), 0) + 1 as n from plan_version where document_id = $1', [doc!.id]))[0]!.n);
        const [v] = await q(
          "insert into plan_version (id, org_id, project_id, document_id, number, content, summary, composed, created_by) values (app.uuidv7(), $1, $2, $3, $4, '{}', '{}', $5, $6) returning id, version",
          [DEMO.org, DEMO.project, doc!.id, number, composed, U.layla.id],
        );
        await q('select app.approve_plan($1, $2, true)', [v!.id, v!.version]);
        return v!.id as string;
      };
      const matrix = await approved('responsibilities', false);
      const risks = await approved('risks', false);
      const composedRisks = await approved('risks', true);
      const communication = await approved('communication', true);
      const oldStakeholders = await approved('stakeholders', false);
      const charter = await approved('charter', false);
      const readable = async () => new Set((await q('select id from plan_version')).map((r) => r.id as string));

      await actAs(q, U.yousef.id);
      const team = await readable();
      expect([team.has(matrix), team.has(charter)]).toEqual([true, true]);
      expect([team.has(risks), team.has(composedRisks), team.has(communication), team.has(oldStakeholders)]).toEqual([false, false, false, false]);

      await actAs(q, U.omar.id);
      let sponsor = await readable();
      expect([sponsor.has(matrix), sponsor.has(risks), sponsor.has(composedRisks), sponsor.has(communication), sponsor.has(charter)]).toEqual([true, true, true, true, true]);
      expect(sponsor.has(oldStakeholders)).toBe(false);
      await actAs(q, U.layla.id);
      const composedStakeholders = await approved('stakeholders', true);
      await actAs(q, U.omar.id);
      sponsor = await readable();
      expect([sponsor.has(composedStakeholders), sponsor.has(oldStakeholders)]).toEqual([true, false]);

      for (const user of [U.salma, OBSERVER, U.faris]) {
        await actAs(q, user.id);
        expect((await readable()).size).toBe(0);
      }
      // Composing is set when a version is made, never changed after.
      await actAs(q, U.layla.id);
      await expect(q('update plan_version set composed = true where id = $1', [risks])).rejects.toThrow(/permission denied/);
    });
  });
});

describe('isolation and the audit trail', () => {
  it('the other organisation sees one of each of its register rows, and the demo sees none of them', async () => {
    await app.as(OTHER.pm.id, OTHER.org, async (q) => {
      // Two costs, and three entries: its risk, the lesson it shares with its organisation (step 3h-b, harness.ts insertKnowledge)
      // and its measured benefit (Phase 5b, benefits-fixture.ts).
      for (const table of REGISTER_TABLES) expect([table, await rows(q, table)]).toEqual([table, table === 'cost_entry' ? 2 : table === 'register_entry' ? 3 : 1]);
      expect(await rows(q, 'risk_register')).toBe(1);
    });
    await app.as(U.layla.id, DEMO.org, async (q) => {
      for (const table of REGISTER_TABLES) expect([table, await count(q, `select count(*) as n from ${table} where org_id = $1`, [OTHER.org])]).toEqual([table, 0]);
    });
  });

  it('audit rows hold ids, kinds, states and versions, and never a title, a reason, an amount or a rating', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      await q("update register_entry set state = 'confirmed' where id = $1", [FIXTURE.draftAssumption]);
      await q("insert into cost_entry (id, org_id, project_id, line_id, amount_minor, incurred_on, description, created_by) select app.uuidv7(), org_id, project_id, id, 123456, $1, 'Licences for March', $2 from budget_line where name = 'Design'", [
        TODAY, U.layla.id,
      ]);
      await q("update stakeholder set influence = 'low' where id = $1", [FIXTURE.stakeholder('rami')]);
      await q("insert into gap_check_answer (id, org_id, project_id, check_code, subject_key, fingerprint, reason, answered_by) values (app.uuidv7(), $1, $2, 'risk_without_response', 'x', repeat('e', 64), 'Not needed for this one.', $3)", [
        DEMO.org, DEMO.project, U.layla.id,
      ]);
      await actAs(q, U.faris.id);
      const audit = await q("select action, details from audit_event where org_id = $1 and actor_user_id = $2 and action ~ '^(register_entry|cost_entry|stakeholder|gap_check)'", [
        DEMO.org, U.layla.id,
      ]);
      expect(audit.map((a) => a.action).sort()).toEqual(['cost_entry.add', 'gap_check.dismiss', 'register_entry.confirm', 'stakeholder.change']);
      const text = JSON.stringify(audit);
      for (const secret of [TITLES.testers, 'Licences', '123456', 'Not needed', '"low"']) expect(text).not.toContain(secret);
    });
  });
});

describe('the database and packages/domain agree', () => {
  it('on the kinds, states, origins, statuses, gap checks and the columns a proposal may change', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      const labels = async (type: string) => (await q('select array_agg(e.enumlabel::text order by e.enumsortorder) as v from pg_enum e join pg_type t on t.oid = e.enumtypid where t.typname = $1', [type]))[0]!.v;
      expect(await labels('register_kind')).toEqual([...REGISTER_KINDS]);
      expect(await labels('register_state')).toEqual([...REGISTER_STATES]);
      expect(await labels('register_origin')).toEqual([...REGISTER_ORIGINS]);
      const check = async (name: string) => (await q('select pg_get_constraintdef(oid) as def from pg_constraint where conname = $1', [name]))[0]!.def as string;
      const statuses = await check('register_entry_status');
      for (const [kind, list] of Object.entries(ENTRY_STATUSES)) for (const status of list) expect([kind, statuses.includes(`'${status}'`)]).toEqual([kind, true]);
      const gaps = await check('gap_check_answer_check_code_check');
      for (const gap of GAP_CHECKS) expect([gap, gaps.includes(`'${gap}'`)]).toEqual([gap, true]);
      for (const table of DOMAIN_TABLES) {
        expect([table, (await q('select app.proposable_columns($1) as v', [table]))[0]!.v]).toEqual([table, [...PROPOSABLE_COLUMNS[table]]]);
      }
    });
  });
});
