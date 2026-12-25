/**
 * Commitments and daily use (migration 0006): who checks in, who sees check-ins and drafts, what a
 * client or vendor representative sees (and, from 0016, how the rows on their page link), who
 * prepares meeting briefs, and the proof that people prompts are readable by the project manager
 * who holds them and by no one else.
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { planId } from '../seed/plan';
import { roleUrl } from '../scripts/env';
import { Conn, DEMO, OTHER, TEST_DB, U, prepareTestDatabase, type Query } from './harness';
import { addTerms, REVIEW_TERM } from './terms-fixture';

let app: Conn;

beforeAll(async () => {
  await prepareTestDatabase();
  app = await Conn.open('app');
}, 60_000);

afterAll(async () => {
  await app?.close();
});

const TODAY = '2027-03-10';
const P = DEMO.people;
const count = async (q: Query, text: string, params?: unknown[]) => Number((await q(text, params))[0]!.n);
const actAs = (q: Query, userId: string) => q("select set_config('app.user_id', $1, true)", [userId]);

/** Runs each statement in a savepoint, so one refusal does not abort the rest of the test's transaction. */
const guarded =
  (q: Query): Query =>
  async (text, params) => {
    await q('savepoint attempt');
    try {
      const rows = await q(text, params);
      await q('release savepoint attempt');
      return rows;
    } catch (e) {
      await q('rollback to savepoint attempt');
      throw e;
    }
  };

const checkIn = (q: Query, task: string, person: string, level: string, percent: number | null = null, note: string | null = null, draft: string | null = null) =>
  q('select * from app.check_in($1, $2, $3::confidence, $4::smallint, $5, $6, $7::date)', [planId(task), person, level, percent, note, draft, TODAY]);

describe('checking in', () => {
  it('an owner checks in with one call, and a reported percent moves the task', async () => {
    await app.as(U.yousef.id, DEMO.org, async (q) => {
      const [row] = await checkIn(q, 'sdd', P.yousef, 'at_risk', 70);
      expect(row!.checkin_id).toBeTruthy();
      const task = (await q('select percent_complete, status, version from plan_task where id = $1', [planId('sdd')]))[0]!;
      expect(task).toMatchObject({ percent_complete: 70, status: 'in_progress', version: row!.task_version });
      const latest = (await q('select confidence, checked_on::text, created_by from commitment_checkin where task_id = $1 order by created_at desc limit 1', [planId('sdd')]))[0]!;
      expect(latest).toEqual({ confidence: 'at_risk', checked_on: TODAY, created_by: U.yousef.id });
    });
  });

  it('only an owner checks in: not for someone else, and not on a commitment they do not own', async () => {
    await app.as(U.yousef.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await expect(checkIn(q, 'ux', P.dana, 'sure')).rejects.toThrow(/only the owner/);
      await expect(checkIn(q, 'ux', P.yousef, 'sure')).rejects.toThrow(/not an owner/);
      await expect(checkIn(q, 'design', P.yousef, 'sure')).rejects.toThrow(/summary task/);
    });
  });

  it('the manager and co-manager record a check-in for an owner without an account, and it says who recorded it', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await checkIn(q, 'ux', P.dana, 'likely', null, 'Said so at the stand-up.');
      expect((await q("select created_by, note_source from commitment_checkin where task_id = $1 and checked_on = $2", [planId('ux'), TODAY]))[0]).toEqual({
        created_by: U.layla.id,
        note_source: 'owner',
      });
      // Yousef has an account: their confidence is their own to give.
      await expect(checkIn(q, 'sdd', P.yousef, 'sure')).rejects.toThrow(/only the owner/);
      await actAs(q, U.hana.id);
      await checkIn(q, 'booking', P.tariq, 'likely');
      await actAs(q, U.omar.id);
      await expect(checkIn(q, 'booking', P.tariq, 'sure')).rejects.toThrow(/only the owner/);
    });
  });

  it('a client representative checks in on what their organisation owes', async () => {
    await app.as(U.salma.id, DEMO.org, async (q) => {
      await checkIn(q, 'review', P.salma, 'likely', 10);
      expect((await q('select percent_complete from plan_task where id = $1', [planId('review')]))).toEqual([]);
      await actAs(q, U.layla.id);
      expect((await q('select percent_complete from plan_task where id = $1', [planId('review')]))[0]).toEqual({ percent_complete: 10 });
    });
  });

  it('check-ins are never changed, deleted or written around app.check_in', async () => {
    await app.as(U.yousef.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await expect(q("update commitment_checkin set confidence = 'sure'")).rejects.toThrow(/permission denied/);
      await expect(q('delete from commitment_checkin')).rejects.toThrow(/permission denied/);
      await expect(
        q("insert into commitment_checkin (id, org_id, project_id, task_id, person_id, confidence, checked_on, created_by) values (app.uuidv7(), $1, $2, $3, $4, 'sure', $5, $6)", [
          DEMO.org, DEMO.project, planId('sdd'), P.yousef, TODAY, U.yousef.id,
        ]),
      ).rejects.toThrow(/permission denied/);
    });
  });

  it('a confirmed draft is used once, and a changed note is recorded as the owner’s', async () => {
    await app.as(U.yousef.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const draft = (await q(
        "insert into progress_draft (id, org_id, project_id, task_id, person_id, evidence_key, requested_by) values (app.uuidv7(), $1, $2, $3, $4, 'a:b', $5) returning id",
        [DEMO.org, DEMO.project, planId('sdd'), P.yousef, U.yousef.id],
      ))[0]!.id as string;
      await q("update progress_draft set status = 'succeeded', percent = 75, note = 'Sections 1 to 4 are drafted.' where id = $1", [draft]);
      await checkIn(q, 'sdd', P.yousef, 'likely', 75, 'Sections 1 to 4 are drafted; section 5 waits on the interface specification.', draft);
      expect((await q('select note_source, draft_id from commitment_checkin where draft_id = $1', [draft]))[0]).toEqual({ note_source: 'owner', draft_id: draft });
      expect((await q('select outcome from progress_draft where id = $1', [draft]))[0]).toEqual({ outcome: 'confirmed' });
      await expect(checkIn(q, 'sdd', P.yousef, 'likely', 75, 'Again.', draft)).rejects.toThrow(/draft not available/);
    });
  });
});

