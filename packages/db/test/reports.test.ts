/**
 * The status, the sponsor's questions and reports (migrations 0026 and 0027, docs/reports-and-sponsor.md
 * sections 9, 11, 12, 13 and 16, docs/architecture.md sections 3.9 and 4.1): who reads and writes each
 * new table, role by role; one status that no one writes directly, recorded only on the evidence as it
 * stands and read in full by the managers; the project manager's note; the budget as totals; the
 * questions addressed to the sponsor; reports changing only while a draft, approved only as their
 * figures and flagged entries allow, and shared in the app only with roles that may read all of them;
 * live links; templates and the logo; saved custom reports; comments no guest or observer reads;
 * "Since you last looked" and its bounds; the report jobs and the worker's sweep.
 */
import { customBlockRule, MEASURES, type Measure, type ReportAudience } from '@almodeer/domain';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { roleUrl } from '../scripts/env';
import { planId } from '../seed/plan';
import { Conn, DEMO, OTHER, TEST_DB, U, prepareTestDatabase, type Query } from './harness';
import { FIXTURE, OBSERVER, TITLES, addObserver, insertRegisterFixture } from './registers-fixture';
import { BUDGET_FIGURES, MILESTONE_FIGURES, NOTE, REPORTS, REPORT_TABLES, SNAPSHOT, STATUS_FIGURES, TODAY, WRITTEN, draftReport, insertReportFixture } from './reports-fixture';

let app: Conn;
let owner: pg.Client;
/** The table owner again, for what a test writes beside a person's own acts and doesn't keep. */
let kept: Conn;

/** An auditor from outside, invited to the project as an observer: an organisation guest. */
const AUDITOR = { id: '01a230a2-0000-7000-8000-0000000000c2', email: 'auditor@outside.example', name: 'Outside auditor' } as const;

beforeAll(async () => {
  await prepareTestDatabase();
  owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
  await owner.connect();
  await addObserver(owner);
  await owner.query('insert into auth."user" (id, name, email, email_verified) values ($1, $2, $3, true)', [AUDITOR.id, AUDITOR.name, AUDITOR.email]);
  await owner.query('insert into app_user (id, email, name, email_verified) values ($1, $2, $3, true)', [AUDITOR.id, AUDITOR.email, AUDITOR.name]);
  await owner.query("insert into membership (id, org_id, user_id, role) values (app.uuidv7(), $1, $2, 'guest')", [DEMO.org, AUDITOR.id]);
  await owner.query("insert into project_member (id, org_id, project_id, user_id, role, party_id) values (app.uuidv7(), $1, $2, $3, 'observer', $4)", [
    DEMO.org, DEMO.project, AUDITOR.id, DEMO.partyClient,
  ]);
  await insertRegisterFixture(owner);
  await insertReportFixture(owner);
  app = await Conn.open('app');
  kept = await Conn.open('owner');
}, 60_000);

afterAll(async () => {
  await app?.close();
  await kept?.close();
  await owner?.end();
});

const P = DEMO.people;
const count = async (q: Query, text: string, params?: unknown[]) => Number((await q(text, params))[0]!.n);
const rows = (q: Query, table: string) => count(q, `select count(*) as n from ${table}`);
const actAs = (q: Query, userId: string) => q("select set_config('app.user_id', $1, true)", [userId]);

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

/** Everyone the tests read as, with their part on the project. */
const EVERYONE = [
  ['Layla Haddad (project manager)', U.layla.id],
  ['Hana Aziz (co-manager)', U.hana.id],
  ['Yousef Karim (team member)', U.yousef.id],
  ['Omar Saleh (sponsor)', U.omar.id],
  ['Salma Rahman (client representative)', U.salma.id],
  ['Rami Aoun (vendor representative)', U.rami.id],
  ['the observer', OBSERVER.id],
  ['the outside auditor (observer, organisation guest)', AUDITOR.id],
  ['Faris Nasser (owner, no project role)', U.faris.id],
  ['Maha Qasim (admin, no project role)', U.maha.id],
  ['Noura Al-Faisal (portfolio lead, no project role)', U.noura.id],
] as const;
type Who = (typeof EVERYONE)[number][0];

/** How many rows of each new table each person reads, with the fixture as written. */
const READS: Record<(typeof REPORT_TABLES)[number], Partial<Record<Who, number>>> = {
  status_snapshot: { 'Layla Haddad (project manager)': 1, 'Hana Aziz (co-manager)': 1 },
  status_note: { 'Layla Haddad (project manager)': 1, 'Hana Aziz (co-manager)': 1, 'Yousef Karim (team member)': 1, 'Omar Saleh (sponsor)': 1, 'the observer': 1 },
  last_seen: {},
  report_template: { 'Layla Haddad (project manager)': 1, 'Hana Aziz (co-manager)': 1, 'Faris Nasser (owner, no project role)': 1, 'Maha Qasim (admin, no project role)': 1 },
  report: { 'Layla Haddad (project manager)': 4, 'Hana Aziz (co-manager)': 4 },
  report_figure: { 'Layla Haddad (project manager)': 5, 'Hana Aziz (co-manager)': 5 },
  report_link: { 'Layla Haddad (project manager)': 1, 'Hana Aziz (co-manager)': 1 },
  report_file: { 'Layla Haddad (project manager)': 1, 'Hana Aziz (co-manager)': 1 },
  // None is open again in the fixture; who reads one is in "live links".
  report_reopened: {},
  report_given: { 'Layla Haddad (project manager)': 1, 'Hana Aziz (co-manager)': 1 },
  saved_report: { 'Layla Haddad (project manager)': 1, 'Hana Aziz (co-manager)': 1, 'Yousef Karim (team member)': 1, 'Omar Saleh (sponsor)': 1 },
  comment: { 'Layla Haddad (project manager)': 8, 'Hana Aziz (co-manager)': 8, 'Yousef Karim (team member)': 4, 'Omar Saleh (sponsor)': 6 },
};

describe('who reads the new tables', () => {
  it('each person reads exactly what their role allows of every table step 3c adds', async () => {
    for (const [who, id] of EVERYONE) {
      await app.as(id, DEMO.org, async (q) => {
        for (const table of REPORT_TABLES) expect([who, table, await rows(q, table)]).toEqual([who, table, READS[table][who] ?? 0]);
      });
    }
  });

  it('the comments a team member and the sponsor read are those on subjects they read: never another party’s report, an entry they are not named in, or a question not theirs', async () => {
    const ids = (q: Query) => q('select id from comment order by id').then((r) => r.map((x) => x.id as string).sort());
    const C = REPORTS.comments;
    await app.as(U.yousef.id, DEMO.org, async (q) => {
      // The status, the weekly status shared with the team, and the hosting risk they own; not the monthly report, the client's, or Annex A.
      expect(await ids(q)).toEqual([C.omarOnStatus, C.laylaOnStatus, C.laylaOnWeekly, C.yousefOnHosting].sort());
    });
    await app.as(U.omar.id, DEMO.org, async (q) => {
      // The status, the monthly report shared with the sponsor, both risks and the question addressed to them; not the client's report or the team's weekly.
      expect(await ids(q)).toEqual([C.omarOnStatus, C.laylaOnStatus, C.omarOnMonthly, C.yousefOnHosting, C.laylaOnAnnex, C.omarOnQuestion].sort());
    });
  });

  it('Salma Rahman reads no comment on the report sent to Qamar Health Cluster, though they read the report; neither does an observer on the report shared with observers', async () => {
    await app.as(U.salma.id, DEMO.org, async (q) => {
      expect((await q('select id from app.shared_outgoing($1)', [DEMO.project])).map((r) => r.id)).toEqual([REPORTS.client]);
      expect(await q('select id from comment')).toEqual([]);
      expect(await q('select app.reads_comment_subject($1, $2, $3) as r', ['report', REPORTS.client, DEMO.project])).toEqual([{ r: false }]);
    });
    await app.as(OBSERVER.id, DEMO.org, async (q) => {
      expect((await q('select id from app.shared_outgoing($1)', [DEMO.project])).map((r) => r.id)).toEqual([REPORTS.weekly]);
      expect(await q('select id from comment')).toEqual([]);
    });
  });

  it('the token’s hash is never read through the app role, not even by the project manager', async () => {
    await expect(app.as(U.layla.id, DEMO.org, (q) => q('select token_hash from report_link'))).rejects.toThrow(/permission denied/);
    await app.as(U.layla.id, DEMO.org, async (q) => {
      expect(await q('select report_id, open_count from report_link')).toEqual([{ report_id: REPORTS.client, open_count: 0 }]);
    });
  });

  it('the other organisation reads one of each of its rows, and none of the demo’s; the demo reads none of its', async () => {
    await app.as(OTHER.pm.id, OTHER.org, async (q) => {
      for (const table of REPORT_TABLES) expect([table, await rows(q, table)]).toEqual([table, 1]);
    });
    await app.as(U.layla.id, DEMO.org, async (q) => {
      for (const table of REPORT_TABLES) expect([table, await count(q, `select count(*) as n from ${table} where org_id = $1`, [OTHER.org])]).toEqual([table, 0]);
    });
  });
});

