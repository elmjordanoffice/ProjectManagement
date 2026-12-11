/**
 * The decision log and the change log (migration 0021, docs/living-plans.md section 10,
 * docs/spaces-and-registers.md sections 6.5, 6.6, 9 and 10, docs/architecture.md section 4.1): who
 * reads decisions and change requests, deciding through app.decide_decision (the project manager
 * only, with a reason, an option of the decision and the evidence kept), a decided decision frozen
 * apart from its outcome and its look-back date, the check-in behind a slip, numbering, and change
 * request documents.
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { roleUrl } from '../scripts/env';
import { planId } from '../seed/plan';
import { DESIGN_REVIEW } from '../seed/registers';
import { sponsorId } from '../seed/sponsor';
import { Conn, DEMO, OTHER, TEST_DB, U, prepareTestDatabase, type Query } from './harness';
import { FIXTURE, OBSERVER, addObserver, insertRegisterFixture } from './registers-fixture';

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
const EVIDENCE = { facts: [], dueDates: [], tasks: [{ id: planId('hosting'), start: '2027-03-21', finish: '2027-05-01', deadline: '2027-05-13' }] };
const count = async (q: Query, text: string, params?: unknown[]) => Number((await q(text, params))[0]!.n);
const actAs = (q: Query, userId: string) => q("select set_config('app.user_id', $1, true)", [userId]);
const version = async (q: Query, id: string) => Number((await q('select version from decision where id = $1', [id]))[0]!.version);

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

const decide = (q: Query, id: string, v: number, option: string, reason: string | null, extra: { agreed?: string[]; lookBack?: string | null; newDue?: string | null; evidence?: unknown } = {}) =>
  q('select app.decide_decision($1, $2, $3, $4, $5, $6, $7, $8, $9) as version', [
    id, v, option, reason, extra.agreed ?? [], extra.lookBack ?? null, extra.newDue ?? null,
    // As JSON text, so an array reaches the database as a JSON array.
    extra.evidence === null ? null : JSON.stringify(extra.evidence === undefined ? EVIDENCE : extra.evidence), TODAY,
  ]);

describe('who reads decisions and change requests', () => {
  it('the managers read every decision and change request; a team member or the sponsor reads the decisions that involve them, never one on a client request, and the sponsor the questions asked them', async () => {
    for (const user of [U.layla, U.hana]) {
      await app.as(user.id, DEMO.org, async (q) => {
        expect([user.name, await count(q, 'select count(*) as n from decision'), await count(q, 'select count(*) as n from change_request')]).toEqual([user.name, 5, 1]);
      });
    }
    await app.as(U.yousef.id, DEMO.org, async (q) => {
      expect(await q('select id from decision')).toEqual([{ id: DESIGN_REVIEW.id }]);
    });
    await app.as(U.omar.id, DEMO.org, async (q) => {
      expect((await q('select id from decision')).map((d) => d.id).sort()).toEqual(
        [FIXTURE.sponsorDecision, sponsorId('decision:second-developer'), sponsorId('decision:interface-specification')].sort(),
      );
    });
    for (const id of [U.yousef.id, U.omar.id, U.salma.id, U.rami.id, OBSERVER.id, U.faris.id, U.maha.id, U.noura.id]) {
      await app.as(id, DEMO.org, async (q) => {
        expect(await count(q, 'select count(*) as n from change_request')).toBe(0);
      });
    }
    for (const id of [U.salma.id, U.rami.id, OBSERVER.id, U.faris.id, U.maha.id, U.noura.id]) {
      await app.as(id, DEMO.org, async (q) => {
        expect(await count(q, 'select count(*) as n from decision')).toBe(0);
      });
    }
  });

  it('the seeded decision is decided by Layla on 24 February 2027, to look back on on 10 March 2027, with its reason and its evidence', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      const [d] = await q('select kind, status, chosen_option, reason, decided_by, decided_on::text, look_back_on::text, options, evidence, task_id from decision where id = $1', [
        DESIGN_REVIEW.id,
      ]);
      expect(d).toMatchObject({
        kind: 'general',
        status: 'decided',
        chosen_option: 'workshop',
        reason: DESIGN_REVIEW.reason,
        decided_by: U.layla.id,
        decided_on: '2027-02-24',
        look_back_on: '2027-03-10',
        task_id: planId('review'),
      });
      expect((d!.options as { label: string }[]).map((o) => o.label)).toEqual(['One review workshop with the client', 'Written comments on each section']);
      expect(d!.evidence).toMatchObject({ facts: [], tasks: [{ id: planId('review') }] });
    });
  });
});

describe('deciding: app.decide_decision', () => {
  it('the project manager decides, choosing one of its options, with a reason, who agreed and the look-back date; the evidence is kept', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      const v = await version(q, FIXTURE.sponsorDecision);
      expect(await decide(q, FIXTURE.sponsorDecision, v, 'o2', '  The project manager already speaks to Qamar each week.  ', { agreed: [P.omar], lookBack: '2027-04-10' })).toEqual([
        { version: v + 1 },
      ]);
      expect(
        await q('select status, chosen_option, reason, agreed_with_person_ids, decided_by, decided_on::text, look_back_on::text, evidence from decision where id = $1', [FIXTURE.sponsorDecision]),
      ).toEqual([
        {
          status: 'decided',
          chosen_option: 'o2',
          reason: 'The project manager already speaks to Qamar each week.',
          agreed_with_person_ids: [P.omar],
          decided_by: U.layla.id,
          decided_on: TODAY,
          look_back_on: '2027-04-10',
          evidence: EVIDENCE,
        },
      ]);
      await expect(decide(q, FIXTURE.sponsorDecision, v + 1, 'o1', 'Again.')).rejects.toThrow(/alreadyDecided/);
    });
  });

  it('nobody else decides, and a decision needs its reason, one of its options, its evidence and the version that was read', async () => {
    await app.as(U.hana.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const v = await version(q, FIXTURE.sponsorDecision);
      await expect(decide(q, FIXTURE.sponsorDecision, v, 'o1', 'The co-manager prepares, the project manager decides.')).rejects.toThrow(/only the project manager decides/);
      for (const user of [U.yousef, U.omar, U.faris]) {
        await actAs(q, user.id);
        await expect(decide(q, FIXTURE.sponsorDecision, v, 'o1', 'A reason.')).rejects.toThrow(/only the project manager decides|not found/);
      }
      for (const user of [U.salma, OBSERVER]) {
        await actAs(q, user.id);
        await expect(decide(q, FIXTURE.sponsorDecision, v, 'o1', 'A reason.')).rejects.toThrow(/only the project manager decides|not found/);
      }
      await actAs(q, OTHER.pm.id);
      await expect(decide(q, FIXTURE.sponsorDecision, v, 'o1', 'A reason.')).rejects.toThrow(/not found/);
      await actAs(q, U.layla.id);
      await expect(decide(q, FIXTURE.sponsorDecision, v, 'o1', '   ')).rejects.toThrow(/with its reason/);
      await expect(decide(q, FIXTURE.sponsorDecision, v, 'o1', null)).rejects.toThrow(/with its reason/);
      await expect(decide(q, FIXTURE.sponsorDecision, v, 'o1', 'x'.repeat(2001))).rejects.toThrow(/with its reason/);
      await expect(decide(q, FIXTURE.sponsorDecision, v, 'o9', 'A reason.')).rejects.toThrow(/unknownOption/);
      await expect(decide(q, FIXTURE.sponsorDecision, v, 'o1', 'A reason.', { evidence: null })).rejects.toThrow(/keeps its evidence/);
      await expect(decide(q, FIXTURE.sponsorDecision, v, 'o1', 'A reason.', { evidence: [] })).rejects.toThrow(/keeps its evidence/);
      await expect(decide(q, FIXTURE.sponsorDecision, v, 'o1', 'A reason.', { newDue: '2027-04-01' })).rejects.toThrow(/only a slip/);
      await expect(decide(q, FIXTURE.sponsorDecision, v - 1, 'o1', 'A reason.')).rejects.toThrow(/version_conflict/);
      await expect(decide(q, FIXTURE.sponsorDecision, v, 'o1', 'A reason.', { agreed: [OTHER.person] })).rejects.toThrow(/people of the project/);
      // Not around the function: the decided columns have no grant, and a decision starts open.
      await expect(q("update decision set status = 'decided' where id = $1", [FIXTURE.sponsorDecision])).rejects.toThrow(/permission denied/);
      await expect(q("update decision set reason = 'x' where id = $1", [FIXTURE.sponsorDecision])).rejects.toThrow(/permission denied/);
      await expect(
        q(
          `insert into decision (id, org_id, project_id, kind, question, options, raised_on, status, chosen_option, reason, evidence, decided_by, decided_on, decided_at, created_by)
           values (app.uuidv7(), $1, $2, 'general', 'Decided already?', '[]', $3, 'decided', 'o1', 'r', '{}', $4, $3, now(), $4)`,
          [DEMO.org, DEMO.project, TODAY, U.layla.id],
        ),
      ).rejects.toThrow(/row-level security/);
    });
  });

  it('a decided decision changes only its outcome and its look-back date, and is never deleted; an open one may be', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await expect(q("update decision set question = 'Reworded?' where id = $1", [DESIGN_REVIEW.id])).rejects.toThrow(/only its outcome/);
      await expect(q("update decision set options = '[]' where id = $1", [DESIGN_REVIEW.id])).rejects.toThrow(/only its outcome/);
      expect(await q("update decision set look_back_on = '2027-03-17' where id = $1 returning look_back_on::text", [DESIGN_REVIEW.id])).toEqual([{ look_back_on: '2027-03-17' }]);
      // The co-manager records how it turned out.
      await actAs(q, U.hana.id);
      expect(
        await q("update decision set outcome = 'worse', outcome_note = 'The workshop overran and two sections needed a second round.', outcome_on = $2 where id = $1 returning outcome, outcome_by", [
          DESIGN_REVIEW.id,
          TODAY,
        ]),
      ).toEqual([{ outcome: 'worse', outcome_by: U.hana.id }]);
      await expect(q('delete from decision where id = $1', [DESIGN_REVIEW.id])).resolves.toEqual([]);
      expect(await count(q, 'select count(*) as n from decision where id = $1', [DESIGN_REVIEW.id])).toBe(1);
      // An open decision: deleted by a manager, never by anyone else.
      await actAs(q, U.yousef.id);
      expect(await q('delete from decision where id = $1 returning id', [DESIGN_REVIEW.id])).toEqual([]);
      await actAs(q, U.layla.id);
      expect(await q('delete from decision where id = $1 returning id', [FIXTURE.sponsorDecision])).toEqual([{ id: FIXTURE.sponsorDecision }]);
      // An outcome comes only once a decision is decided.
      await expect(q("update decision set outcome = 'better', outcome_on = $2 where id = $1", [FIXTURE.requestDecision, TODAY])).rejects.toThrow(/check constraint/);
    });
  });

  it('the database refuses deleting a decided decision even past its policy', async () => {
    const c = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
    await c.connect();
    try {
      await c.query('begin');
      await expect(c.query('delete from decision where id = $1', [DESIGN_REVIEW.id])).rejects.toThrow(/is kept/);
    } finally {
      await c.query('rollback');
      await c.end();
    }
  });

  it('a later decision replaces an earlier one once', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const replace = () =>
        q(
          "insert into decision (id, org_id, project_id, kind, question, replaces_id, options, raised_on, created_by) values (app.uuidv7(), $1, $2, 'general', 'How do we run the next review?', $3, '[]', $4, $5) returning id",
          [DEMO.org, DEMO.project, DESIGN_REVIEW.id, TODAY, U.layla.id],
        );
      await replace();
      await expect(replace()).rejects.toThrow(/duplicate key/);
    });
  });
});

describe('a slip and its check-in', () => {
  it('the check-in behind a slip has no select grant; the managers and the person who checked in read it through app.decision_checkin_source, and the sponsor reads no slip', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const checkin = (await q("select id from commitment_checkin where task_id = $1 and checked_on = '2027-03-02'", [planId('sdd')]))[0]!.id as string;
      const slipWith = (people: string[]) =>
        q(
          `insert into decision (id, org_id, project_id, kind, question, task_id, checkin_id, involved_person_ids, options, raised_on, created_by)
           values (app.uuidv7(), $1, $2, 'slip', 'The design document will miss its date. What now?', $3, $4, $5, $6, $7, $8) returning id`,
          [DEMO.org, DEMO.project, planId('sdd'), checkin, people, JSON.stringify([{ id: 'move', label: 'Move the date', origin: 'code', consequence: null }]), TODAY, U.layla.id],
        );
      // The sponsor is never among a slip's people (migration 0025).
      await expect(slipWith([P.yousef, P.omar])).rejects.toThrow(/sponsorOnSlip/);
      const [slip] = await slipWith([P.yousef]);
      expect(await q('select checkin_id from app.decision_checkin_source($1)', [slip!.id])).toEqual([{ checkin_id: checkin }]);
      await actAs(q, U.yousef.id);
      expect(await q('select checkin_id from app.decision_checkin_source($1)', [slip!.id])).toEqual([{ checkin_id: checkin }]);
      await actAs(q, U.omar.id);
      expect(await q('select question from decision where id = $1', [slip!.id])).toHaveLength(0);
      expect(await q('select * from app.decision_checkin_source($1)', [slip!.id])).toEqual([]);
      await actAs(q, U.layla.id);
      // A slip moves the due date when the project manager decides it.
      await q('select app.decide_decision($1, 1, $2, $3, $4, $5, $6, $7, $8)', [slip!.id, 'move', 'The interface specification arrives on 21 March.', [], '2027-04-01', '2027-03-31', EVIDENCE, TODAY]);
      expect(await q('select new_due_on::text, look_back_on::text from decision where id = $1', [slip!.id])).toEqual([{ new_due_on: '2027-03-31', look_back_on: '2027-04-01' }]);
    });
    for (const user of [U.layla, U.yousef, U.omar]) {
      await expect(app.as(user.id, DEMO.org, (q) => q('select checkin_id from decision'))).rejects.toThrow(/permission denied/);
    }
  });
});

describe('change requests', () => {
  it('are numbered per project, recorded by the managers only, and the numbers cannot be chosen', async () => {
    await app.as(U.hana.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const record = (request: string, by: string) =>
        q("insert into change_request (id, org_id, project_id, number, origin, request, received_on, created_by) values (app.uuidv7(), $1, $2, 99, 'client', $3, $4, $5) returning number", [
          DEMO.org, DEMO.project, request, TODAY, by,
        ]);
      expect(await record('Connect the portal to our pharmacy stock system so patients can see if a medicine is available.', U.hana.id)).toEqual([{ number: 2 }]);
      expect(await record('Patients should be able to request prescription renewals from the app.', U.hana.id)).toEqual([{ number: 3 }]);
      await expect(q('update change_request set number = 1')).rejects.toThrow(/permission denied/);
      await expect(
        q("insert into change_request (id, org_id, project_id, origin, request, received_on, assess_by, created_by) values (app.uuidv7(), $1, $2, 'client', 'x', $3, '2027-03-01', $4)", [
          DEMO.org, DEMO.project, TODAY, U.hana.id,
        ]),
      ).rejects.toThrow(/check constraint/);
      for (const user of [U.yousef, U.omar, U.salma]) {
        await actAs(q, user.id);
        await expect(record('A request.', user.id)).rejects.toThrow(/row-level security/);
      }
    });
    await app.as(OTHER.pm.id, OTHER.org, async (q) => {
      expect(await q('select number from change_request')).toEqual([{ number: 1 }]);
    });
  });

  it('a request decision names its request, and its change request document names both; reports and minutes wait for their steps', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await expect(
        q("insert into decision (id, org_id, project_id, kind, question, options, raised_on, created_by) values (app.uuidv7(), $1, $2, 'request', 'In scope?', '[]', $3, $4)", [
          DEMO.org, DEMO.project, TODAY, U.layla.id,
        ]),
      ).rejects.toThrow(/check constraint/);
      const document = (kind: string, change: string | null, decision: string | null) =>
        q(
          `insert into outgoing (id, org_id, project_id, kind, title, language, to_party_id, change_request_id, decision_id, content, created_by)
           values (app.uuidv7(), $1, $2, $3, 'Change request 1', 'en', $4, $5, $6, '{"kind": "change_request"}', $7) returning sequence`,
          [DEMO.org, DEMO.project, kind, DEMO.partyClient, change, decision, U.layla.id],
        );
      expect(await document('change_request', FIXTURE.change, FIXTURE.requestDecision)).toEqual([{ sequence: 1 }]);
      await expect(document('change_request', FIXTURE.change, FIXTURE.requestDecision)).rejects.toThrow(/duplicate key/);
      await expect(document('change_request', null, null)).rejects.toThrow(/outgoing_change_request/);
      await expect(document('report', null, null)).rejects.toThrow(/outgoing_kind_3b/);
      await expect(document('minutes', null, null)).rejects.toThrow(/outgoing_kind_3b/);
    });
  });
});