describe('taking an answer back', () => {
  const takeBack = (q: Query, id: unknown, on = TODAY) => q('select * from app.take_back_checkin($1, $2::date)', [id, on]);
  const stands = async (q: Query, task: string) => (await q('select percent_complete, status from plan_task where id = $1', [planId(task)]))[0]!;
  const answers = (q: Query, task: string) => count(q, 'select count(*) as n from commitment_checkin where task_id = $1', [planId(task)]);

  it('leaves no trace of it: neither the answer nor the share of the work it reported', async () => {
    await app.as(U.yousef.id, DEMO.org, async (q) => {
      const [was, before] = [await stands(q, 'sdd'), await answers(q, 'sdd')];
      const [row] = await checkIn(q, 'sdd', P.yousef, 'at_risk', 80, 'Section 5 waits.');
      expect(await stands(q, 'sdd')).toMatchObject({ percent_complete: 80 });
      const [back] = await takeBack(q, row!.checkin_id);
      expect(back).toEqual({ task_id: planId('sdd'), task_version: Number(row!.task_version) + 1 });
      expect(await stands(q, 'sdd')).toEqual(was);
      expect(await answers(q, 'sdd')).toBe(before);
    });
  });

  it('gives back a task that nobody had started', async () => {
    await app.as(U.yousef.id, DEMO.org, async (q) => {
      const [row] = await checkIn(q, 'his', P.yousef, 'likely', 10);
      expect((await q('select actual_start_on is not null as began from plan_task where id = $1', [planId('his')]))[0]).toEqual({ began: true });
      await takeBack(q, row!.checkin_id);
      expect((await q('select percent_complete, status, actual_start_on from plan_task where id = $1', [planId('his')]))[0]).toEqual({ percent_complete: 0, status: 'not_started', actual_start_on: null });
    });
  });

  it('takes back a day that was given for late work too', async () => {
    await app.as(U.yousef.id, DEMO.org, async (q) => {
      const [row] = await q("select * from app.expect_landing($1, $2, '2027-03-17', null, 'The interface specification came late.', null, $3::date)", [planId('sdd'), P.yousef, TODAY]);
      await takeBack(q, row!.checkin_id);
      expect(await count(q, 'select count(*) as n from commitment_checkin where task_id = $1 and expected_on is not null', [planId('sdd')])).toBe(0);
    });
  });

  it('keeps a share of the work that somebody changed after the answer', async () => {
    await app.as(U.yousef.id, DEMO.org, async (q) => {
      const [row] = await checkIn(q, 'sdd', P.yousef, 'likely', 80);
      await actAs(q, U.layla.id);
      await q('update plan_task set percent_complete = 90, version = version + 1 where id = $1', [planId('sdd')]);
      await actAs(q, U.yousef.id);
      await takeBack(q, row!.checkin_id);
      expect(await stands(q, 'sdd')).toMatchObject({ percent_complete: 90 });
    });
  });

  it('offers the draft it confirmed again', async () => {
    await app.as(U.yousef.id, DEMO.org, async (q) => {
      const draft = (await q(
        "insert into progress_draft (id, org_id, project_id, task_id, person_id, evidence_key, requested_by) values (app.uuidv7(), $1, $2, $3, $4, 'a:c', $5) returning id",
        [DEMO.org, DEMO.project, planId('sdd'), P.yousef, U.yousef.id],
      ))[0]!.id as string;
      await q("update progress_draft set status = 'succeeded', percent = 75, note = 'Sections 1 to 4 are drafted.' where id = $1", [draft]);
      const [row] = await checkIn(q, 'sdd', P.yousef, 'likely', 75, 'Sections 1 to 4 are drafted.', draft);
      await takeBack(q, row!.checkin_id);
      expect((await q('select outcome from progress_draft where id = $1', [draft]))[0]).toEqual({ outcome: null });
      await checkIn(q, 'sdd', P.yousef, 'likely', 75, 'Sections 1 to 4 are drafted.', draft);
    });
  });

  it('is its author’s alone, on its own day, and only for the latest of an owner’s answers', async () => {
    await app.as(U.yousef.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const [first] = await checkIn(q, 'sdd', P.yousef, 'likely');
      // Both are given in one transaction here, so one moment: their ids tell which is later, by the millisecond they were made in.
      await q('select pg_sleep(0.002)');
      const [second] = await checkIn(q, 'sdd', P.yousef, 'at_risk');
      await expect(takeBack(q, first!.checkin_id)).rejects.toThrow(/while nothing stands on it/);
      await expect(takeBack(q, second!.checkin_id, '2027-03-11')).rejects.toThrow(/on its own day/);
      for (const other of [U.layla.id, U.omar.id]) {
        await actAs(q, other);
        await expect(takeBack(q, second!.checkin_id)).rejects.toThrow(/only its author/);
      }
      await actAs(q, U.yousef.id);
      await takeBack(q, second!.checkin_id);
      await takeBack(q, first!.checkin_id);
      await expect(takeBack(q, first!.checkin_id)).rejects.toThrow(/not found/);
    });
  });

  it('stands once a decision was opened from it', async () => {
    await app.as(U.yousef.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const [row] = await checkIn(q, 'sdd', P.yousef, 'will_miss');
      await actAs(q, U.layla.id);
      const options = JSON.stringify([
        { key: 'o1', label: 'Move the date', effects: [] },
        { key: 'o2', label: 'Add a person', effects: [] },
      ]);
      await q(
        `insert into decision (id, org_id, project_id, kind, question, task_id, checkin_id, involved_person_ids, options, raised_on, created_by)
         values (app.uuidv7(), $1, $2, 'slip', 'The design document will miss its date. What now?', $3, $4, $5, $6, $7, $8)`,
        [DEMO.org, DEMO.project, planId('sdd'), row!.checkin_id, [P.yousef], options, TODAY, U.layla.id],
      );
      await actAs(q, U.yousef.id);
      await expect(takeBack(q, row!.checkin_id)).rejects.toThrow(/while nothing stands on it/);
    });
  });

  it('finds nothing in another organisation', async () => {
    let id: unknown;
    await app.as(U.yousef.id, DEMO.org, async (q) => {
      id = (await q('select id from commitment_checkin where task_id = $1 limit 1', [planId('sdd')]))[0]!.id;
    });
    await app.as(OTHER.pm.id, OTHER.org, async (raw) => {
      await expect(takeBack(guarded(raw), id)).rejects.toThrow(/not found/);
    });
  });

  it('is not what happens to the answers of a task, or of a whole project, that goes', async () => {
    const owner = await Conn.open('owner');
    const taken = (q: Query) => count(q, "select count(*) as n from audit_event where action = 'commitment.take_back'");
    try {
      for (const gone of ["delete from plan_task where project_id = '" + DEMO.project + "'", "delete from project where id = '" + DEMO.project + "'"]) {
        await owner.as(U.layla.id, DEMO.org, async (q) => {
          expect(await count(q, 'select count(*) as n from commitment_checkin where project_id = $1', [DEMO.project])).toBeGreaterThan(0);
          const before = await taken(q);
          await q(gone);
          expect(await count(q, 'select count(*) as n from commitment_checkin where project_id = $1', [DEMO.project])).toBe(0);
          expect(await taken(q)).toBe(before);
        });
      }
    } finally {
      await owner.close();
    }
  });

  it('is audited by ids alone', async () => {
    await app.as(U.yousef.id, DEMO.org, async (q) => {
      const [row] = await checkIn(q, 'sdd', P.yousef, 'will_miss', null, 'Said in confidence.');
      await takeBack(q, row!.checkin_id);
      await actAs(q, U.maha.id);
      expect((await q("select details from audit_event where action = 'commitment.take_back' order by at desc, cmin::text::bigint desc limit 1"))[0]!.details).toEqual({ task: planId('sdd'), person: P.yousef, recorded_for: false, draft: null });
    });
  });
});