describe('one status for everyone', () => {
  const reasons = JSON.stringify(SNAPSHOT.reasons);
  const fingerprint = async (q: Query, day = TODAY) => (await q('select fingerprint from app.status_evidence($1, $2)', [DEMO.project, day]))[0]?.fingerprint as string | undefined;
  const record = (q: Query, fp: string | undefined, over: Partial<{ status: string; since: string; reasons: string; day: string }> = {}) =>
    q('select * from app.record_status($1, $2, $3, $4, $5, $6, $7, $8, $9, 1)', [
      DEMO.project, over.day ?? TODAY, fp, over.status ?? SNAPSHOT.status, over.since ?? SNAPSHOT.since, SNAPSHOT.likely, SNAPSHOT.earliest, SNAPSHOT.latest, over.reasons ?? reasons,
    ]);

  it('no role inserts, changes or deletes a snapshot directly, and not even the table owner changes or deletes one', async () => {
    for (const [who, id] of EVERYONE) {
      await app.as(id, DEMO.org, async (raw) => {
        const q = guarded(raw);
        await expect(
          q(
            `insert into status_snapshot (id, org_id, project_id, status, since_on, computed_on, rule_version, evidence_key)
             values (app.uuidv7(), $1, $2, 'on_track', $3, $3, 1, repeat('a', 64))`,
            [DEMO.org, DEMO.project, TODAY],
          ),
          who,
        ).rejects.toThrow(/permission denied/);
        await expect(q("update status_snapshot set status = 'on_track'"), who).rejects.toThrow(/permission denied/);
        await expect(q('delete from status_snapshot'), who).rejects.toThrow(/permission denied/);
      });
    }
    await owner.query('begin');
    try {
      await expect(owner.query("update status_snapshot set status = 'on_track' where id = $1", [WRITTEN.snapshot])).rejects.toThrow(/only added/);
    } finally {
      await owner.query('rollback');
    }
    await owner.query('begin');
    try {
      await expect(owner.query('delete from status_snapshot where id = $1', [WRITTEN.snapshot])).rejects.toThrow(/only added/);
    } finally {
      await owner.query('rollback');
    }
  });

  it('app.record_status appends only when the status, its day, the finish or the reasons change, only for a manager, and records no one', async () => {
    await app.as(U.hana.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      // The server records the status as a manager of the project, whoever's request runs the rule: nobody else records it.
      const fp = await fingerprint(q);
      for (const id of [U.omar.id, U.yousef.id, OBSERVER.id, U.maha.id, U.salma.id]) {
        await actAs(q, id);
        await expect(record(q, fp), id).rejects.toThrow(/project not found/);
      }
      await actAs(q, U.hana.id);
      // The same snapshot, its reasons in another order, adds nothing.
      const [same] = await record(q, await fingerprint(q), { reasons: JSON.stringify([...SNAPSHOT.reasons].reverse()) });
      expect(same).toEqual({ snapshot_id: WRITTEN.snapshot, appended: false });
      // A change the rule found is recorded, and nothing names who recorded it.
      const [changed] = await record(q, await fingerprint(q), {
        reasons: JSON.stringify([...SNAPSHOT.reasons, { key: 'owed_work_at_risk', count: 1, counting: false, from: TODAY }]),
      });
      expect(changed!.appended).toBe(true);
      await actAs(q, U.layla.id);
      expect(Object.keys((await q('select * from status_snapshot where id = $1', [changed!.snapshot_id]))[0]!).sort()).toEqual(
        // Phase 4a's replay and outside view (migration 0101) name no one either: dates, counts and paces only.
        ['computed_at', 'computed_on', 'earliest_on', 'evidence_key', 'id', 'latest_on', 'likely_on', 'org_id', 'project_id', 'reasons', 'replay', 'replay_managers', 'rule_version', 'since_on', 'status'].sort(),
      );
      expect(await count(q, 'select count(*) as n from status_snapshot')).toBe(2);
    });
  });

  it('a snapshot computed from other evidence, for a day before the latest, or with reasons the rule does not write, is refused', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const before = await fingerprint(q);
      // A task's progress changes the evidence, so a snapshot computed before it is refused.
      await q('update plan_task set percent_complete = 70, status = $2, version = version + 1 where id = $1', [planId('sdd'), 'in_progress']);
      await expect(record(q, before, { status: 'off_track' })).rejects.toThrow(/evidenceChanged/);
      await expect(record(q, 'f'.repeat(64))).rejects.toThrow(/evidenceChanged/);
      await expect(record(q, await fingerprint(q, '2027-03-09'), { day: '2027-03-09', status: 'on_track', since: '2027-03-01' })).rejects.toThrow(/staleDay/);
      const now = await fingerprint(q);
      for (const bad of [
        // The confidence reason never names a task, an entry or a person.
        [{ key: 'owed_work_at_risk', count: 1, counting: true, from: TODAY, ids: [planId('ux')] }],
        // A reason that applies at once is never still building up.
        [{ key: 'contract_date_missed', count: 1, counting: false, from: TODAY }],
        // A reason holds no amount, no name and no words.
        [{ key: 'spent_over_budget', count: 1, counting: true, from: TODAY, amount: '40650000' }],
        [{ key: 'contract_date_missed', count: 1, counting: true, from: TODAY, ids: [P.dana] }, { key: 'contract_date_missed', count: 1, counting: true, from: TODAY }],
        [{ key: 'made_up', count: 1, counting: true, from: TODAY }],
      ]) {
        await expect(record(q, now, { reasons: JSON.stringify(bad) }), JSON.stringify(bad)).rejects.toThrow(/badReasons/);
      }
    });
  });

  it('app.status_evidence is the managers’ alone, the same for both, names no person and counts confidence only', async () => {
    const read = (id: string) => app.as(id, DEMO.org, async (q) => (await q('select evidence, fingerprint from app.status_evidence($1, $2)', [DEMO.project, TODAY]))[0]);
    const layla = await read(U.layla.id);
    expect(await read(U.hana.id)).toEqual(layla);
    // Its budget totals and Schedule reach nobody else at the database: not the team, the sponsor, observers, the leaders or a guest.
    for (const id of [U.yousef.id, U.omar.id, OBSERVER.id, U.faris.id, U.maha.id, U.noura.id, U.salma.id, U.rami.id, AUDITOR.id]) expect([id, await read(id)]).toEqual([id, undefined]);
    const text = JSON.stringify(layla!.evidence);
    for (const person of Object.values(P)) expect(text).not.toContain(person);
    for (const user of Object.values(U)) expect(text).not.toContain(user.id);
    const checkins = (await owner.query('select id from commitment_checkin where project_id = $1', [DEMO.project])).rows.map((r) => r.id as string);
    for (const id of checkins) expect(text).not.toContain(id);
    expect(text).not.toMatch(/at_risk|will_miss|"likely"|"sure"/);
    expect(Object.keys(layla!.evidence as object).sort()).toEqual(
      ['acceptances', 'baseline', 'budget', 'confidence', 'day', 'duties', 'facts', 'links', 'parties', 'payments', 'project', 'requests', 'tasks'].sort(),
    );
    for (const c of (layla!.evidence as { confidence: Record<string, unknown>[] }).confidence) expect(Object.keys(c).sort()).toEqual(['count', 'on']);
  });

  it('readiness reads the report rules’ dates through app.report_rule_dates: the same for every reader of readiness, with no amount, task, person or fact’s fields', async () => {
    const read = (id: string) => app.as(id, DEMO.org, async (q) => (await q('select app.report_rule_dates($1) as d', [DEMO.project]))[0]!.d);
    const layla = await read(U.layla.id);
    expect(Object.keys(layla as object).sort()).toEqual(['facts', 'project', 'rules']);
    for (const id of [U.hana.id, U.yousef.id, U.omar.id, OBSERVER.id, U.faris.id, U.maha.id, U.noura.id]) expect([id, await read(id)]).toEqual([id, layla]);
    for (const id of [U.salma.id, U.rami.id, AUDITOR.id]) expect([id, await read(id)]).toEqual([id, null]);
    expect(JSON.stringify(layla)).not.toMatch(/Minor|budget|percent|"fields"/);
  });

  it('counts a commitment owed to a party whose owner says at risk, and none on internal work', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      const confidence = async () => (await q('select evidence->$2 as c from app.status_evidence($1, $3)', [DEMO.project, 'confidence', '2027-03-12']))[0]!.c;
      // Dana's at risk on the UX design is internal work: it counts nowhere.
      expect(await confidence()).toEqual([{ on: '2027-03-03', count: 0 }]);
      // Integration complete is owed to Qamar; Yousef owns it and says at risk on 11 March.
      await actAs(q, U.yousef.id);
      await q("select app.check_in($1, $2, 'at_risk', null, null, null, '2027-03-11')", [planId('m3'), P.yousef]);
      await actAs(q, U.layla.id);
      expect(await confidence()).toEqual([{ on: '2027-03-03', count: 0 }, { on: '2027-03-11', count: 1 }]);
      // Back to likely the next day.
      await actAs(q, U.yousef.id);
      await q("select app.check_in($1, $2, 'likely', null, null, null, '2027-03-12')", [planId('m3'), P.yousef]);
      await actAs(q, U.layla.id);
      expect(await confidence()).toEqual([{ on: '2027-03-03', count: 0 }, { on: '2027-03-11', count: 1 }, { on: '2027-03-12', count: 0 }]);
    });
  });

  it('app.project_status gives the managers every reason, the readers the reasons that count, the leaders the status with its likely finish alone, and guests nothing', async () => {
    const status = (id: string) => app.as(id, DEMO.org, async (q) => (await q('select * from app.project_status($1)', [DEMO.project]))[0]);
    const layla = (await status(U.layla.id))!;
    expect(layla).toMatchObject({ status: 'at_risk', note: NOTE, note_status: 'at_risk', note_by_name: 'Layla Haddad', snapshot_id: WRITTEN.snapshot });
    expect((layla.reasons as { key: string }[]).map((r) => r.key).sort()).toEqual(['contract_date_missed', 'cost_forecast_over', 'likely_after_contract']);
    expect(await status(U.hana.id)).toEqual(layla);
    for (const id of [U.yousef.id, U.omar.id, OBSERVER.id]) {
      expect(await status(id)).toEqual({ ...layla, reasons: [SNAPSHOT.reasons[0]] });
    }
    // Faris, Maha and Noura read the word, since when, when it was updated and, from Phase 5c, the likely finish (E127): nothing else.
    for (const id of [U.faris.id, U.maha.id, U.noura.id]) {
      const row = (await status(id))!;
      expect(Object.entries(row).filter(([, v]) => v !== null).map(([k]) => k).sort()).toEqual(['likely_on', 'since_on', 'status', 'updated_at']);
      expect(row.likely_on).toEqual(layla.likely_on);
    }
    for (const id of [U.salma.id, U.rami.id, AUDITOR.id]) expect(await status(id)).toBeUndefined();
  });

  it('app.status_changes lists the snapshots after a moment, to the readers of the status, and the word alone to the leaders', async () => {
    await app.as(U.yousef.id, DEMO.org, async (q) => {
      expect((await q('select status from app.status_changes($1, $2)', [DEMO.project, '2000-01-01']))).toEqual([{ status: 'at_risk' }]);
      expect(await q('select status from app.status_changes($1, now())', [DEMO.project])).toEqual([]);
    });
    await app.as(U.noura.id, DEMO.org, async (q) => {
      expect(await q('select snapshot_id, status, likely_on from app.status_changes($1, null)', [DEMO.project])).toEqual([{ snapshot_id: null, status: 'at_risk', likely_on: null }]);
    });
    for (const id of [U.salma.id, AUDITOR.id]) {
      await app.as(id, DEMO.org, async (q) => expect(await q('select * from app.status_changes($1, null)', [DEMO.project])).toEqual([]));
    }
  });
});

describe('the project manager’s note', () => {
  const note = (q: Query, snapshot: string, body = 'Acceptance expected next week.') =>
    q('insert into status_note (id, org_id, project_id, snapshot_id, body, written_by) values (app.uuidv7(), $1, $2, $3, $4, app.user_id()) returning written_by', [
      DEMO.org, DEMO.project, snapshot, body,
    ]);

  it('is written by the project manager alone, under the latest snapshot, as themselves, and never changed or deleted', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      expect(await note(q, WRITTEN.snapshot)).toEqual([{ written_by: U.layla.id }]);
      await expect(note(q, WRITTEN.snapshot, ' ')).rejects.toThrow(/check constraint/);
      await expect(note(q, WRITTEN.snapshot, 'x'.repeat(501))).rejects.toThrow(/check constraint/);
      await expect(q("update status_note set body = 'Changed'")).rejects.toThrow(/permission denied/);
      await expect(q('delete from status_note')).rejects.toThrow(/permission denied/);
      for (const id of [U.hana.id, U.yousef.id, U.omar.id, U.salma.id, U.maha.id]) {
        await actAs(q, id);
        await expect(note(q, WRITTEN.snapshot)).rejects.toThrow(/row-level security/);
      }
    });
  });

  it('a note under a snapshot that is no longer the latest is refused', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const [{ fingerprint }] = (await q('select fingerprint from app.status_evidence($1, $2)', [DEMO.project, TODAY])) as [{ fingerprint: string }];
      await q("select * from app.record_status($1, $2, $3, 'off_track', $2, null, null, null, '[]', 1)", [DEMO.project, TODAY, fingerprint]);
      await expect(note(q, WRITTEN.snapshot)).rejects.toThrow(/staleSnapshot/);
      const [{ snapshot_id }] = (await q('select snapshot_id from app.project_status($1)', [DEMO.project])) as [{ snapshot_id: string }];
      await note(q, snapshot_id);
      // The newest note shows, with the status it was written under.
      expect(await q('select note, note_status, status from app.project_status($1)', [DEMO.project])).toEqual([
        { note: 'Acceptance expected next week.', note_status: 'off_track', status: 'off_track' },
      ]);
    });
  });
});

describe('the budget as totals', () => {
  it('the managers and the sponsor read the totals and the forecast to completion of docs/reports-and-sponsor.md section 7.5; nobody else reads anything', async () => {
    for (const id of [U.layla.id, U.hana.id, U.omar.id]) {
      await app.as(id, DEMO.org, async (q) => {
        expect(await q('select * from app.budget_summary($1)', [DEMO.project])).toEqual([
          {
            currency: 'SAR',
            budget_minor: '360000000',
            spent_minor: '40650000',
            work_done_minor: '37440000',
            costs_to: expect.any(Date),
            as_budgeted_minor: '363210000',
            at_rate_minor: '390865385',
            lines: 7,
            costs: 3,
          },
        ]);
      });
    }
    for (const [who, id] of EVERYONE.filter(([, id]) => ![U.layla.id, U.hana.id, U.omar.id].includes(id as never))) {
      await app.as(id, DEMO.org, async (q) => expect([who, await q('select * from app.budget_summary($1)', [DEMO.project])]).toEqual([who, []]));
    }
  });

  it('after journey R5’s import of SAR 64,000.00 on Build and integrate, the forecast at the rate so far is SAR 4,524,038.46', async () => {
    await app.as(U.hana.id, DEMO.org, async (q) => {
      await q(
        "insert into cost_entry (id, org_id, project_id, line_id, amount_minor, incurred_on, description, created_by) select app.uuidv7(), org_id, project_id, id, 6400000, '2027-03-07', 'Integration costs', $1 from budget_line where name = 'Build and integrate'",
        [U.hana.id],
      );
      expect(await q('select spent_minor, at_rate_minor from app.budget_summary($1)', [DEMO.project])).toEqual([{ spent_minor: '47050000', at_rate_minor: '452403846' }]);
    });
  });

  it('gives no forecast at the rate so far before the work done reaches 5% of the budget', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      await q("update plan_task set percent_complete = 0, status = 'not_started', version = version + 1 where parent_id in (select id from plan_task where name in ('Start-up', 'Design'))");
      expect(await q('select work_done_minor, as_budgeted_minor, at_rate_minor from app.budget_summary($1)', [DEMO.project])).toEqual([
        { work_done_minor: '0', as_budgeted_minor: '400650000', at_rate_minor: null },
      ]);
    });
  });
});