describe('who sees check-ins and drafts', () => {
  it('the managers and the team see check-ins; the sponsor sees none but their own (from step 3b); a client or vendor sees only their own people’s; leaders without a project role see none', async () => {
    await app.as(U.yousef.id, DEMO.org, async (q) => {
      const all = await count(q, 'select count(*) as n from commitment_checkin');
      expect(all).toBe(5);
      for (const user of [U.layla.id, U.hana.id]) {
        await actAs(q, user);
        expect(await count(q, 'select count(*) as n from commitment_checkin')).toBe(all);
      }
      // Decision E32: the sponsor reads no one else's confidence. Omar owns no commitment in the demo.
      await actAs(q, U.omar.id);
      expect(await count(q, 'select count(*) as n from commitment_checkin')).toBe(0);
      await actAs(q, U.salma.id);
      expect(await q('select person_id from commitment_checkin')).toEqual([{ person_id: P.salma }]);
      await actAs(q, U.rami.id);
      expect(await q('select person_id from commitment_checkin')).toEqual([{ person_id: P.rami }]);
      for (const user of [U.faris.id, U.maha.id, U.noura.id]) {
        await actAs(q, user);
        expect(await count(q, 'select count(*) as n from commitment_checkin')).toBe(0);
      }
    });
  });

  it('a progress draft is the owner’s; the managers see it; nobody else does, and nobody drafts for someone else', async () => {
    await app.as(U.yousef.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await q("insert into progress_draft (id, org_id, project_id, task_id, person_id, evidence_key, requested_by) values (app.uuidv7(), $1, $2, $3, $4, 'c:d', $5)", [
        DEMO.org, DEMO.project, planId('sdd'), P.yousef, U.yousef.id,
      ]);
      await expect(
        q("insert into progress_draft (id, org_id, project_id, task_id, person_id, evidence_key, requested_by) values (app.uuidv7(), $1, $2, $3, $4, 'e:f', $5)", [
          DEMO.org, DEMO.project, planId('ux'), P.dana, U.yousef.id,
        ]),
      ).rejects.toThrow(/row-level security/);
      for (const [user, seen] of [[U.layla.id, 1], [U.hana.id, 1], [U.omar.id, 0], [U.salma.id, 0], [U.faris.id, 0]] as const) {
        await actAs(q, user);
        expect(await count(q, 'select count(*) as n from progress_draft')).toBe(seen);
      }
      // The managers read it but do not act on it for them.
      await actAs(q, U.layla.id);
      expect(await q("update progress_draft set outcome = 'set_aside' returning id")).toEqual([]);
    });
  });
});

describe('what a client or vendor representative sees of the plan', () => {
  it('the client sees what its people owe, what is owed to it, and what its people wait on, with our side’s confidence held back', async () => {
    await app.as(U.salma.id, DEMO.org, async (q) => {
      const rows = (await q('select task_id, name, due::text, relation, owners, waiting, team_waits from app.my_party_commitments($1)', [DEMO.project])) as {
        task_id: string;
        relation: string;
        due: string | null;
        owners: { personId: string; confidence: string | null }[];
        waiting: { name: string }[];
        team_waits: boolean;
      }[];
      const by = (key: string) => rows.find((r) => r.task_id === planId(key));
      expect(by('review')).toMatchObject({ relation: 'owes' });
      expect(by('review')!.owners).toEqual([expect.objectContaining({ personId: P.salma, confidence: 'sure' })]);
      // Layla waits on it. She is ours, so Salma is told that the project team waits, and not who (E165).
      expect(by('review')).toMatchObject({ waiting: [], team_waits: true });
      expect(by('data')).toMatchObject({ relation: 'owes' });
      expect(by('m2')).toMatchObject({ relation: 'owed', due: '2027-03-07' });
      expect(by('sdd')).toMatchObject({ relation: 'waits_on' });
      // Yousef said "likely" on the design document; that is ours to share, not the database's.
      expect(by('sdd')!.owners).toEqual([expect.objectContaining({ personId: P.yousef, confidence: null })]);
      // Tasks with nothing to do with the client are not listed.
      expect(by('booking')).toBeUndefined();
      expect(by('hosting')).toBeUndefined();
    });
  });

  it('names who waits on a piece only where they are the reader’s own people, for a client and for a vendor (E165)', async () => {
    const page = async (q: Query) =>
      new Map(((await q('select task_id, waiting, team_waits from app.my_party_commitments($1)', [DEMO.project])) as { task_id: string; waiting: { personId: string; name: string }[]; team_waits: boolean }[]).map((r) => [r.task_id, r]));
    const owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
    await owner.connect();
    // Salma's colleague works on the acceptance testing beside Lina, of ours, and Rami, of the hosting vendor.
    const nadia = (await owner.query("insert into person (id, org_id, project_id, party_id, name) values (app.uuidv7(), $1, $2, $3, 'Nadia Haddadin') returning id", [DEMO.org, DEMO.project, DEMO.partyClient])).rows[0]!.id as string;
    try {
      for (const person of [nadia, P.rami]) {
        await owner.query('insert into task_assignment (id, org_id, project_id, task_id, person_id) values (app.uuidv7(), $1, $2, $3, $4)', [DEMO.org, DEMO.project, planId('uat'), person]);
      }
      await app.as(U.salma.id, DEMO.org, async (q) => {
        expect((await page(q)).get(planId('data'))).toMatchObject({ waiting: [{ personId: nadia, name: 'Nadia Haddadin' }], team_waits: true });
        await actAs(q, U.rami.id);
        const vendor = await page(q);
        expect([...vendor.values()].flatMap((r) => r.waiting).filter((w) => w.personId !== P.rami)).toEqual([]);
        expect(vendor.get(planId('hosting'))).toMatchObject({ waiting: [], team_waits: true });
        // With her colleague alone on it, nobody of ours waits.
        await actAs(q, U.layla.id);
        await q('delete from task_assignment where task_id = $1 and person_id <> $2', [planId('uat'), nadia]);
        await actAs(q, U.salma.id);
        expect((await page(q)).get(planId('data'))).toMatchObject({ waiting: [{ personId: nadia, name: 'Nadia Haddadin' }], team_waits: false });
      });
    } finally {
      await owner.query('delete from task_assignment where task_id = $1 and person_id = any($2)', [planId('uat'), [nadia, P.rami]]);
      await owner.query('delete from person where id = $1', [nadia]);
      await owner.end();
    }
  });

  it('says which dates on a guest’s page are the contract’s, for the pieces of that page and nobody else', async () => {
    const deadlines = async (q: (sql: string, params?: unknown[]) => Promise<Record<string, unknown>[]>) => (await q('select task_id from app.my_party_deadlines($1)', [DEMO.project])).map((r) => r.task_id);
    await app.as(U.salma.id, DEMO.org, async (q) => {
      const page = (await q('select task_id from app.my_party_commitments($1)', [DEMO.project])).map((r) => r.task_id);
      const contract = await deadlines(q);
      // The milestones owed to the client carry the contract's dates; the test data's date is the saved baseline's.
      expect(contract).toContain(planId('m2'));
      expect(contract).not.toContain(planId('data'));
      expect(page).toEqual(expect.arrayContaining(contract));
      for (const someone of [U.layla.id, U.yousef.id, U.omar.id, U.faris.id]) {
        await actAs(q, someone);
        expect(await deadlines(q)).toEqual([]);
      }
    });
  });

  it('gives the contract’s second date for a piece of a guest’s page while neither is settled, and none where there is one', async () => {
    await app.as(U.salma.id, DEMO.org, async (q) => {
      const rows = await q('select task_id, other::text from app.my_party_deadlines($1)', [DEMO.project]);
      const other = new Map(rows.map((r) => [r.task_id, r.other]));
      expect(other.get(planId('m4'))).toBe('2027-06-22');
      expect(other.get(planId('m2'))).toBeNull();
      expect([...other.values()].filter((d) => d !== null)).toHaveLength(1);
    });
  });
});