describe('questions addressed to the sponsor', () => {
  const decide = (q: Query, id: string, option: string, reason: string) =>
    q("select app.decide_decision($1, (select version from decision where id = $1), $2, $3, '{}', null, null, '{}', $4) as v", [id, option, reason, TODAY]);

  it('Omar Saleh reads the two questions Layla Haddad asked them, and approves the second developer with a one-line reason', async () => {
    await app.as(U.omar.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      expect((await q('select id, asks, decide_by::text from decision where addressed_to_person_id is not null order by decide_by')).map((r) => [r.id, r.asks, r.decide_by])).toEqual([
        [REPORTS.secondDeveloper, 'approve', '2027-03-15'],
        [REPORTS.interfaceSpecification, 'escalate', '2027-03-24'],
      ]);
      await expect(decide(q, REPORTS.secondDeveloper, 'approve', 'Yes, for eight weeks.\nNo longer.')).rejects.toThrow(/oneLineReason/);
      await expect(decide(q, REPORTS.secondDeveloper, 'take_on', 'Yes.')).rejects.toThrow(/unknownOption/);
      await decide(q, REPORTS.secondDeveloper, 'approve', 'Yes, for eight weeks, inside the budget for the build.');
      await decide(q, REPORTS.interfaceSpecification, 'take_on', 'I will raise it with Qamar’s sponsor on Sunday.');
      expect(await q('select chosen_option, decided_by from decision where id = $1', [REPORTS.secondDeveloper])).toEqual([{ chosen_option: 'approve', decided_by: U.omar.id }]);
      // Nothing else is theirs to decide, even a decision that involves them, and nothing is theirs to edit.
      await expect(decide(q, FIXTURE.sponsorDecision, 'o1', 'The sponsor.')).rejects.toThrow(/only the project manager decides/);
      expect(await q("update decision set context = 'Changed' returning id")).toEqual([]);
    });
  });

  it('the co-manager prepares a question that the sponsor does not read until the project manager asks it; once asked it stays as asked', async () => {
    await app.as(U.hana.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const options = JSON.stringify([{ id: 'approve', label: 'approve', origin: 'code', consequence: null }, { id: 'decline', label: 'decline', origin: 'code', consequence: null }]);
      const [{ id }] = (await q(
        `insert into decision (id, org_id, project_id, kind, question, options, raised_on, addressed_to_person_id, asks, created_by)
         values (app.uuidv7(), $1, $2, 'general', 'Approve the hosting company?', $3, $4, $5, 'approve', $6) returning id`,
        [DEMO.org, DEMO.project, options, TODAY, P.omar, U.hana.id],
      )) as [{ id: string }];
      await expect(q('update decision set asked_at = now() where id = $1', [id])).rejects.toThrow(/only the project manager asks/);
      await actAs(q, U.omar.id);
      expect(await q('select id from decision where id = $1', [id])).toEqual([]);
      await expect(decide(q, id, 'approve', 'Yes.')).rejects.toThrow(/only the project manager decides/);
      await actAs(q, U.layla.id);
      expect(await q('update decision set asked_at = now() where id = $1 returning asked_by', [id])).toEqual([{ asked_by: U.layla.id }]);
      await expect(q("update decision set question = 'Approve another company?' where id = $1", [id])).rejects.toThrow(/askedChanged/);
      await expect(q('update decision set asked_at = null where id = $1', [id])).rejects.toThrow(/stays asked/);
      await actAs(q, U.omar.id);
      expect(await q('select question from decision where id = $1', [id])).toEqual([{ question: 'Approve the hosting company?' }]);
    });
  });

  it('a question goes only to the sponsor, on a general decision, with the choices its kind offers', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const ask = (person: string, asks: string, ids: string[], kind = 'general') =>
        q(
          `insert into decision (id, org_id, project_id, kind, question, options, raised_on, addressed_to_person_id, asks, asked_at, created_by)
           values (app.uuidv7(), $1, $2, $3, 'A question?', $4, $5, $6, $7, now(), $8)`,
          [DEMO.org, DEMO.project, kind, JSON.stringify(ids.map((i) => ({ id: i, label: i, origin: 'code', consequence: null }))), TODAY, person, asks, U.layla.id],
        );
      await expect(ask(P.yousef, 'approve', ['approve', 'decline'])).rejects.toThrow(/notSponsor/);
      await expect(ask(P.omar, 'approve', ['yes', 'no'])).rejects.toThrow(/askOptions/);
      await expect(ask(P.omar, 'escalate', ['approve', 'decline'])).rejects.toThrow(/askOptions/);
      await expect(ask(P.omar, 'approve', ['approve', 'decline'], 'slip')).rejects.toThrow(/check constraint/);
      await ask(P.omar, 'escalate', ['take_on', 'back_to_project']);
    });
  });
});

describe('reports change only while a draft', () => {
  it('the managers draft and edit; nobody else writes a report or a figure', async () => {
    await app.as(U.hana.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      expect(await q("update report_figure set edited = '2' where report_id = $1 returning edited_by", [REPORTS.draft])).toEqual([]);
      await draftReport(q, { id: '01a2309f-0000-7000-8000-0000000000e1', kind: 'monthly', audience: 'sponsor', title: 'Monthly report', blocks: ['heading'], figures: MILESTONE_FIGURES, by: U.hana.id });
      // A figure edited by hand keeps the value computed, and records who edited it.
      expect(
        await q("update report_figure set edited = '2' where report_id = $1 returning computed, edited, edited_by, edited_at is not null as at", ['01a2309f-0000-7000-8000-0000000000e1']),
      ).toEqual([{ computed: 1, edited: 2, edited_by: U.hana.id, at: true }]);
      for (const id of [U.yousef.id, U.omar.id, U.salma.id, U.maha.id]) {
        await actAs(q, id);
        await expect(
          draftReport(q, { id: '01a2309f-0000-7000-8000-0000000000e2', kind: 'monthly', audience: 'sponsor', title: 'Monthly report', blocks: ['heading'], by: id }),
        ).rejects.toThrow(/row-level security/);
        expect(await q("update report set kind = 'monthly' returning outgoing_id")).toEqual([]);
        expect(await q("update report_figure set edited = '9' returning id")).toEqual([]);
      }
    });
  });

  it('a sent report and its figures never change, and no report is deleted', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await expect(q("update report set audience = 'team' where outgoing_id = $1", [REPORTS.monthly])).rejects.toThrow(/only a draft report changes/);
      await expect(q("update report_figure set edited = '1' where report_id = $1", [REPORTS.monthly])).rejects.toThrow(/only a draft report changes/);
      await expect(q('delete from report_figure where report_id = $1', [REPORTS.monthly])).rejects.toThrow(/only a draft report changes/);
      await expect(
        q("insert into report_figure (id, org_id, project_id, report_id, key, label, unit, source) values (app.uuidv7(), $1, $2, $3, 'x', 'X', 'count', '{\"measure\": \"tasks\"}')", [
          DEMO.org, DEMO.project, REPORTS.monthly,
        ]),
      ).rejects.toThrow(/only a draft report changes/);
      await expect(q('delete from report where outgoing_id = $1', [REPORTS.draft])).rejects.toThrow(/permission denied/);
      await expect(q("update outgoing set recipients = '[]' where id = $1", [REPORTS.monthly])).rejects.toThrow(/permission denied/);
    });
  });

  it('a report document has its report row, and the audience fits the kind', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await expect(
        q("insert into report (outgoing_id, org_id, project_id, kind, audience) values ($1, $2, $3, 'sponsor_summary', 'team')", [REPORTS.draft, DEMO.org, DEMO.project]),
      ).rejects.toThrow(/duplicate key|report_audience_kind/);
      await expect(
        draftReport(q, { id: '01a2309f-0000-7000-8000-0000000000e3', kind: 'client_progress', audience: 'sponsor', title: 'Progress', blocks: [], by: U.layla.id }),
      ).rejects.toThrow(/report_audience_kind/);
    });
    // Committed without its row, a report document is refused at the end of the transaction.
    await expect(
      app.commitAs(U.layla.id, DEMO.org, (q) =>
        q("insert into outgoing (id, org_id, project_id, kind, title, language, content, created_by) values (app.uuidv7(), $1, $2, 'report', 'Report', 'en', '{}', $3)", [
          DEMO.org, DEMO.project, U.layla.id,
        ]),
      ),
    ).rejects.toThrow(/has its report row/);
  });

  it('only reports and closure packs (migration 0108) may be written in both languages, and minutes still wait for step 3e', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await draftReport(q, { id: '01a2309f-0000-7000-8000-0000000000e4', kind: 'monthly', audience: 'sponsor', title: 'Both', language: 'both', blocks: [], by: U.layla.id });
      await expect(
        q("insert into outgoing (id, org_id, project_id, kind, title, language, to_party_id, change_request_id, decision_id, content, created_by) values (app.uuidv7(), $1, $2, 'change_request', 'CR', 'both', $3, $4, $5, '{}', $6)", [
          DEMO.org, DEMO.project, DEMO.partyClient, FIXTURE.change, FIXTURE.requestDecision, U.layla.id,
        ]),
      ).rejects.toThrow(/outgoing_language_5a/);
      await expect(
        q("insert into outgoing (id, org_id, project_id, kind, title, language, content, created_by) values (app.uuidv7(), $1, $2, 'minutes', 'Minutes', 'en', '{}', $3)", [
          DEMO.org, DEMO.project, U.layla.id,
        ]),
      ).rejects.toThrow(/outgoing_kind_5a/);
    });
  });
});