describe('what the contract gives the client', () => {
  let owner: pg.Client;
  let takeOut: () => Promise<void>;
  beforeAll(async () => {
    owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
    await owner.connect();
    takeOut = await addTerms(owner);
  });
  afterAll(async () => {
    await takeOut?.();
    await owner?.end();
  });

  it('is named by its clauses to the client alone: the days to answer, and what holds for every delivery', async () => {
    const terms = async (q: Query) =>
      (await q('select t.term, t.days, p.clause_ref from app.my_party_terms($1) t left join passage p on p.id = t.passage_id', [DEMO.project])).map((r) => [r.term, r.days, r.clause_ref]);
    await app.as(U.salma.id, DEMO.org, async (q) => {
      expect(await terms(q)).toEqual([['answer', 10, '7.1'], ['accepted_when', null, '7.3']]);
      // Our side reads the confirmed facts themselves; a vendor, the sponsor and an admin are given nothing here.
      for (const someone of [U.layla.id, U.hana.id, U.yousef.id, U.omar.id, U.rami.id, U.faris.id]) {
        await actAs(q, someone);
        expect([someone, await terms(q)]).toEqual([someone, []]);
      }
    });
    await app.as(OTHER.pm.id, OTHER.org, async (q) => expect(await terms(q)).toEqual([]));
    await app.as(null, null, async (q) => expect(await terms(q)).toEqual([]));
  });

  it('is only what a manager has confirmed', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      await q("update contract_item set review_status = 'rejected', rejection_reason = 'wrong_reading', reviewed_by = $2, reviewed_at = now() where id = $1", [REVIEW_TERM, U.layla.id]);
      await actAs(q, U.salma.id);
      expect((await q('select term from app.my_party_terms($1)', [DEMO.project])).map((r) => r.term)).toEqual(['accepted_when']);
    });
  });
});