describe('approving a report', () => {
  const id = '01a2309f-0000-7000-8000-0000000000e5';
  const approve = (q: Query) => q('select app.approve_outgoing($1, (select version from outgoing where id = $1)) as v', [id]);
  const content = (q: Query) => q('select content from outgoing where id = $1', [id]).then((r) => r[0]!.content as Record<string, unknown>);
  const setContent = (q: Query, c: unknown) => q('update outgoing set content = $2, version = version + 1 where id = $1', [id, JSON.stringify(c)]);

  it('Hana adds the internal risk on the delay penalty to a client progress report: approval is refused until it is included on purpose, and the fingerprint covers that choice', async () => {
    await app.as(U.hana.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await draftReport(q, {
        id,
        kind: 'client_progress',
        audience: 'client',
        title: 'Progress report 2',
        toParty: DEMO.partyClient,
        blocks: ['heading', 'milestones', 'risks'],
        figures: MILESTONE_FIGURES,
        entries: [FIXTURE.risk('annex'), FIXTURE.risk('penalty')],
        by: U.hana.id,
      });
      await actAs(q, U.layla.id);
      expect((await q('select title from register_entry where id = $1', [FIXTURE.risk('penalty')]))[0]!.title).toBe(TITLES.penalty);
      await expect(approve(q)).rejects.toThrow(/flaggedNotIncluded/);
      const c = await content(q);
      await setContent(q, { ...c, includedOnPurpose: [FIXTURE.risk('penalty')] });
      const before = (await q('select content_hash from outgoing where id = $1', [id]))[0]!.content_hash;
      await approve(q);
      const [approval] = await q('select content_hash from outgoing_approval where outgoing_id = $1', [id]);
      expect(approval!.content_hash).toBe(before);
      // The choice is in the content the fingerprint covers: without it, the fingerprint differs.
      expect(before).not.toBe((await q("select encode(sha256(convert_to($1::jsonb::text, 'UTF8')), 'hex') as h", [JSON.stringify(c)]))[0]!.h);
    });
  });

  it('a client report holding the status, the budget or decisions needs them included on purpose; what the project manager needs never goes to a client', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await draftReport(q, { id, kind: 'steering_pack', audience: 'client', title: 'Pack', toParty: DEMO.partyClient, blocks: ['heading', 'status', 'budget'], figures: BUDGET_FIGURES, by: U.layla.id });
      await expect(approve(q)).rejects.toThrow(/flaggedNotIncluded/);
      const c = await content(q);
      await setContent(q, { ...c, includedOnPurpose: ['status', 'budget'] });
      await approve(q);
      await q('select app.reopen_outgoing($1, (select version from outgoing where id = $1))', [id]);
      await setContent(q, { ...c, blocks: [...(c.blocks as unknown[]), { key: 'needs_from_sponsor' }], includedOnPurpose: ['status', 'budget', 'needs_from_sponsor'] });
      await expect(approve(q)).rejects.toThrow(/notForAudience/);
    });
  });

  it('budget figures never go in a team report, even on purpose', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await draftReport(q, { id, kind: 'weekly_status', audience: 'team', title: 'Weekly', blocks: ['heading'], figures: BUDGET_FIGURES, included: ['budget'], by: U.layla.id });
      await expect(approve(q)).rejects.toThrow(/notForAudience/);
    });
  });

  it('a figure row changed without the content is refused; a figure edited after reopening approves with a new fingerprint', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await draftReport(q, { id, kind: 'monthly', audience: 'sponsor', title: 'Monthly', blocks: ['heading', 'milestones'], figures: MILESTONE_FIGURES, by: U.layla.id });
      await approve(q);
      const first = (await q('select content_hash from outgoing where id = $1', [id]))[0]!.content_hash;
      await q('select app.reopen_outgoing($1, (select version from outgoing where id = $1))', [id]);
      // Hana edits the figure by hand, but the content still shows the value computed.
      await actAs(q, U.hana.id);
      await q("update report_figure set edited = '2' where report_id = $1", [id]);
      await actAs(q, U.layla.id);
      await expect(approve(q)).rejects.toThrow(/figuresChanged/);
      const c = await content(q);
      await setContent(q, { ...c, figures: { 'milestones.late': { value: 2, edited: true, label: 'Milestones late' } } });
      await approve(q);
      const approvals = await q('select content_hash from outgoing_approval where outgoing_id = $1 order by approved_at', [id]);
      expect(approvals.map((a) => a.content_hash)).toEqual([first, expect.not.stringMatching(first as string)]);
    });
  });

  it('the status, its day and the finish forecast are never edited by hand, whoever writes the figure; any other figure may be', async () => {
    await app.as(U.hana.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await draftReport(q, { id, kind: 'monthly', audience: 'sponsor', title: 'Monthly', blocks: ['heading', 'status', 'milestones'], figures: [...STATUS_FIGURES, ...MILESTONE_FIGURES], by: U.hana.id });
      for (const [key, value] of [['status.word', '"on_track"'], ['status.since', '"2027-03-01"'], ['forecast.likely', '"2027-08-31"']]) {
        await expect(q('update report_figure set edited = $3::jsonb where report_id = $1 and key = $2', [id, key, value]), key).rejects.toThrow(/report_figure_computed_only/);
      }
      await q("update report_figure set edited = '2' where report_id = $1 and key = 'milestones.late'", [id]);
      expect(await q('select key from report_figure where report_id = $1 and edited is not null', [id])).toEqual([{ key: 'milestones.late' }]);
    });
  });

  it('a block the database does not know, an entry not of the project, and a client report to no client are refused', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await draftReport(q, { id, kind: 'monthly', audience: 'sponsor', title: 'Monthly', blocks: ['heading', 'rings'], by: U.layla.id });
      await expect(approve(q)).rejects.toThrow(/unknownBlock/);
      await setContent(q, { kind: 'report', blocks: [{ key: 'risks' }], entries: [OTHER.entry], includedOnPurpose: [] });
      await expect(approve(q)).rejects.toThrow(/unknownEntry/);
      await setContent(q, { kind: 'report', blocks: [{ key: 'risks' }], entries: [FIXTURE.draftAssumption], includedOnPurpose: [] });
      await expect(approve(q)).rejects.toThrow(/unknownEntry/);
      await q("update report set kind = 'steering_pack', audience = 'client' where outgoing_id = $1", [id]);
      await setContent(q, { kind: 'report', blocks: [{ key: 'heading' }] });
      await expect(approve(q)).rejects.toThrow(/audienceParty/);
      await q('update outgoing set to_party_id = $2, version = version + 1 where id = $1', [id, DEMO.partyVendor]);
      await expect(approve(q)).rejects.toThrow(/audienceParty/);
    });
  });
});

describe('sharing a report in the app when it is marked sent', () => {
  const id = '01a2309f-0000-7000-8000-0000000000e6';
  const recipients = JSON.stringify([{ name: 'Omar Saleh', party: 'Sarab Systems', personId: P.omar }]);
  const send = (q: Query, roles: string[], who: string | null = recipients) =>
    q("select app.mark_outgoing_sent($1, (select version from outgoing where id = $1), $2, $3::project_role[], null, null, $4) as v", [id, TODAY, roles, who]);

  it('Layla marks the monthly report sent to Omar: the team and observer ticks are refused while it holds budget figures, on the sheet and by the database', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await draftReport(q, {
        id,
        kind: 'monthly',
        audience: 'sponsor',
        title: 'Monthly report',
        blocks: ['heading', 'status', 'budget', 'risks', 'decisions', 'needs_from_sponsor'],
        figures: BUDGET_FIGURES,
        entries: [FIXTURE.risk('testing')],
        by: U.layla.id,
      });
      await q('select app.approve_outgoing($1, 1)', [id]);
      expect(await q('select role, reason from app.report_share_refusals($1)', [id])).toEqual([
        { role: 'team', reason: 'budget' },
        { role: 'team', reason: 'decisions' },
        { role: 'team', reason: 'internal_entries' },
        { role: 'team', reason: 'needs_from_sponsor' },
        { role: 'observer', reason: 'budget' },
        { role: 'observer', reason: 'internal_entries' },
        { role: 'observer', reason: 'needs_from_sponsor' },
      ]);
      await expect(send(q, ['sponsor', 'team'])).rejects.toThrow(/shareRefused/);
      await expect(send(q, ['observer'])).rejects.toThrow(/shareRefused/);
      await expect(send(q, ['sponsor'], null)).rejects.toThrow(/recipientsRequired/);
      await expect(send(q, ['sponsor'], JSON.stringify([{ name: 'Omar Saleh' }]))).rejects.toThrow(/badRecipients/);
      await send(q, ['sponsor']);
      expect(await q('select shared_with_roles::text[] as shared_with_roles, recipients from outgoing where id = $1', [id])).toEqual([
        { shared_with_roles: ['sponsor'], recipients: [{ name: 'Omar Saleh', party: 'Sarab Systems', personId: P.omar }] },
      ]);
      // Only the managers see the reasons.
      await actAs(q, U.omar.id);
      expect(await q('select * from app.report_share_refusals($1)', [id])).toEqual([]);
    });
  });

  it('budget figures never reach the team, even included on purpose for a sponsor report; what was included for a team report counts for the team only', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await draftReport(q, { id, kind: 'monthly', audience: 'sponsor', title: 'Monthly', blocks: ['heading', 'budget'], figures: BUDGET_FIGURES, included: ['budget'], by: U.layla.id });
      await q('select app.approve_outgoing($1, 1)', [id]);
      await expect(send(q, ['team'])).rejects.toThrow(/shareRefused/);
      await q('select app.cancel_outgoing($1, (select version from outgoing where id = $1))', [id]);
      const team = '01a2309f-0000-7000-8000-0000000000e7';
      await draftReport(q, {
        id: team,
        kind: 'weekly_status',
        audience: 'team',
        title: 'Weekly',
        blocks: ['heading', 'risks', 'decisions'],
        entries: [FIXTURE.risk('hosting')],
        included: ['decisions', FIXTURE.risk('hosting')],
        by: U.layla.id,
      });
      await q('select app.approve_outgoing($1, 1)', [team]);
      expect(await q('select role, reason from app.report_share_refusals($1)', [team])).toEqual([{ role: 'observer', reason: 'internal_entries' }]);
      await expect(q("select app.mark_outgoing_sent($1, 2, $2, '{team,observer}', null, null, $3)", [team, TODAY, recipients])).rejects.toThrow(/shareRefused/);
      await q("select app.mark_outgoing_sent($1, 2, $2, '{team,sponsor}', null, null, $3)", [team, TODAY, recipients]);
      await actAs(q, U.yousef.id);
      expect((await q('select id from app.shared_outgoing($1)', [DEMO.project])).map((r) => r.id)).toContain(team);
    });
  });

  it('counts any amount a report holds as budget figures, the status’s included, and refuses the team and observers change requests too', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const refusals = (report: string) => q('select role, reason from app.report_share_refusals($1)', [report]);
      const status = (amounts: unknown) => ({ key: 'status', reasons: [{ key: 'spent_over_budget', amounts }], money: { currency: 'SAR', digits: 2 } });
      const named = { spentMinor: '370650000', plannedMinor: '360000000', currency: 'SAR', digits: 2 };
      // A sponsor's report whose status names the costs entered against the budget.
      await draftReport(q, { id, kind: 'weekly_status', audience: 'sponsor', title: 'Weekly', blocks: ['heading', 'status'], figures: STATUS_FIGURES, by: U.layla.id });
      const c = await q('select content from outgoing where id = $1', [id]).then((r) => r[0]!.content as Record<string, unknown>);
      await q('update outgoing set content = $2, version = version + 1 where id = $1', [id, JSON.stringify({ ...c, blocks: [{ key: 'heading' }, status(named)] })]);
      await q('select app.approve_outgoing($1, (select version from outgoing where id = $1))', [id]);
      expect(await refusals(id)).toEqual([
        { role: 'team', reason: 'budget' },
        { role: 'observer', reason: 'budget' },
      ]);
      await expect(send(q, ['team'])).rejects.toThrow(/shareRefused/);
      await expect(send(q, ['observer'])).rejects.toThrow(/shareRefused/);
      // The same status without the amounts may be shared with them.
      await q('select app.reopen_outgoing($1, (select version from outgoing where id = $1))', [id]);
      await q('update outgoing set content = $2, version = version + 1 where id = $1', [id, JSON.stringify({ ...c, blocks: [{ key: 'heading' }, status(null)] })]);
      await q('select app.approve_outgoing($1, (select version from outgoing where id = $1))', [id]);
      expect(await refusals(id)).toEqual([]);
      await q('select app.cancel_outgoing($1, (select version from outgoing where id = $1))', [id]);
      // A payment's amount is an amount too, and change requests are the managers'.
      const other = '01a2309f-0000-7000-8000-0000000000e8';
      await draftReport(q, {
        id: other,
        kind: 'monthly',
        audience: 'sponsor',
        title: 'Monthly',
        blocks: ['heading', 'payments', 'changes'],
        figures: [{ key: 'payments.request_1.amount', label: 'Payment request 1: amount', unit: 'minor', measure: 'payment_request', computed: '96000000' }],
        by: U.layla.id,
      });
      await q('select app.approve_outgoing($1, 1)', [other]);
      expect(await refusals(other)).toEqual([
        { role: 'team', reason: 'budget' },
        { role: 'team', reason: 'changes' },
        { role: 'team', reason: 'payments' },
        { role: 'observer', reason: 'budget' },
        { role: 'observer', reason: 'changes' },
      ]);
      // A team report never holds the amounts its status could name, even on purpose.
      const team = '01a2309f-0000-7000-8000-0000000000e9';
      await draftReport(q, { id: team, kind: 'weekly_status', audience: 'team', title: 'Weekly', blocks: ['heading'], by: U.layla.id });
      const tc = await q('select content from outgoing where id = $1', [team]).then((r) => r[0]!.content as Record<string, unknown>);
      await q('update outgoing set content = $2, version = version + 1 where id = $1', [team, JSON.stringify({ ...tc, blocks: [{ key: 'heading' }, status(named)], includedOnPurpose: ['status'] })]);
      await expect(q('select app.approve_outgoing($1, (select version from outgoing where id = $1))', [team])).rejects.toThrow(/notForAudience/);
      await q('update outgoing set content = $2, version = version + 1 where id = $1', [team, JSON.stringify({ ...tc, blocks: [{ key: 'heading' }, status(null)] })]);
      await q('select app.approve_outgoing($1, (select version from outgoing where id = $1))', [team]);
    });
  });

  it('a saved custom report’s values follow their measures’ rules on approval and when the report is shared', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const custom = (measure: string, unit = 'count', computed: unknown = 2) => ({ key: `custom.saved.r0_m0`, label: `Saved: ${measure}`, unit, measure, computed });
      const draft = async (report: string, kind: string, audience: string, measure: string, included: string[] = [], unit?: string, computed?: unknown) => {
        await draftReport(q, { id: report, kind, audience, title: 'With a custom report', blocks: ['heading', 'custom'], figures: [custom(measure, unit, computed)], included, by: U.layla.id });
        await q("update report_figure set source = source || jsonb_build_object('savedReportId', $2::text, 'keys', '[]'::jsonb) where report_id = $1", [report, REPORTS.saved]);
      };
      const approve = (report: string) => q('select app.approve_outgoing($1, (select version from outgoing where id = $1))', [report]);
      // A team report never holds the costs entered, even on purpose; open risks only on purpose.
      const team = '01a2309f-0000-7000-8000-0000000000ea';
      await draft(team, 'weekly_status', 'team', 'spent', ['custom'], 'minor', '100000');
      await expect(approve(team)).rejects.toThrow(/notForAudience/);
      const risks = '01a2309f-0000-7000-8000-0000000000eb';
      await draft(risks, 'weekly_status', 'team', 'risks_open');
      await expect(approve(risks)).rejects.toThrow(/flaggedNotIncluded/);
      await q("update outgoing set content = jsonb_set(content, '{includedOnPurpose}', '[\"custom\"]'), version = version + 1 where id = $1", [risks]);
      await approve(risks);
      // Counting risks takes in entries not marked safe to share outside: observers are refused; the team got it on purpose.
      expect(await q('select role, reason from app.report_share_refusals($1)', [risks])).toEqual([{ role: 'observer', reason: 'internal_entries' }]);
      // Change requests are the managers': the team and observers are refused a sponsor's report counting them.
      const changes = '01a2309f-0000-7000-8000-0000000000ec';
      await draft(changes, 'monthly', 'sponsor', 'change_requests');
      await approve(changes);
      expect(await q('select role, reason from app.report_share_refusals($1)', [changes])).toEqual([
        { role: 'team', reason: 'changes' },
        { role: 'observer', reason: 'changes' },
      ]);
    });
  });

  it('marking a scheduled report sent marks its rule’s date done; each date of a rule is prepared once', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const [{ id: rule }] = (await q(
        `insert into due_rule (id, org_id, project_id, kind, mode, label, owed_by, source, every_n, every_unit, first_on, confirmed_by, confirmed_on,
           communication_item_id, audience_party_id, language, owner_person_id)
         values (app.uuidv7(), $1, $2, 'report', 'repeats', 'Progress report', 'supplier', 'manager', 2, 'weeks', '2027-03-11', $3, $4, $5, $6, 'en', $7) returning id`,
        [DEMO.org, DEMO.project, U.layla.id, TODAY, FIXTURE.message('report'), DEMO.partyClient, P.hana],
      )) as [{ id: string }];
      await draftReport(q, { id, kind: 'client_progress', audience: 'client', title: 'Progress report 2', toParty: DEMO.partyClient, blocks: ['heading'], by: U.layla.id });
      await q("update outgoing set rule_id = $2, occurs_on = '2027-03-11', version = version + 1 where id = $1", [id, rule]);
      await expect(
        q(
          "insert into outgoing (id, org_id, project_id, kind, title, language, rule_id, occurs_on, content, created_by) values (app.uuidv7(), $1, $2, 'report', 'Again', 'en', $3, '2027-03-11', '{}', $4)",
          [DEMO.org, DEMO.project, rule, U.layla.id],
        ),
      ).rejects.toThrow(/duplicate key/);
      await q("insert into due_mark (id, org_id, project_id, rule_id, occurs_on, status, marked_by) values (app.uuidv7(), $1, $2, $3, '2027-03-11', 'not_needed', $4)", [
        DEMO.org, DEMO.project, rule, U.layla.id,
      ]);
      await q('select app.approve_outgoing($1, (select version from outgoing where id = $1))', [id]);
      await send(q, []);
      expect(await q('select status, marked_by from due_mark where rule_id = $1', [rule])).toEqual([{ status: 'done', marked_by: U.layla.id }]);
      // A rule's documents are reports scheduled by report rules; a rule of the communication plan schedules a report row; a report rule's owner is on our side.
      const [{ id: duty }] = (await q(
        "insert into due_rule (id, org_id, project_id, mode, label, owed_by, source, every_n, every_unit, first_on, confirmed_by, confirmed_on) values (app.uuidv7(), $1, $2, 'repeats', 'Duty', 'supplier', 'manager', 2, 'weeks', '2027-03-11', $3, $4) returning id",
        [DEMO.org, DEMO.project, U.layla.id, TODAY],
      )) as [{ id: string }];
      await expect(q("update outgoing set rule_id = $2, occurs_on = '2027-03-25' where id = $1", [REPORTS.draft, duty])).rejects.toThrow(/scheduled by a report rule/);
      await expect(q('update due_rule set owner_person_id = $2 where id = $1', [rule, P.salma])).rejects.toThrow(/on our side/);
      await expect(q('update due_rule set communication_item_id = $2 where id = $1', [rule, FIXTURE.message('standup')])).rejects.toThrow(/schedules a report/);
    });
  });
});