describe('what a client or vendor representative waits on, and what links it', () => {
  it('counts nobody as waiting whose own task that waits for it is already done', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      const m2 = (await q('select version from plan_task where id = $1', [planId('m2')]))[0]!;
      await q("select app.update_task_progress($1, $2, 'done', null)", [planId('m2'), m2.version]);
      await actAs(q, U.salma.id);
      const review = (await q('select waiting, team_waits from app.my_party_commitments($1) where task_id = $2', [DEMO.project, planId('review')]))[0]!;
      expect(review).toEqual({ waiting: [], team_waits: false });
    });
  });

  it('lists nothing as waited on once the party’s own task that waited for it is done', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      const review = (await q('select version from plan_task where id = $1', [planId('review')]))[0]!;
      await q("select app.update_task_progress($1, $2, 'done', null)", [planId('review'), review.version]);
      await actAs(q, U.salma.id);
      const waitsOn = await q("select task_id from app.my_party_commitments($1) where relation = 'waits_on'", [DEMO.project]);
      expect(waitsOn.map((r) => r.task_id)).not.toContain(planId('sdd'));
      expect(waitsOn.map((r) => r.task_id)).not.toContain(planId('ux'));
    });
  });

  it('the vendor sees its own commitment and what it waits on; our side gets nothing from this function', async () => {
    await app.as(U.rami.id, DEMO.org, async (q) => {
      const rows = await q('select task_id, relation from app.my_party_commitments($1) order by relation', [DEMO.project]);
      expect(rows).toEqual([
        { task_id: planId('hosting'), relation: 'owes' },
        { task_id: planId('his'), relation: 'waits_on' },
      ]);
      await actAs(q, U.yousef.id);
      expect(await q('select * from app.my_party_commitments($1)', [DEMO.project])).toEqual([]);
      await actAs(q, U.faris.id);
      expect(await q('select * from app.my_party_commitments($1)', [DEMO.project])).toEqual([]);
    });
  });

  it('links only the commitments already on a guest’s page, and gives nobody else any', async () => {
    const pairs = (rows: Record<string, unknown>[]) => rows.map((r) => `${String(r.predecessor_id)} > ${String(r.successor_id)}`).sort();
    const links = 'select predecessor_id, successor_id from app.my_party_links($1)';
    await app.as(U.salma.id, DEMO.org, async (q) => {
      // Our design work holds up the client's review, which holds up the milestone owed to the client;
      // the training owed to them holds up the go-live owed to them. The milestone also holds up our
      // booking and integration work, and cutover holds up go-live, but neither is on their page.
      expect(pairs(await q(links, [DEMO.project]))).toEqual(
        [
          `${planId('review')} > ${planId('m2')}`,
          `${planId('sdd')} > ${planId('review')}`,
          `${planId('ux')} > ${planId('review')}`,
          `${planId('training')} > ${planId('m6')}`,
        ].sort(),
      );
      await actAs(q, U.rami.id);
      expect(pairs(await q(links, [DEMO.project]))).toEqual([`${planId('his')} > ${planId('hosting')}`]);
      for (const someone of [U.layla.id, U.yousef.id, U.omar.id, U.faris.id]) {
        await actAs(q, someone);
        expect(await q(links, [DEMO.project])).toEqual([]);
      }
    });
    await app.as(OTHER.pm.id, OTHER.org, async (q) => {
      expect(await q(links, [DEMO.project])).toEqual([]);
    });
  });

  it('says of each link whether the earlier piece keeps the later one from starting, by its type, and whether late work off the page stands behind it', async () => {
    const held = (rows: Record<string, unknown>[]) => rows.map((r) => [r.predecessor_id, r.successor_id, r.holds, r.late_behind]);
    const links = 'select predecessor_id, successor_id, holds, late_behind from app.my_party_links($1) where successor_id = $2 order by predecessor_id';
    await app.as(U.layla.id, DEMO.org, async (q) => {
      await q("select set_config('app.today', $1, true)", [TODAY]);
      await actAs(q, U.salma.id);
      // The client's review waits for both late designs, and nothing late and unnamed stands before either.
      expect(held(await q(links, [DEMO.project, planId('review')])).sort()).toEqual(
        [
          [planId('sdd'), planId('review'), true, false],
          [planId('ux'), planId('review'), true, false],
        ].sort(),
      );
      // The vendor's hosting waits for the integration to start. Behind it stand the late designs, which are not on the vendor's page: true, never which.
      await actAs(q, U.rami.id);
      expect(held(await q(links, [DEMO.project, planId('hosting')]))).toEqual([[planId('his'), planId('hosting'), true, true]]);
      // Once the integration has begun, a start-to-start link holds nothing back, though the integration is not finished.
      await actAs(q, U.layla.id);
      const his = (await q('select version from plan_task where id = $1', [planId('his')]))[0]!;
      await q("select app.update_task_progress($1, $2, 'in_progress', 10::smallint)", [planId('his'), his.version]);
      await actAs(q, U.rami.id);
      expect(held(await q(links, [DEMO.project, planId('hosting')]))).toEqual([[planId('his'), planId('hosting'), false, false]]);
    });
    // Nobody else reads a row: not our side, not the sponsor's, not another party's work, not another organisation.
    for (const [user, org] of [[U.layla.id, DEMO.org], [U.yousef.id, DEMO.org], [U.omar.id, DEMO.org], [U.rami.id, DEMO.org], [OTHER.pm.id, OTHER.org]] as const) {
      await app.as(user, org, async (q) => expect(await q(links, [DEMO.project, planId('review')])).toEqual([]));
    }
  });

  it('dates a piece by the earlier of the contract’s two dates, whichever was entered second, and gives the later beside it', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      await q("select set_config('app.today', $1, true)", [TODAY]);
      const m3 = (await q("select deadline::text as deadline from plan_task where id = $1", [planId('m3')]))[0]!;
      await q("update plan_task set alt_deadline = '2027-03-05', alt_deadline_source = 'Clause 4.2', version = version + 1 where id = $1", [planId('m3')]);
      await actAs(q, U.salma.id);
      expect((await q('select due::text from app.my_party_commitments($1) where task_id = $2', [DEMO.project, planId('m3')]))[0]).toEqual({ due: '2027-03-05' });
      expect((await q('select other::text from app.my_party_deadlines($1) where task_id = $2', [DEMO.project, planId('m3')]))[0]).toEqual({ other: m3.deadline });
    });
  });

  it('counts a milestone the party accepted as done, on the day it was delivered, before anyone marks it done; team members read that it is accepted and nobody else does', async () => {
    const page = (q: Query) => q('select task_id, percent, status from app.my_party_commitments($1) where task_id = $2', [DEMO.project, planId('m2')]);
    const done = (q: Query) => q('select task_id, done_on::text from app.my_party_done_days($1) where task_id = $2', [DEMO.project, planId('m2')]);
    const accepted = (q: Query) => q('select task_id from app.accepted_milestones($1)', [DEMO.project]);
    await app.as(U.layla.id, DEMO.org, async (q) => {
      expect(await accepted(q)).toEqual([]);
      await actAs(q, U.salma.id);
      expect(await page(q)).toEqual([expect.objectContaining({ status: 'not_started' })]);
      expect(await done(q)).toEqual([]);
      await actAs(q, U.layla.id);
      const [row] = await q(
        "insert into acceptance (id, org_id, project_id, task_id, party_id, delivered_on, recorded_by) values (app.uuidv7(), $1, $2, $3, $4, '2027-03-08', app.user_id()) returning id",
        [DEMO.org, DEMO.project, planId('m2'), DEMO.partyClient],
      );
      // Delivered and waiting for an answer, it is still open.
      expect(await accepted(q)).toEqual([]);
      await q("update acceptance set status = 'accepted', accepted_on = '2027-03-09', evidence = 'letter', version = version + 1 where id = $1", [row!.id]);
      expect((await q('select status, percent_complete from plan_task where id = $1', [planId('m2')]))[0]).toEqual({ status: 'not_started', percent_complete: 0 });
      for (const reader of [U.layla.id, U.hana.id, U.yousef.id, U.omar.id]) {
        await actAs(q, reader);
        expect((await q('select app.milestone_done_on($1)::text as on', [planId('m2')]))[0]).toEqual({ on: '2027-03-08' });
        expect(await accepted(q)).toEqual([{ task_id: planId('m2') }]);
      }
      await actAs(q, U.salma.id);
      expect(await page(q)).toEqual([{ task_id: planId('m2'), percent: 100, status: 'done' }]);
      expect(await done(q)).toEqual([{ task_id: planId('m2'), done_on: '2027-03-08' }]);
      expect(await accepted(q)).toEqual([]);
      // The vendor's page does not hold the milestone, and the leaders read no plan.
      for (const other of [U.rami.id, U.faris.id, U.noura.id]) {
        await actAs(q, other);
        expect([await done(q), await accepted(q)]).toEqual([[], []]);
      }
    });
    await app.as(OTHER.pm.id, OTHER.org, async (q) => expect([await done(q), await accepted(q)]).toEqual([[], []]));
  });

  it('gives a representative the day each finished piece of their own page was done, and nobody else any', async () => {
    const days = 'select task_id, done_on::text from app.my_party_done_days($1)';
    await app.as(U.salma.id, DEMO.org, async (q) => {
      const page = (await q("select task_id from app.my_party_commitments($1) where status = 'done'", [DEMO.project])).map((r) => r.task_id).sort();
      const rows = await q(days, [DEMO.project]);
      expect(rows.map((r) => r.task_id).sort()).toEqual(page);
      // The kick-off was planned for 17 January and held on the 21st.
      expect(rows.find((r) => r.task_id === planId('kickoff'))).toEqual({ task_id: planId('kickoff'), done_on: '2027-01-21' });
      for (const someone of [U.layla.id, U.yousef.id, U.omar.id, U.faris.id, U.noura.id]) {
        await actAs(q, someone);
        expect(await q(days, [DEMO.project])).toEqual([]);
      }
      await actAs(q, U.rami.id);
      const vendor = (await q('select task_id from app.my_party_commitments($1)', [DEMO.project])).map((r) => r.task_id);
      expect((await q(days, [DEMO.project])).every((r) => vendor.includes(r.task_id))).toBe(true);
    });
    await app.as(OTHER.pm.id, OTHER.org, async (q) => expect(await q(days, [DEMO.project])).toEqual([]));
  });

  it('says whether the milestone on the contract’s finish date is done, to whoever may read it: not to a vendor whose page does not hold it', async () => {
    const key = (q: Query) => q('select done, done_on::text from app.key_date_done($1)', [DEMO.project]);
    await app.as(U.layla.id, DEMO.org, async (q) => {
      for (const reader of [U.layla.id, U.yousef.id, U.omar.id, U.salma.id, U.noura.id, U.faris.id]) {
        await actAs(q, reader);
        expect(await key(q)).toEqual([{ done: false, done_on: null }]);
      }
      await actAs(q, U.rami.id);
      expect(await key(q)).toEqual([]);
      await actAs(q, U.layla.id);
      const goLive = (await q('select version from plan_task where id = $1', [planId('m6')]))[0]!;
      await q("select set_config('app.today', '2027-09-26', true)");
      await q("select app.update_task_progress($1, $2, 'done', 100::smallint)", [planId('m6'), goLive.version]);
      for (const reader of [U.salma.id, U.noura.id]) {
        await actAs(q, reader);
        expect(await key(q)).toEqual([{ done: true, done_on: '2027-09-26' }]);
      }
      await actAs(q, U.rami.id);
      expect(await key(q)).toEqual([]);
    });
    for (const user of [OTHER.pm.id]) await app.as(user, OTHER.org, async (q) => expect(await key(q)).toEqual([]));
  });

  it('only the managers set the party a task is owed to', async () => {
    await app.as(U.yousef.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      expect(await q('update plan_task set owed_to_party_id = $1 where id = $2 returning id', [DEMO.partyClient, planId('sdd')])).toEqual([]);
      await actAs(q, U.hana.id);
      expect(await q('update plan_task set owed_to_party_id = $1 where id = $2 returning id', [DEMO.partyClient, planId('sdd')])).toHaveLength(1);
      await expect(q('update plan_task set owed_to_party_id = $1 where id = $2', [OTHER.party, planId('sdd')])).rejects.toThrow(/foreign key/);
    });
  });
});

describe('meeting briefs', () => {
  it('the manager and co-manager prepare and read them; nobody else sees one', async () => {
    await app.as(U.hana.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await q("insert into meeting_brief (id, org_id, project_id, meets_on, with_kind, party_id, created_by) values (app.uuidv7(), $1, $2, $3, 'client', $4, $5)", [
        DEMO.org, DEMO.project, TODAY, DEMO.partyClient, U.hana.id,
      ]);
      await expect(
        q("insert into meeting_brief (id, org_id, project_id, meets_on, with_kind, created_by) values (app.uuidv7(), $1, $2, $3, 'client', $4)", [DEMO.org, DEMO.project, TODAY, U.hana.id]),
      ).rejects.toThrow(/check constraint/);
      for (const [user, seen] of [[U.layla.id, 1], [U.yousef.id, 0], [U.omar.id, 0], [U.salma.id, 0], [U.faris.id, 0], [U.noura.id, 0]] as const) {
        await actAs(q, user);
        expect(await count(q, 'select count(*) as n from meeting_brief')).toBe(seen);
      }
      await actAs(q, U.yousef.id);
      await expect(
        q("insert into meeting_brief (id, org_id, project_id, meets_on, with_kind, created_by) values (app.uuidv7(), $1, $2, $3, 'team', $4)", [DEMO.org, DEMO.project, TODAY, U.yousef.id]),
      ).rejects.toThrow(/row-level security/);
    });
  });
});