describe('live links', () => {
  const token = 'L'.repeat(43);
  const anonymous = <T>(fn: (q: Query) => Promise<T>) => app.as(null, null, fn);
  /** An open by a holder with no session, kept, as the page's request is. */
  const opened = <T>(fn: (q: Query) => Promise<T>) => app.commitAs(null, null, fn);

  it('a holder with no session reads the frozen, approved version, and each open is counted and audited with ids only', async () => {
    const page = await opened((q) => q('select * from app.report_by_link($1)', [REPORTS.token]));
    expect(page).toHaveLength(1);
    expect(page[0]).toMatchObject({
      available: true,
      org_name: 'Sarab Systems',
      project_name: 'Qamar patient portal',
      party_name: 'Qamar Health Cluster',
      title: 'Progress report 1',
      report_kind: 'client_progress',
      audience: 'client',
      approved_by_name: 'Layla Haddad',
      sent_on: expect.any(Date),
    });
    await opened((q) => q('select * from app.report_by_link($1)', [REPORTS.token]));
    await app.as(U.layla.id, DEMO.org, async (q) => {
      expect(await q('select open_count, first_opened_at <= last_opened_at as ordered from report_link where id = $1', [WRITTEN.link])).toEqual([{ open_count: 2, ordered: true }]);
      await actAs(q, U.faris.id);
      const audit = await q("select actor_user_id, details from audit_event where action = 'report_link.open' and subject_id = $1", [WRITTEN.link]);
      expect(audit).toHaveLength(2);
      // Which version each opening showed is in the log.
      const [{ id: approval }] = (await owner.query('select id from outgoing_approval where outgoing_id = $1', [REPORTS.client])).rows as [{ id: string }];
      for (const a of audit) expect(a).toEqual({ actor_user_id: null, details: { report: REPORTS.client, approval } });
    });
  });

  it('the project manager alone makes a link, for an approved report, from a 32-byte token, for 1 to 90 days and 30 by default', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const [made] = await q('select link_id, expires_at - now() as life from app.make_report_link($1, $2)', [REPORTS.monthly, token]);
      expect(made!.life).toMatchObject({ days: 30 });
      expect(await q('select token_hash = encode(sha256(convert_to($2, \'UTF8\')), \'hex\') as stored from report_link where id = $1', [made!.link_id, token]).catch((e: Error) => e.message)).toMatch(
        /permission denied/,
      );
      for (const days of [0, 91]) await expect(q('select * from app.make_report_link($1, $2, $3)', [REPORTS.monthly, 'M'.repeat(43), days])).rejects.toThrow(/linkDays/);
      await expect(q('select * from app.make_report_link($1, $2, 7)', [REPORTS.monthly, 'short'])).rejects.toThrow(/badToken/);
      await expect(q('select * from app.make_report_link($1, $2, 7)', [REPORTS.draft, 'N'.repeat(43)])).rejects.toThrow(/notApproved/);
      await expect(q('select * from app.make_report_link($1, $2, 7)', [REPORTS.monthly, token])).rejects.toThrow(/duplicate key/);
      await actAs(q, U.hana.id);
      await expect(q('select * from app.make_report_link($1, $2, 7)', [REPORTS.monthly, 'P'.repeat(43)])).rejects.toThrow(/only the project manager/);
      for (const id of [U.omar.id, U.yousef.id, U.salma.id]) {
        await actAs(q, id);
        await expect(q('select * from app.make_report_link($1, $2, 7)', [REPORTS.monthly, 'Q'.repeat(43)])).rejects.toThrow(/not found/);
      }
    });
  });

  it('an expired, revoked or unknown link serves nothing', async () => {
    const read = () => anonymous((q) => q('select available, org_name, title, content from app.report_by_link($1)', [REPORTS.token]));
    const closed = [{ available: false, org_name: 'Sarab Systems', title: null, content: null }];
    // Expired: the link was made 8 days ago for 7 days.
    await owner.query('begin');
    try {
      await owner.query("update report_link set created_at = now() - interval '8 days', expires_at = now() - interval '1 day' where id = $1", [WRITTEN.link]);
      const expired = await owner.query('select available, org_name, title, content from app.report_by_link($1)', [REPORTS.token]);
      expect(expired.rows).toEqual(closed);
    } finally {
      await owner.query('rollback');
    }
    await app.as(U.layla.id, DEMO.org, async (q) => {
      await q('select app.revoke_report_link($1)', [WRITTEN.link]);
      expect(await q('select * from app.report_by_link($1)', [REPORTS.token]).then((r) => r.map((x) => [x.available, x.content]))).toEqual([[false, null]]);
    });
    expect(await anonymous((q) => q('select * from app.report_by_link($1)', ['Z'.repeat(43)]))).toEqual([]);
    expect(await anonymous((q) => q('select * from app.report_by_link($1)', ['not a token']))).toEqual([]);
    expect(await read()).toEqual([{ available: true, org_name: 'Sarab Systems', title: 'Progress report 1', content: expect.objectContaining({ kind: 'report' }) }]);
  });

  /** Reads a link as whoever holds it does, inside the transaction of a test that is not kept. */
  const shown = async (q: Query, by = token) => (await q('select available, title, content, approved_at, replaces_at from app.report_by_link($1)', [by]))[0]!;
  const blocksOf = (r: Record<string, unknown>) => (r.content as { blocks: { key: string }[] } | null)?.blocks.map((b) => b.key) ?? null;
  const ID = '01a2309f-0000-7000-8000-0000000000e8';
  const version = async (q: Query) => (await q('select version from outgoing where id = $1', [ID]))[0]!.version as number;
  const approve = async (q: Query) => q('select app.approve_outgoing($1, $2)', [ID, await version(q)]);
  const reopen = async (q: Query) => q('select app.reopen_outgoing($1, $2)', [ID, await version(q)]);
  const say = (q: Query, blocks: string[], title = 'Monthly') =>
    q('update outgoing set title = $2, content = content || $3::jsonb, version = version + 1 where id = $1', [ID, title, JSON.stringify({ blocks: blocks.map((key) => ({ key })) })]);

  it('a link shows whatever was approved last: never a draft, while its report is open again what was approved before, and then what is approved next', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await draftReport(q, { id: ID, kind: 'monthly', audience: 'sponsor', title: 'Monthly', blocks: ['heading', 'budget'], by: U.layla.id });
      await approve(q);
      await q('select * from app.make_report_link($1, $2, 7)', [ID, token]);
      expect(await shown(q)).toMatchObject({ available: true, title: 'Monthly' });
      await reopen(q);
      await say(q, ['heading', 'summary'], 'Monthly report, March');
      // Not a word of the draft, neither its title nor its parts.
      const meanwhile = await shown(q);
      expect([meanwhile.available, meanwhile.title, blocksOf(meanwhile)]).toEqual([true, 'Monthly', ['heading', 'budget']]);
      // Its managers read what is kept of it, and nobody else does.
      for (const [who, id] of EVERYONE) {
        await actAs(q, id);
        expect([who, await rows(q, 'report_reopened')]).toEqual([who, who.startsWith('Layla') || who.startsWith('Hana') ? 1 : 0]);
      }
      await actAs(q, U.layla.id);
      await approve(q);
      // A part left out of the second approval is not in the link's answer either.
      const after = await shown(q);
      expect([after.available, after.title, blocksOf(after)]).toEqual([true, 'Monthly report, March', ['heading', 'summary']]);
      expect(JSON.stringify(after)).not.toContain('budget');
      expect(await rows(q, 'report_reopened')).toBe(0);
      // The log says which version each opening showed.
      const approvals = (await q('select id from outgoing_approval where outgoing_id = $1 order by approved_at, id', [ID])).map((a) => a.id);
      expect(approvals).toHaveLength(2);
      await actAs(q, U.faris.id);
      const log = await q("select details->>'approval' as approval from audit_event where action = 'report_link.open' and details->>'report' = $1 order by at, id", [ID]);
      expect(log.map((l) => l.approval)).toEqual([approvals[0], approvals[0], approvals[1]]);
    });
  });

  it('a version says which one it replaces: the last before it that somebody may have read, where it said something else', async () => {
    await kept.as(U.layla.id, DEMO.org, async (q) => {
      await draftReport(q, { id: ID, kind: 'monthly', audience: 'sponsor', title: 'Monthly', blocks: ['heading'], by: U.layla.id });
      // Three approvals, on 10, 12 and 14 March; `on` puts the latest on its day.
      const on = (day: string) => q('update outgoing_approval set approved_at = $2 where id = (select id from outgoing_approval where outgoing_id = $1 order by approved_at desc, id desc limit 1)', [ID, `2026-03-${day}T09:00:00Z`]);
      const replaces = async () => ((await shown(q)).replaces_at as Date | null)?.toISOString().slice(0, 10) ?? null;
      await approve(q);
      await on('10');
      await q('select * from app.make_report_link($1, $2, 7)', [ID, token]);
      expect(await replaces()).toBeNull();
      // Approved again as it was, it replaces nothing.
      await reopen(q);
      await approve(q);
      await on('11');
      expect(await replaces()).toBeNull();
      // Nobody has read the one of 12 March, so the one of 14 March replaces that of 11 March.
      await reopen(q);
      await say(q, ['heading', 'summary']);
      await approve(q);
      await on('12');
      await reopen(q);
      await say(q, ['heading', 'budget']);
      await approve(q);
      await on('14');
      expect(await replaces()).toBe('2026-03-11');
      // Whoever reads it in the app is told the same, and nobody else is told anything.
      const told = async (id: string) => {
        await actAs(q, id);
        return (await q('select * from app.report_corrected($1)', [ID])).length;
      };
      expect([await told(U.layla.id), await told(U.hana.id), await told(U.omar.id), await told(U.salma.id)]).toEqual([1, 1, 0, 0]);
      await actAs(q, U.layla.id);
      await q("select app.mark_outgoing_sent($1, $2, current_date, '{sponsor}'::project_role[], null, null, $3)", [ID, await version(q), JSON.stringify([{ name: 'Omar Saleh', party: 'Sarab Systems' }])]);
      expect([await told(U.omar.id), await told(U.yousef.id), await told(U.salma.id)]).toEqual([1, 0, 0]);
    });
  });

  it('a link that was stopped or is past its last day shows nothing, whatever is approved next', async () => {
    for (const end of ['stopped', 'expired']) {
      await kept.as(U.layla.id, DEMO.org, async (q) => {
        await draftReport(q, { id: ID, kind: 'monthly', audience: 'sponsor', title: 'Monthly', blocks: ['heading'], by: U.layla.id });
        await approve(q);
        const [{ link_id: link }] = (await q('select * from app.make_report_link($1, $2, 7)', [ID, token])) as [{ link_id: string }];
        await reopen(q);
        if (end === 'stopped') await q('select app.revoke_report_link($1)', [link]);
        else await q("update report_link set created_at = now() - interval '8 days', expires_at = now() - interval '1 day' where id = $1", [link]);
        expect([end, (await shown(q)).available]).toEqual([end, false]);
        await say(q, ['heading', 'summary']);
        await approve(q);
        expect([end, (await shown(q)).available]).toEqual([end, false]);
      });
    }
  });

  it('a link never opens a report for another company or another audience than it was made for, nor one that was cancelled', async () => {
    const second = '01a2309f-0000-7000-8000-0000000000e7';
    const other: [string, { kind: string; audience: string; toParty?: string }, (q: Query) => Promise<unknown>][] = [
      [
        'another company',
        { kind: 'client_progress', audience: 'client', toParty: DEMO.partyClient },
        async (q) => {
          await q("insert into party (id, org_id, project_id, name, kind) values ($1, $2, $3, 'Second Health Cluster', 'client')", [second, DEMO.org, DEMO.project]);
          await q('update outgoing set to_party_id = $2 where id = $1', [ID, second]);
        },
      ],
      ['another audience', { kind: 'weekly_status', audience: 'sponsor' }, (q) => q("update report set audience = 'team' where outgoing_id = $1", [ID])],
    ];
    for (const [what, made, change] of other) {
      await kept.as(U.layla.id, DEMO.org, async (q) => {
        await draftReport(q, { id: ID, ...made, title: 'Progress', blocks: ['heading'], by: U.layla.id });
        await approve(q);
        await q('select * from app.make_report_link($1, $2, 7)', [ID, token]);
        expect([what, (await shown(q)).available]).toEqual([what, true]);
        await reopen(q);
        await change(q);
        expect([what, (await shown(q)).available]).toEqual([what, false]);
        await approve(q);
        expect([what, (await shown(q)).available]).toEqual([what, false]);
      });
    }
    await kept.as(U.layla.id, DEMO.org, async (q) => {
      await draftReport(q, { id: ID, kind: 'monthly', audience: 'sponsor', title: 'Monthly', blocks: ['heading'], by: U.layla.id });
      await approve(q);
      await q('select * from app.make_report_link($1, $2, 7)', [ID, token]);
      await reopen(q);
      await q('select app.cancel_outgoing($1, $2)', [ID, await version(q)]);
      expect((await shown(q)).available).toBe(false);
      expect(await count(q, 'select count(*) as n from report_reopened where report_id = $1', [ID])).toBe(0);
    });
  });

  it('the first file made of an approval is the one that is kept, in each format and language, until something else is approved', async () => {
    const key = (c: string) => `${DEMO.org}/${c.repeat(64)}`;
    await kept.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await draftReport(q, { id: ID, kind: 'monthly', audience: 'sponsor', title: 'Monthly', blocks: ['heading'], by: U.layla.id });
      const latest = async () => (await q('select id from outgoing_approval where outgoing_id = $1 order by approved_at desc, id desc limit 1', [ID]))[0]?.id as string;
      const keep = async (c: string, format = 'pdf', language = 'en', approval?: string) =>
        (await q('select app.keep_report_file($1, $2, $3, $4::document_language, null, $5, $6) as key', [ID, approval ?? (await latest()), format, language, key(c), c.repeat(64)]))[0]!.key;
      await approve(q);
      const first = await latest();
      expect(await keep('1')).toBe(key('1'));
      expect(await keep('2')).toBe(key('1'));
      // The second, which nothing holds, leaves storage.
      expect(await q('select file_key from conversation_file_removed where file_key = any($1)', [[key('1'), key('2')]])).toEqual([{ file_key: key('2') }]);
      expect(await keep('3', 'docx')).toBe(key('3'));
      expect(await keep('4', 'pdf', 'ar')).toBe(key('4'));
      // Whoever has only a link is given a file of its own on our own side's papers, since ours says who prepared it.
      await q('select * from app.make_report_link($1, $2, 7)', [ID, token]);
      const byLink = async (c: string, approval = first) => (await q("select app.keep_linked_file($1, $2, 'en', $3, $4) as key", [token, approval, key(c), c.repeat(64)]))[0]!.key;
      expect((await q("select file_key from app.report_file_by_link($1, 'en')", [token]))[0]!.file_key).toBeNull();
      expect(await byLink('5')).toBe(key('5'));
      expect((await q("select file_key from app.report_file_by_link($1, 'en')", [token]))[0]!.file_key).toBe(key('5'));
      // None is kept of a draft, of an approval that another has replaced, or under another organisation's key.
      await expect(q("select app.keep_report_file($1, $2, 'pdf', 'en', null, $3, $4)", [ID, first, `${OTHER.org}/${'6'.repeat(64)}`, '6'.repeat(64)])).rejects.toThrow(/not a file of this organisation/);
      await reopen(q);
      await expect(keep('7')).rejects.toThrow(/approvalStale/);
      // Open again, whoever has the link still reads the file of what was approved.
      expect((await q("select file_key from app.report_file_by_link($1, 'en')", [token]))[0]!.file_key).toBe(key('5'));
      const files = () => count(q, 'select count(*) as n from report_file where report_id = $1', [ID]);
      expect(await files()).toBe(4);
      await say(q, ['heading', 'summary']);
      await approve(q);
      expect(await files()).toBe(0);
      await expect(keep('8', 'pdf', 'en', first)).rejects.toThrow(/approvalStale/);
      // One that was printed for the link before the second approval is kept under neither.
      expect(await byLink('6')).toBeNull();
      expect(await byLink('6', '00000000-0000-4000-8000-000000000000')).toBeNull();
      expect(await files()).toBe(0);
      expect(await keep('9')).toBe(key('9'));
      // The files that went leave storage once nothing holds them.
      const gone = (await q('select file_key from conversation_file_removed where file_key like $1 order by file_key', [`${DEMO.org}/%`])).map((r) => r.file_key);
      expect(gone).toEqual(expect.arrayContaining([key('1'), key('3'), key('4'), key('5'), key('6')]));
      expect(gone).not.toContain(key('9'));
    });
    for (const id of [U.omar.id, U.yousef.id, U.salma.id])
      await expect(
        app.as(id, DEMO.org, (q) => q("select app.keep_report_file($1, app.uuidv7(), 'pdf', 'en', null, $2, $3)", [REPORTS.client, key('1'), '1'.repeat(64)])),
      ).rejects.toThrow(/report not found/);
  });

  it('a file that another row still holds stays when the sweep meets it, and goes once none does', async () => {
    const key = (c: string) => `${DEMO.org}/${c.repeat(64)}`;
    await kept.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await draftReport(q, { id: ID, kind: 'monthly', audience: 'sponsor', title: 'Monthly', blocks: ['heading'], by: U.layla.id });
      await approve(q);
      const keep = async (c: string, format: string) =>
        (await q("select app.keep_report_file($1, (select id from outgoing_approval where outgoing_id = $1 order by approved_at desc, id desc limit 1), $2, 'en', null, $3, $4) as key", [ID, format, key(c), c.repeat(64)]))[0]!.key;
      const waiting = async () => (await q('select file_key from conversation_file_removed where file_key = any($1) order by file_key', [[key('1'), key('2'), key('3')]])).map((r) => r.file_key);
      /** What the worker is told to take out of storage, some time later. */
      const swept = async () => {
        await actAs(q, '');
        const keys = (await q("select file_key from app.sweep_conversation(now() + interval '1 minute') order by file_key")).map((r) => r.file_key);
        await actAs(q, U.layla.id);
        return keys;
      };
      await swept();
      expect(await keep('1', 'pdf')).toBe(key('1'));
      expect(await keep('2', 'docx')).toBe(key('2'));
      // Made as a PDF too, beside the one that is kept: its key goes on the list, and so does one that nothing holds.
      expect(await keep('2', 'pdf')).toBe(key('1'));
      expect(await keep('3', 'pdf')).toBe(key('1'));
      expect(await waiting()).toEqual([key('2'), key('3')]);
      expect(await swept()).toEqual([key('3')]);
      expect(await waiting()).toEqual([]);
      // Another approval lets all of them go.
      await reopen(q);
      await say(q, ['heading', 'summary']);
      await approve(q);
      expect(await swept()).toEqual([key('1'), key('2')]);
    });
  });

  it('only the project manager revokes a link', async () => {
    for (const id of [U.hana.id, U.omar.id]) {
      await expect(app.as(id, DEMO.org, (q) => q('select app.revoke_report_link($1)', [WRITTEN.link]))).rejects.toThrow(id === U.hana.id ? /only the project manager/ : /not found/);
    }
  });
});

describe('templates and the logo', () => {
  const upload = (q: Query, by: string, over: Partial<{ type: string; fields: string[]; usedFor: string }> = {}) =>
    q(
      `insert into report_template (id, org_id, name, file_key, sha256, file_type, fields, used_for, language, uploaded_by)
       values (app.uuidv7(), $1, 'Steering pack', 'templates/steering.pptx', repeat('2', 64), $2, $3, $4, 'en', $5) returning id`,
      [DEMO.org, over.type ?? 'pptx', over.fields ?? ['project.name', 'risks.top'], over.usedFor ?? 'report', by],
    );

  it('owners and admins upload and retire templates; a PDF, a file with no field and a minutes template are refused; managers read them, nobody else', async () => {
    await app.as(U.maha.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await upload(q, U.maha.id);
      await expect(upload(q, U.maha.id, { type: 'pdf' })).rejects.toThrow(/check constraint/);
      await expect(upload(q, U.maha.id, { fields: [] })).rejects.toThrow(/check constraint/);
      await expect(upload(q, U.maha.id, { fields: ['{{project.name}}'] })).rejects.toThrow(/check constraint/);
      await expect(upload(q, U.maha.id, { usedFor: 'minutes' })).rejects.toThrow(/report_template_used_for_3c/);
      expect(await q("update report_template set status = 'retired' where id = $1 returning status", [REPORTS.template])).toEqual([{ status: 'retired' }]);
      await expect(q("update report_template set file_key = 'other' where id = $1", [REPORTS.template])).rejects.toThrow(/permission denied/);
      for (const id of [U.layla.id, U.hana.id, U.yousef.id, U.noura.id]) {
        await actAs(q, id);
        await expect(upload(q, id)).rejects.toThrow(/row-level security/);
        expect(await q("update report_template set name = 'Renamed' returning id")).toEqual([]);
      }
      // A retired template is not picked again.
      await actAs(q, U.layla.id);
      await expect(
        draftReport(q, { id: '01a2309f-0000-7000-8000-0000000000e9', kind: 'monthly', audience: 'sponsor', title: 'M', blocks: [], by: U.layla.id, template: REPORTS.template }),
      ).rejects.toThrow(/templateRetired/);
    });
  });

  it('owners and admins set the logo; the organisation’s members read it; nobody else sets it', async () => {
    await app.as(U.maha.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await q("select app.set_organisation_logo('logos/sarab-logo.png', repeat('3', 64), 'image/png')");
      await expect(q("select app.set_organisation_logo('logos/sarab.gif', repeat('3', 64), 'image/gif')")).rejects.toThrow(/check constraint/);
      for (const id of [U.layla.id, U.omar.id, U.salma.id]) {
        await actAs(q, id);
        expect(await q('select logo_key, logo_type from organisation where id = $1', [DEMO.org])).toEqual([{ logo_key: 'logos/sarab-logo.png', logo_type: 'image/png' }]);
        await expect(q("select app.set_organisation_logo('logos/mine.png', repeat('4', 64), 'image/png')")).rejects.toThrow(/owners and admins/);
      }
      await actAs(q, U.faris.id);
      const [audit] = await q("select action, details from audit_event where action = 'organisation.logo'");
      expect(audit).toEqual({ action: 'organisation.logo', details: { type: 'image/png' } });
    });
  });
});