describe('people prompts are the project manager’s alone', () => {
  const insertPrompt = (q: Query, owner: string, person: string, key = 'overloaded:2027-03-14') =>
    q(
      "insert into people_prompt (id, org_id, project_id, owner_user_id, person_id, kind, signal_key, facts) values (app.uuidv7(), $1, $2, $3, $4, 'overloaded', $5, $6) returning id",
      [DEMO.org, DEMO.project, owner, person, key, { weeks: ['2027-03-14'] }],
    );

  it('the project manager holds a prompt, and every other person on the project and in the organisation sees nothing of it', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      const id = (await insertPrompt(q, U.layla.id, P.tariq))[0]!.id as string;
      expect(await count(q, 'select count(*) as n from people_prompt')).toBe(1);
      const everyoneElse = [U.hana.id, U.yousef.id, U.omar.id, U.salma.id, U.rami.id, U.faris.id, U.maha.id, U.noura.id];
      for (const user of everyoneElse) {
        await actAs(q, user);
        expect(await count(q, 'select count(*) as n from people_prompt')).toBe(0);
        expect(await count(q, 'select count(*) as n from people_prompt where id = $1', [id])).toBe(0);
      }
      // Another organisation's manager, pointing the context at the demo organisation, sees nothing either.
      await q("select set_config('app.user_id', $1, true)", [OTHER.pm.id]);
      expect(await count(q, 'select count(*) as n from people_prompt')).toBe(0);
    });
  });

  it('the person a prompt is about cannot read it, even with a user id of their own', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      await insertPrompt(q, U.layla.id, P.yousef);
      await actAs(q, U.yousef.id);
      expect(await q('select * from people_prompt where person_id = $1', [P.yousef])).toEqual([]);
    });
  });

  it('no one else can create, change or remove one: not the co-manager, not an admin, not the owner', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const id = (await insertPrompt(q, U.layla.id, P.tariq))[0]!.id as string;
      for (const user of [U.hana.id, U.faris.id, U.maha.id, U.noura.id]) {
        await actAs(q, user);
        await expect(insertPrompt(q, user, P.tariq, 'overloaded:other')).rejects.toThrow(/row-level security/);
        await expect(insertPrompt(q, U.layla.id, P.tariq, 'overloaded:other')).rejects.toThrow(/row-level security/);
        expect(await q("update people_prompt set status = 'talked', answered_at = now() where id = $1 returning id", [id])).toEqual([]);
      }
      await actAs(q, U.layla.id);
      await expect(q('delete from people_prompt where id = $1', [id])).rejects.toThrow(/permission denied/);
      await expect(q('update people_prompt set facts = $1 where id = $2', [{}, id])).rejects.toThrow(/permission denied/);
      await expect(q('update people_prompt set owner_user_id = $1 where id = $2', [U.hana.id, id])).rejects.toThrow(/permission denied/);
    });
  });

  it('answering a prompt is audited by id alone, so the audit log tells an admin nothing about who or why', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      const id = (await insertPrompt(q, U.layla.id, P.tariq))[0]!.id as string;
      expect(await q("update people_prompt set status = 'talked', answered_at = now() where id = $1 returning status", [id])).toEqual([{ status: 'talked' }]);
      await actAs(q, U.maha.id);
      const audit = await q("select action, subject_id, details from audit_event where subject_type = 'people_prompt'");
      expect(audit).toEqual([{ action: 'people_prompt.answer', subject_id: id, details: {} }]);
    });
  });

  it('the other organisation’s prompt stays with its own manager', async () => {
    await app.as(OTHER.pm.id, OTHER.org, async (q) => {
      expect(await q('select id from people_prompt')).toEqual([{ id: OTHER.prompt }]);
    });
  });
});

describe('the audit trail and live updates', () => {
  it('a check-in is audited by ids, without the confidence or the note', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      await checkIn(q, 'ux', P.dana, 'will_miss', null, 'The clinicians cannot meet until April.');
      await actAs(q, U.maha.id);
      const row = (await q("select details from audit_event where action = 'commitment.check_in' order by at desc, cmin::text::bigint desc limit 1"))[0]!;
      expect(row.details).toEqual({ task: planId('ux'), person: P.dana, recorded_for: true, draft: null });
    });
  });
});