describe('saved custom reports', () => {
  it('reach an audience by the same rule in the database as in the app, for every measure of the catalogue', async () => {
    const rows = (await owner.query('select m, a::text as audience, app.custom_measure_rule(m, a) as rule from unnest($1::text[]) m, unnest(enum_range(null::report_audience)) a', [[...MEASURES]])).rows as { m: Measure; audience: ReportAudience; rule: string }[];
    expect(rows).toHaveLength(MEASURES.length * 3);
    for (const r of rows) expect([r.m, r.audience, r.rule]).toEqual([r.m, r.audience, customBlockRule([r.m], r.audience)]);
  });

  const save = (q: Query, by: string, query: unknown = { measures: ['tasks_late'], dimensions: ['party'], filters: [], period: { kind: 'this_year' } }) =>
    q("insert into saved_report (id, org_id, project_id, owner_id, name, query, catalogue_version) values (app.uuidv7(), $1, $2, $3, 'Delays by party', $4, 1) returning id", [
      DEMO.org, DEMO.project, by, JSON.stringify(query),
    ]);

  it('the managers save them; team members and the sponsor open them; nobody else reads or writes them', async () => {
    await app.as(U.hana.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await save(q, U.hana.id);
      await expect(save(q, U.layla.id)).rejects.toThrow(/row-level security/);
      await expect(save(q, U.hana.id, { measures: [], period: null })).rejects.toThrow(/check constraint/);
      await expect(save(q, U.hana.id, { measures: ['a', 'b', 'c', 'd'], period: null })).rejects.toThrow(/check constraint/);
      for (const id of [U.yousef.id, U.omar.id, U.salma.id, OBSERVER.id]) {
        await actAs(q, id);
        await expect(save(q, id)).rejects.toThrow(/row-level security/);
        expect(await q("update saved_report set name = 'Mine' returning id")).toEqual([]);
        expect(await q('delete from saved_report returning id')).toEqual([]);
      }
    });
  });
});

describe('comments', () => {
  const write = (q: Query, type: string, subject: string, body = 'A comment.') =>
    q('insert into comment (id, org_id, project_id, subject_type, subject_id, author_id, body) values (app.uuidv7(), $1, $2, $3, $4, app.user_id(), $5) returning author_id', [
      DEMO.org, DEMO.project, type, subject, body,
    ]);

  it('Omar Saleh writes on the status, a report shared with sponsors and a question to them; not on a report not shared with them', async () => {
    await app.as(U.omar.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      expect(await write(q, 'status_snapshot', WRITTEN.snapshot)).toEqual([{ author_id: U.omar.id }]);
      await write(q, 'report', REPORTS.monthly);
      await write(q, 'decision', REPORTS.interfaceSpecification);
      await expect(write(q, 'report', REPORTS.client)).rejects.toThrow(/row-level security/);
      await expect(write(q, 'report', REPORTS.weekly)).rejects.toThrow(/row-level security/);
      await expect(write(q, 'decision', FIXTURE.requestDecision)).rejects.toThrow(/row-level security/);
      // Written as themselves, whoever the row claims, and only added.
      expect(
        await q("insert into comment (id, org_id, project_id, subject_type, subject_id, author_id, body) values (app.uuidv7(), $1, $2, 'status_snapshot', $3, $4, 'As Layla.') returning author_id", [
          DEMO.org, DEMO.project, WRITTEN.snapshot, U.layla.id,
        ]),
      ).toEqual([{ author_id: U.omar.id }]);
      await expect(q("update comment set body = 'Changed'")).rejects.toThrow(/permission denied/);
      await expect(q('delete from comment')).rejects.toThrow(/permission denied/);
    });
  });

  it('Yousef Karim reads none on a report not shared with the team, and writes none there or on an entry they are not named in', async () => {
    await app.as(U.yousef.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      expect(await q('select id from comment where subject_id = $1', [REPORTS.monthly])).toEqual([]);
      await expect(write(q, 'report', REPORTS.monthly)).rejects.toThrow(/row-level security/);
      await expect(write(q, 'register_entry', FIXTURE.risk('annex'))).rejects.toThrow(/row-level security/);
      await write(q, 'register_entry', FIXTURE.risk('hosting'));
      await write(q, 'report', REPORTS.weekly);
    });
  });

  it('no client or vendor representative, observer or leader without a project role writes a comment', async () => {
    for (const id of [U.salma.id, U.rami.id, OBSERVER.id, AUDITOR.id, U.faris.id, U.maha.id]) {
      await app.as(id, DEMO.org, async (raw) => {
        const q = guarded(raw);
        await expect(write(q, 'status_snapshot', WRITTEN.snapshot)).rejects.toThrow(/row-level security/);
        await expect(write(q, 'report', REPORTS.client)).rejects.toThrow(/row-level security/);
      });
    }
  });

  it('a reply is on its subject, and an open decision deleted takes its comments with it; the owner changes none either', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await expect(
        q(
          "insert into comment (id, org_id, project_id, subject_type, subject_id, reply_to_id, author_id, body) values (app.uuidv7(), $1, $2, 'report', $3, $4, app.user_id(), 'Reply')",
          [DEMO.org, DEMO.project, REPORTS.monthly, REPORTS.comments.omarOnStatus],
        ),
      ).rejects.toThrow(/same subject/);
      await expect(write(q, 'decision', OTHER.decision)).rejects.toThrow(/own project|row-level security/);
      await write(q, 'decision', FIXTURE.sponsorDecision);
      await q('delete from decision where id = $1', [FIXTURE.sponsorDecision]);
      expect(await q('select id from comment where subject_id = $1', [FIXTURE.sponsorDecision])).toEqual([]);
    });
    await owner.query('begin');
    try {
      await expect(owner.query("update comment set body = 'Changed' where id = $1", [REPORTS.comments.omarOnStatus])).rejects.toThrow(/only added/);
    } finally {
      await owner.query('rollback');
    }
  });
});

describe('since you last looked', () => {
  const visit = (q: Query, space = 'today') => q('select * from app.visit_seen($1, $2)', [DEMO.project, space]).then((r) => r[0]!);

  it('a first visit starts the list, and a visit alone clears nothing; opening the last line, or Mark all as seen, moves seen_at to the newest line listed', async () => {
    await app.as(U.omar.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const first = await visit(q, 'sponsor_home');
      expect(first.first_visit).toBe(true);
      expect(first.opened).toEqual([]);
      const again = await visit(q, 'sponsor_home');
      expect(again).toEqual({ ...first, first_visit: false });
      const [a, b, c] = ['01a2309f-0000-7000-8000-0000000000a1', '01a2309f-0000-7000-8000-0000000000a2', '01a2309f-0000-7000-8000-0000000000a3'];
      const open = (line: string, unopened: string[]) =>
        q("select * from app.open_seen_line($1, 'sponsor_home', $2, $3, now() - interval '1 minute')", [DEMO.project, line, unopened]).then((r) => r[0]!);
      expect((await open(a, [a, b, c])).opened).toEqual([a]);
      expect(await visit(q, 'sponsor_home')).toMatchObject({ seen_at: first.seen_at, opened: [a] });
      expect((await open(b, [a, b, c])).opened).toEqual([a, b]);
      // Opening the last line clears the list, and seen_at never moves back.
      const cleared = await open(c, [a, b, c]);
      expect(cleared.opened).toEqual([]);
      expect((cleared.seen_at as Date).getTime()).toBeGreaterThanOrEqual((first.seen_at as Date).getTime());
      // Mark all as seen, never past now.
      const [{ seen }] = (await q("select app.mark_all_seen($1, 'sponsor_home', now() + interval '1 day') as seen, now() as now", [DEMO.project])) as [{ seen: Date }];
      expect(seen.getTime()).toBeLessThanOrEqual(Date.now() + 1000);
      await expect(visit(q, 'elsewhere')).rejects.toThrow(/check constraint/);
    });
  });

  it('weighs the window of at most 200 lines the person was shown, keeps only its ids opened, and only its owner reads it', async () => {
    await app.as(U.yousef.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await visit(q);
      const lines = Array.from({ length: 201 }, (_, i) => `01a2309f-0000-7000-8000-${String(i).padStart(12, '0')}`);
      const open = (line: string, window: string[]) => q("select seen_at, opened::text[] as opened from app.open_seen_line($1, 'today', $2, $3, now())", [DEMO.project, line, window]).then((r) => r[0]!);
      // A window holds 200 lines at most, and a line opened is one of those shown.
      await expect(open(lines[0]!, lines)).rejects.toThrow(/tooManyOpened/);
      const window = lines.slice(0, 200);
      await expect(open(lines[200]!, window)).rejects.toThrow(/lineNotShown/);
      for (const line of window.slice(0, 199)) await open(line, window);
      expect(((await visit(q)).opened as string[]).length).toBe(199);
      // Ids opened that the window shown no longer holds are let go, so they never pass the window.
      const later = [lines[200]!, ...window.slice(1)];
      expect(((await open(lines[200]!, later)).opened as string[]).length).toBe(199);
      // Opening the window's last line clears the list.
      expect((await open(window[199]!, later)).opened).toEqual([]);
      await expect(q("update last_seen set opened = '{}'")).rejects.toThrow(/permission denied/);
      await expect(q("insert into last_seen (org_id, project_id, user_id, space, seen_at) values ($1, $2, $3, 'run', now())", [DEMO.org, DEMO.project, U.yousef.id])).rejects.toThrow(
        /permission denied/,
      );
      expect(await rows(q, 'last_seen')).toBe(1);
      await actAs(q, U.layla.id);
      expect(await rows(q, 'last_seen')).toBe(0);
    });
  });

  it('app.changes_since gives Yousef Karim no line about Annex A and no budget change, and only task lines their task history shows', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const since = (await q("select now() - interval '1 microsecond' as t"))[0]!.t;
      await q("update register_entry set review_on = '2027-03-20' where id = $1", [FIXTURE.risk('annex')]);
      await q("update register_entry set review_on = '2027-03-21' where id = $1", [FIXTURE.risk('hosting')]);
      await q('update plan_task set duration = 20, version = version + 1 where id = $1', [planId('sdd')]);
      await q(
        "insert into cost_entry (id, org_id, project_id, line_id, amount_minor, incurred_on, description, created_by) select app.uuidv7(), org_id, project_id, id, 100000, $1, 'Licences', $2 from budget_line where name = 'Design'",
        [TODAY, U.layla.id],
      );
      // Dana's check-in recorded by the manager: never a line.
      await q("select app.check_in($1, $2, 'will_miss', null, 'The clinicians want another round.', null, $3)", [planId('ux'), P.dana, TODAY]);
      const lines = async () => (await q('select subject_type, subject_id, action, fields, actor_name, events from app.changes_since($1, $2)', [DEMO.project, since])) as {
        subject_type: string; subject_id: string | null; action: string; fields: string[] | null; actor_name: string | null; events: number;
      }[];
      const layla = await lines();
      expect(new Set(layla.map((l) => l.subject_type))).toEqual(new Set(['plan_task', 'register_entry', 'budget']));
      expect(layla.find((l) => l.subject_type === 'budget')).toMatchObject({ action: 'budget.costs', subject_id: null, actor_name: null, events: 1 });
      expect(JSON.stringify(layla)).not.toMatch(/commitment|check_in|100000|Licences|clinicians/);

      await actAs(q, U.yousef.id);
      const yousef = await lines();
      expect(yousef.filter((l) => l.subject_type === 'register_entry').map((l) => l.subject_id)).toEqual([FIXTURE.risk('hosting')]);
      expect(yousef.filter((l) => l.subject_type === 'budget')).toEqual([]);
      expect(JSON.stringify(yousef)).not.toContain(FIXTURE.risk('annex'));
      // Every task line is one the task's own history shows Yousef.
      for (const l of yousef.filter((x) => x.subject_type === 'plan_task')) {
        const history = (await q('select action, actor_name from app.task_history($1)', [l.subject_id])) as { action: string; actor_name: string }[];
        expect(history).toContainEqual({ action: l.action, actor_name: l.actor_name });
      }
      expect(yousef.find((l) => l.subject_id === planId('sdd'))).toMatchObject({ action: 'plan_task.update', fields: ['duration'], actor_name: 'Layla Haddad' });

      await actAs(q, U.omar.id);
      const omar = await lines();
      expect(omar.map((l) => l.subject_type).sort()).toEqual(['budget', 'plan_task', 'register_entry', 'register_entry']);
      expect(JSON.stringify(omar)).not.toMatch(/commitment|check_in|will_miss/);

      // An observer, the leaders without a project role and a vendor representative with no commitment of their side moved read nothing.
      for (const id of [OBSERVER.id, AUDITOR.id, U.faris.id, U.noura.id, U.rami.id]) {
        await actAs(q, id);
        expect([id, await lines()]).toEqual([id, []]);
      }
    });
  });

  it('gives anyone but the managers a register entry’s changes only from its confirming on', async () => {
    await app.as(U.hana.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const since = (await q("select now() - interval '1 microsecond' as t"))[0]!.t;
      const risk = '01a2309f-0000-7000-8000-0000000000f1';
      // Hana drafts a risk naming Yousef and rewords the draft; it is confirmed, then changed once more.
      await q(
        `insert into register_entry (id, org_id, project_id, kind, title, status, raised_on, named_person_ids, origin, created_by, fields)
         values ($1, $2, $3, 'risk', 'The test servers arrive late.', 'open', $4, array[$5]::uuid[], 'manager', $6, '{}')`,
        [risk, DEMO.org, DEMO.project, TODAY, P.yousef, U.hana.id],
      );
      await q("update register_entry set title = 'The test servers arrive late, so testing starts late.' where id = $1", [risk]);
      const changes = async () =>
        ((await q("select action from app.changes_since($1, $2) where subject_type = 'register_entry' and subject_id = $3 order by action", [DEMO.project, since, risk])) as { action: string }[]).map((r) => r.action);
      expect(await changes()).toEqual(['register_entry.change', 'register_entry.draft']);
      await q("update register_entry set state = 'confirmed' where id = $1", [risk]);
      for (const reader of [U.yousef.id, U.omar.id]) {
        await actAs(q, reader);
        expect([reader, await changes()]).toEqual([reader, ['register_entry.confirm']]);
      }
      // The managers read every change, the draft's included.
      await actAs(q, U.hana.id);
      expect(await changes()).toEqual(['register_entry.change', 'register_entry.confirm', 'register_entry.draft']);
      await q("update register_entry set review_on = '2027-03-24' where id = $1", [risk]);
      await actAs(q, U.yousef.id);
      expect(await changes()).toEqual(['register_entry.change', 'register_entry.confirm']);
    });
  });

  it('a client representative is told only when their own side’s commitment moved, with no name', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      const since = (await q("select now() - interval '1 microsecond' as t"))[0]!.t;
      // The design review is Salma's; the data task is Salma's too; the solution design is ours.
      await q('update plan_task set duration = 12, version = version + 1 where id = $1', [planId('review')]);
      await q("update plan_task set notes = 'Clause 7.1.', version = version + 1 where id = $1", [planId('data')]);
      await q('update plan_task set duration = 16, version = version + 1 where id = $1', [planId('sdd')]);
      await actAs(q, U.salma.id);
      expect(await q('select subject_id, fields, actor_id, actor_name from app.changes_since($1, $2)', [DEMO.project, since])).toEqual([
        { subject_id: planId('review'), fields: ['duration'], actor_id: null, actor_name: null },
      ]);
    });
  });

  it('reaches back at most 30 days, however early the moment asked for', async () => {
    await owner.query('begin');
    try {
      await owner.query("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [U.layla.id, DEMO.org]);
      await owner.query('update plan_task set duration = 18, version = version + 1 where id = $1', [planId('sdd')]);
      await owner.query('update plan_task set duration = 19, version = version + 1 where id = $1', [planId('ux')]);
      // The first change made 31 days ago, the second 29.
      await owner.query("update audit_event set at = now() - interval '31 days' where subject_id = $1 and action = 'plan_task.update'", [planId('sdd')]);
      await owner.query("update audit_event set at = now() - interval '29 days' where subject_id = $1 and action = 'plan_task.update'", [planId('ux')]);
      const lines = (await owner.query("select subject_id from app.changes_since($1, now() - interval '60 days')", [DEMO.project])).rows.map((r) => r.subject_id as string);
      expect(lines).toContain(planId('ux'));
      expect(lines).not.toContain(planId('sdd'));
    } finally {
      await owner.query('rollback');
    }
  });
});

describe('the report jobs and the worker’s sweep', () => {
  it('a prepare_report job names its rule’s date and version, and one is queued at a time for each date', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const job = (kind: string, subject: string, payload: unknown) =>
        q('insert into job (id, org_id, kind, subject_id, requested_by, payload) values (app.uuidv7(), $1, $2, $3, $4, $5)', [DEMO.org, kind, subject, U.layla.id, JSON.stringify(payload)]);
      const rule = '01a2309f-0000-7000-8000-0000000000d1';
      await job('prepare_report', rule, { on: '2027-03-11', version: 1 });
      await expect(job('prepare_report', rule, { on: '2027-03-11', version: 2 })).rejects.toThrow(/duplicate key/);
      await job('prepare_report', rule, { on: '2027-03-25', version: 1 });
      await expect(job('prepare_report', rule, { on: 'next week', version: 1 })).rejects.toThrow(/job_prepare_report/);
      await job('draft_report', REPORTS.draft, {});
      await job('custom_report_query', DEMO.project, {});
      await expect(job('send_report', rule, {})).rejects.toThrow(/job_kind_check/);
    });
  });

  it('Deputy’s log admits a report’s draft on its document and a custom report query on the project, and still holds back minutes', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const action = (task: string, type: string, subject: string) =>
        q("insert into assistant_action (id, org_id, project_id, task, subject_type, subject_id, requested_by, input_key, status) values (app.uuidv7(), $1, $2, $3, $4, $5, app.user_id(), repeat('a', 64), 'succeeded')", [
          DEMO.org, DEMO.project, task, type, subject,
        ]);
      await action('draft_report', 'outgoing', REPORTS.draft);
      await action('custom_report_query', 'project', DEMO.project);
      await expect(action('custom_report_query', 'outgoing', REPORTS.draft)).rejects.toThrow(/assistant_action_3ga/);
      await expect(action('draft_report', 'project', DEMO.project)).rejects.toThrow(/assistant_action_3ga/);
      await expect(action('draft_minutes', 'outgoing', REPORTS.draft)).rejects.toThrow(/assistant_action_3ga/);
    });
  });

  it('app.report_rules_to_sweep gives the worker the active report rules whose confirming manager still manages the project, ids only, and a signed-in caller nothing', async () => {
    await owner.query('begin');
    try {
      const rule = (by: string) =>
        owner.query(
          `insert into due_rule (id, org_id, project_id, kind, mode, label, owed_by, source, every_n, every_unit, first_on, confirmed_by, confirmed_on)
           values (app.uuidv7(), $1, $2, 'report', 'repeats', 'Report', 'supplier', 'manager', 2, 'weeks', '2027-03-11', $3, $4) returning id, version`,
          [DEMO.org, DEMO.project, by, TODAY],
        );
      const laylas = (await rule(U.layla.id)).rows[0];
      await rule(U.yousef.id);
      await owner.query("insert into due_rule (id, org_id, project_id, mode, label, owed_by, source, every_n, every_unit, first_on, confirmed_by, confirmed_on) values (app.uuidv7(), $1, $2, 'repeats', 'Duty', 'supplier', 'manager', 2, 'weeks', '2027-03-11', $3, $4)", [
        DEMO.org, DEMO.project, U.layla.id, TODAY,
      ]);
      await owner.query("select set_config('app.user_id', '', true), set_config('app.org_id', '', true)");
      const swept = (await owner.query('select * from app.report_rules_to_sweep()')).rows;
      expect(swept).toEqual([{ rule_id: laylas.id, project_id: DEMO.project, org_id: DEMO.org, confirmed_by: U.layla.id, version: laylas.version }]);
      await owner.query("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [U.layla.id, DEMO.org]);
      expect((await owner.query('select * from app.report_rules_to_sweep()')).rows).toEqual([]);
      // A manager who left the project: their rule is skipped.
      await owner.query("delete from project_member where project_id = $1 and user_id = $2", [DEMO.project, U.layla.id]);
      await owner.query("select set_config('app.user_id', '', true)");
      expect((await owner.query('select * from app.report_rules_to_sweep()')).rows).toEqual([]);
    } finally {
      await owner.query('rollback');
    }
  });
});

describe('the audit trail', () => {
  it('holds ids, kinds, states and versions of the step’s writes, never a note, a figure, a comment’s words, a token or a recipient', async () => {
    await app.as(U.faris.id, DEMO.org, async (q) => {
      const audit = await q("select action, details from audit_event where org_id = $1 and action ~ '^(status_|report|comment|saved_report|organisation)'", [DEMO.org]);
      expect(new Set(audit.map((a) => a.action))).toEqual(
        new Set([
          'status_snapshot.record', 'status_note.write', 'report_template.upload', 'report.compose', 'report_figure.add', 'report_link.make', 'report_link.open',
          'saved_report.save', 'comment.add',
        ]),
      );
      const text = JSON.stringify(audit);
      for (const secret of [NOTE, 'Thank you', 'Salma Rahman', 'Khalid', REPORTS.token, '360000000', 'Open risks by attention']) expect(text).not.toContain(secret);
    });
  });
});
