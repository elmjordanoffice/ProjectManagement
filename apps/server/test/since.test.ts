/**
 * "Since you last looked" (docs/reports-and-sponsor.md section 13; decision E29), through the API as
 * each role: every kind of line reaches the roles section 13 gives it and no other; the sponsor never
 * gets another person's check-in, a people prompt, workload by person or anything private; a line
 * clears once opened or with "Mark all as seen", and never because the person visited; the list
 * reaches back 30 days and holds 200 lines; items newly overdue count from the day of the last look;
 * Plan's and Run's homes list what moved on their visual; whoever has new days because other work
 * moved is told so, and nobody else; and a report shared with the person is listed. The changes are made as each person, through the database functions the app uses, with
 * the table owner standing in for the screens (the reports, the note and the questions to the
 * sponsor), which journey C12 goes through in the browser.
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPool, DEMO } from '@almodeer/db';
import { SINCE_KINDS_FOR, sinceReader, STATUS_RULE, type SinceKind, type SinceSpace } from '@almodeer/domain';
import { prepareTestDatabase, TEST_DB } from '../../../packages/db/test/harness';
import { addObserver, FIXTURE, insertRegisterFixture, OBSERVER, TITLES } from '../../../packages/db/test/registers-fixture';
import { draftReport, MILESTONE_FIGURES, SNAPSHOT } from '../../../packages/db/test/reports-fixture';
import { roleUrl } from '../../../packages/db/scripts/env';
import { planId } from '../../../packages/db/seed/plan';
import { sponsorId } from '../../../packages/db/seed/sponsor';
import { createApp } from '../src/app';
import { loadEnv } from '../src/env';
import { lineId, type SinceViewLine } from '../src/since/compose';
import { baseEnv, client as clientFor, signIn } from './helpers';

const TODAY = '2027-03-10';
const P = DEMO.project;
const WHO = ['layla', 'hana', 'yousef', 'omar', 'salma', 'rami', 'faris', 'maha', 'observer'] as const;
type Who = (typeof WHO)[number];
const USER: Record<Who, string> = {
  layla: DEMO.users.layla.id,
  hana: DEMO.users.hana.id,
  yousef: DEMO.users.yousef.id,
  omar: DEMO.users.omar.id,
  salma: DEMO.users.salma.id,
  rami: DEMO.users.rami.id,
  faris: DEMO.users.faris.id,
  maha: DEMO.users.maha.id,
  observer: OBSERVER.id,
};
const ROLE: Record<Who, Parameters<typeof sinceReader>[0]> = {
  layla: 'manager',
  hana: 'co_manager',
  yousef: 'team',
  omar: 'sponsor',
  salma: 'client_rep',
  rami: 'vendor_rep',
  faris: null,
  maha: null,
  observer: 'observer',
};

let pools: { app: pg.Pool; auth: pg.Pool };
let built: ReturnType<typeof createApp>;
let owner: pg.Client;
const cookies = {} as Record<Who, string>;
const api = (who: Who) => clientFor(built.app, cookies[who]);
const look = (who: Who, space: SinceSpace = 'today') => api(who).since.list.query({ projectId: P, space });
const kindsOf = (lines: readonly SinceViewLine[]) => new Set(lines.map((l) => l.kind));

/** Runs statements as the table owner acting as one person, in one transaction, as the fixtures do. */
async function as<T>(who: Who, fn: (q: (text: string, params?: readonly unknown[]) => Promise<pg.QueryResult>) => Promise<T>): Promise<T> {
  await owner.query('begin');
  try {
    await owner.query("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [USER[who], DEMO.org]);
    const out = await fn((text, params) => owner.query(text, params as unknown[]));
    await owner.query('commit');
    return out;
  } catch (e) {
    await owner.query('rollback');
    throw e;
  }
}

/** Starts each person's list afresh: their first visit, which holds nothing. */
async function freshStart(...who: Who[]): Promise<void> {
  await owner.query('delete from last_seen where project_id = $1 and user_id = any($2::uuid[])', [P, who.map((w) => USER[w])]);
  for (const w of who) expect((await look(w)).firstVisit, w).toBe(true);
}

/** Waits until the last of `count` comments written a millisecond apart is in the past: a quick machine reads them sooner, and nobody has seen what is yet to come. */
const written = (count: number) => owner.query('select pg_sleep($1)', [(count + 50) / 1000]);

/** Moves a person's last clearing back, as if they last looked that long ago, with nothing opened since. */
async function lookedAgo(who: Who, space: SinceSpace, interval: string): Promise<void> {
  await owner.query(
    `insert into last_seen (org_id, project_id, user_id, space, seen_at) values ($1, $2, $3, $4, now() - $5::interval)
     on conflict (user_id, project_id, space) do update set seen_at = now() - $5::interval, opened = '{}'`,
    [DEMO.org, P, USER[who], space, interval],
  );
}

/** Records the status as the rule would on a read, with the given status and likely finish. */
async function recordStatus(status: string, likely: string): Promise<void> {
  await as('layla', async (q) => {
    const [{ fingerprint }] = (await q('select fingerprint from app.status_evidence($1, $2)', [P, TODAY])).rows as [{ fingerprint: string }];
    await q('select * from app.record_status($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)', [
      P, TODAY, fingerprint, status, SNAPSHOT.since, likely, SNAPSHOT.earliest, likely, JSON.stringify(SNAPSHOT.reasons), STATUS_RULE.version,
    ]);
  });
}

/** Drafts a report as Layla, approves it and marks it sent with the roles ticked, as the reports screens will. */
async function shareReport(id: string, title: string, audience: 'team' | 'sponsor', roles: string[]): Promise<void> {
  await as('layla', async (q) => {
    await draftReport(q, { id, kind: 'weekly_status', audience, title, blocks: ['heading', 'summary', 'milestones'], figures: MILESTONE_FIGURES, by: USER.layla });
    await q('select app.approve_outgoing($1, 1)', [id]);
    await q('select app.mark_outgoing_sent($1, 2, $2, $3::project_role[], null, null, $4)', [id, TODAY, roles, JSON.stringify([{ name: 'Omar Saleh', party: 'Sarab Systems' }])]);
  });
}

const REPORT = {
  team: '01a2309f-5c00-7000-8000-000000000001',
  sponsor: '01a2309f-5c00-7000-8000-000000000002',
  draft: '01a2309f-5c00-7000-8000-000000000003',
};
const QUESTION = '01a2309f-5c00-7000-8000-000000000004';
const PROMPT = '01a2309f-5c00-7000-8000-000000000005';
const CHECKIN_NOTE = 'Waiting on the clinicians for the second design round.';

beforeAll(async () => {
  await prepareTestDatabase();
  owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
  await owner.connect();
  await addObserver(owner);
  await insertRegisterFixture(owner);
  pools = { app: createPool(baseEnv.DATABASE_URL), auth: createPool(baseEnv.AUTH_DATABASE_URL) };
  built = createApp(loadEnv({ ...baseEnv, ALMODEER_TODAY: TODAY }), pools, { ai: () => ({ available: false, reason: 'off', effort: 'high' }) });
  for (const who of WHO) cookies[who] = await signIn(built.app, who === 'observer' ? OBSERVER.email : DEMO.users[who].email);
  // The status the rule records on the seed's first read, before anyone looks (docs/reports-and-sponsor.md section 18.1).
  await recordStatus(SNAPSHOT.status, SNAPSHOT.likely);
}, 120_000);

afterAll(async () => {
  await built?.pdf.stop();
  await owner?.end();
  await pools?.app.end();
  await pools?.auth.end();
});

describe('the first visit', () => {
  it('starts the list for each role with nothing in it; the next visit, with nothing new, is not a first visit', async () => {
    await freshStart(...WHO);
    for (const who of WHO) {
      const again = await look(who);
      expect([who, again.firstVisit, again.lines]).toEqual([who, false, []]);
    }
  });

  it('refuses a project the person cannot see', async () => {
    await expect(clientFor(built.app, cookies.salma).since.list.query({ projectId: '01a2309f-0000-7000-8000-000000000002', space: 'today' })).rejects.toThrow();
  });
});

describe('each kind of line, for each role who gets it and for those who must not', () => {
  const lists = {} as Record<Who, SinceViewLine[]>;
  let checkinId = '';
  /** Whom Layla was told of before she decided, besides the project's managers. */
  let told: string[] = [];
  /** The status that stood before it moved: saving the baseline again ran the rule, which recorded the later likely finish. */
  let before = { status: '', likely: '' };

  beforeAll(async () => {
    await freshStart(...WHO);
    // Changes to tasks: a length, a contract deadline, a milestone done, a client's and a vendor's commitment.
    await as('layla', (q) => q('update plan_task set duration = duration + 1, version = version + 1 where id = $1', [planId('handbook')]));
    await as('hana', (q) => q("update plan_task set deadline = '2027-05-06', version = version + 1 where id = $1", [planId('m3')]));
    await as('hana', (q) => q("update plan_task set status = 'done', percent_complete = 100, version = version + 1 where id = $1", [planId('m4')]));
    await as('layla', (q) => q('update plan_task set duration = duration + 2, version = version + 1 where id = $1', [planId('review')]));
    await as('layla', (q) => q('update plan_task set duration = duration + 2, version = version + 1 where id = $1', [planId('hosting')]));
    // A comment on Yousef's task, and a check-in Hana records on a commitment Yousef waits on, owned by someone without an account.
    await as('hana', (q) => q("insert into task_comment (id, org_id, project_id, task_id, author_id, body) values (app.uuidv7(), $1, $2, $3, $4, 'Section 5 is next.')", [DEMO.org, P, planId('sdd'), USER.hana]));
    const commitments = (await api('yousef').commitments.list.query({ projectId: P })).commitments;
    const withoutAccount: string[] = [DEMO.people.dana, DEMO.people.tariq, DEMO.people.sami, DEMO.people.lina];
    const waitedOn = commitments.find((c) => !c.kept && c.waiting.includes(DEMO.people.yousef) && c.owners.every((o) => withoutAccount.includes(o.personId)))!;
    expect(waitedOn, 'a commitment Yousef waits on').toBeDefined();
    checkinId = await as('hana', async (q) => (await q("select checkin_id from app.check_in($1, $2, 'at_risk', null, $3, null, $4)", [waitedOn.taskId, waitedOn.owners[0]!.personId, CHECKIN_NOTE, TODAY])).rows[0].checkin_id);
    // The baseline saved again.
    await api('hana').plan.saveBaseline.mutate({ projectId: P });
    // The status moves: off track, with the likely finish later than in the snapshot before. Then Layla's note beside it.
    before = (
      await owner.query<{ status: string; likely: string }>('select status::text, likely_on::text as likely from status_snapshot where project_id = $1 order by computed_at desc limit 1', [P])
    ).rows[0]!;
    await recordStatus('off_track', '2027-12-20');
    await as('layla', (q) =>
      q('insert into status_note (id, org_id, project_id, snapshot_id, body, written_by) values (app.uuidv7(), $1, $2, (select snapshot_id from app.project_status($2)), $3, $4)', [
        DEMO.org, P, 'Qamar has the solution design for review.', USER.layla,
      ]),
    );
    // Risks: Yousef's hosting risk changed, the Annex A risk closed.
    await as('layla', (q) => q(`update register_entry set fields = fields || '{"likelihood": 4}'::jsonb, version = version + 1 where id = $1`, [FIXTURE.risk('hosting')]));
    await as('layla', async (q) => {
      const [{ version }] = (await q('select version from register_entry where id = $1', [FIXTURE.risk('annex')])).rows as [{ version: number }];
      await q("select app.set_entry_status($1, $2, 'closed', null, null, null, $3)", [FIXTURE.risk('annex'), version, TODAY]);
    });
    // A decision Layla makes, which names Yousef and Omar and nobody else.
    await as('layla', (q) => q('update decision set involved_person_ids = $2, version = version + 1 where id = $1', [FIXTURE.sponsorDecision, [DEMO.people.yousef, DEMO.people.omar]]));
    const open = await api('layla').decisions.get.query({ projectId: P, id: FIXTURE.sponsorDecision });
    told = open.readers;
    await as('layla', (q) => q("select app.decide_decision($1, $2, 'o1', 'He knows their board.', '{}', null, null, '{}'::jsonb, $3)", [FIXTURE.sponsorDecision, open.decision.version, TODAY]));
    // A question to Omar, and Omar's answer to one asked before.
    await as('layla', (q) =>
      q(
        `insert into decision (id, org_id, project_id, kind, question, options, raised_on, created_by, addressed_to_person_id, asks, asked_by, asked_at)
         values ($1, $2, $3, 'general', 'How do we start the integration before the specification arrives?', $4, $5, $6, $7, 'decide', $6, now())`,
        [
          QUESTION, DEMO.org, P,
          JSON.stringify([{ id: 'manager-1', label: 'Build against stubs', origin: 'manager', consequence: null }, { id: 'manager-2', label: 'Wait for the specification', origin: 'manager', consequence: null }]),
          TODAY, USER.layla, DEMO.people.omar,
        ],
      ),
    );
    await as('omar', async (q) => {
      const [{ version }] = (await q('select version from decision where id = $1', [sponsorId('decision:second-developer')])).rows as [{ version: number }];
      await q("select app.decide_decision($1, $2, 'approve', 'Yes, for the eight weeks asked.', '{}', null, null, '{}'::jsonb, $3)", [sponsorId('decision:second-developer'), version, TODAY]);
    });
    // A report Hana prepared, and two Layla shared: one with the team and observers, one with the sponsor.
    await as('hana', (q) => draftReport(q, { id: REPORT.draft, kind: 'weekly_status', audience: 'team', title: 'Weekly status, 17 March 2027', blocks: ['heading', 'summary'], by: USER.hana }));
    await shareReport(REPORT.team, 'Weekly status for the team, 10 March 2027', 'team', ['team', 'observer']);
    await shareReport(REPORT.sponsor, 'Weekly status for the sponsor, 10 March 2027', 'sponsor', ['sponsor']);
    // A cost entered.
    await as('hana', (q) =>
      q(
        `insert into cost_entry (id, org_id, project_id, line_id, amount_minor, incurred_on, description, created_by)
         values (app.uuidv7(), $1, $2, (select id from budget_line where project_id = $2 order by created_at, id limit 1), 150000, '2027-03-09', 'Hosting invoice', $3)`,
        [DEMO.org, P, USER.hana],
      ),
    );
    // A delivery the client is asked to answer.
    await as('layla', async (q) => {
      const [{ id }] = (await q("insert into acceptance (id, org_id, project_id, task_id, party_id, delivered_on, recorded_by) values (app.uuidv7(), $1, $2, $3, $4, '2027-03-08', $5) returning id", [
        DEMO.org, P, planId('m2'), DEMO.partyClient, USER.layla,
      ])).rows as [{ id: string }];
      await q('select app.share_acceptance($1, 1)', [id]);
    });
    // Omar comments on the status; Layla replies.
    const comment = await as('omar', async (q) =>
      (await q("insert into comment (id, org_id, project_id, subject_type, subject_id, author_id, body) values (app.uuidv7(), $1, $2, 'status_snapshot', (select snapshot_id from app.project_status($2)), $3, 'When will Qamar answer?') returning id", [
        DEMO.org, P, USER.omar,
      ])).rows[0].id as string,
    );
    await as('layla', (q) =>
      q("insert into comment (id, org_id, project_id, subject_type, subject_id, reply_to_id, author_id, body) values (app.uuidv7(), $1, $2, 'status_snapshot', (select subject_id from comment where id = $3), $3, $4, 'Next week.')", [
        DEMO.org, P, comment, USER.layla,
      ]),
    );
    // A people prompt of Layla's about Dana, which no one else may ever read of.
    await as('layla', (q) =>
      q("insert into people_prompt (id, org_id, project_id, owner_user_id, person_id, kind, signal_key, facts) values ($1, $2, $3, $4, $5, 'overloaded', 'overloaded:week', '{}')", [
        PROMPT, DEMO.org, P, USER.layla, DEMO.people.dana,
      ]),
    );
    for (const who of WHO) lists[who] = (await look(who)).lines;
  }, 120_000);

  const EXPECTED: Record<Who, SinceKind[]> = {
    layla: ['task_comment', 'checkin', 'task_changed', 'milestone_done', 'baseline', 'status', 'risk', 'answer', 'report_prepared', 'budget', 'comment'],
    hana: ['task_changed', 'status', 'note', 'risk', 'answer', 'report_prepared', 'budget', 'comment'],
    yousef: ['task_comment', 'checkin', 'task_changed', 'milestone_done', 'status', 'note', 'risk', 'answer', 'shared'],
    omar: ['task_changed', 'milestone_done', 'baseline', 'status', 'note', 'risk', 'question', 'answer', 'shared', 'budget', 'comment'],
    salma: ['task_changed', 'delivery'],
    rami: ['task_changed'],
    observer: ['status', 'note', 'shared'],
    faris: ['status'],
    maha: ['status'],
  };

  it.each(WHO)('%s gets the kinds of line section 13 gives their role, and no other', (who) => {
    expect([...kindsOf(lists[who])].sort()).toEqual([...EXPECTED[who]].sort());
    for (const kind of kindsOf(lists[who])) expect(SINCE_KINDS_FOR[sinceReader(ROLE[who])]).toContain(kind);
  });

  it('never lists back what the reader did themselves, where the record says who did it', () => {
    for (const who of WHO) for (const l of lists[who]) expect([who, l.kind, l.who]).not.toEqual([who, l.kind, DEMO.users[who as Exclude<Who, 'observer'>]?.name ?? OBSERVER.name]);
    expect(kindsOf(lists.hana).has('task_comment')).toBe(false);
    expect(kindsOf(lists.layla).has('note')).toBe(false);
  });

  it('names who made a change where the record does, and not for a guest, whose history shows no one', () => {
    const comment = lists.yousef.find((l) => l.kind === 'task_comment')!;
    expect([comment.who, comment.opens]).toEqual(['Hana Aziz', { task: planId('sdd') }]);
    // Written just now, it is dated on the project's own day, which the demo pins.
    expect(comment.day).toBe(TODAY);
    expect(lists.yousef.find((l) => l.kind === 'checkin')!.who).not.toBeNull();
    const salmas = lists.salma.filter((l) => l.kind === 'task_changed');
    expect(salmas.map((l) => [l.kind === 'task_changed' && l.task, l.who])).toEqual([['Client review of the design', null]]);
    expect(lists.rami.filter((l) => l.kind === 'task_changed').map((l) => l.kind === 'task_changed' && l.task)).toEqual(['Production environment ready']);
  });

  it('tells a team member of their own tasks and those they wait on only', async () => {
    const commitments = (await api('yousef').commitments.list.query({ projectId: P })).commitments;
    const theirs = new Set(commitments.filter((c) => c.owners.some((o) => o.personId === DEMO.people.yousef) || c.waiting.includes(DEMO.people.yousef)).map((c) => c.name));
    const changed = ['Write the operations handbook', 'Integration complete', 'Release for user acceptance testing', 'Client review of the design', 'Production environment ready'];
    const tasks = lists.yousef.flatMap((l) => (l.kind === 'task_changed' || l.kind === 'milestone_done' ? [l.task] : [])).sort();
    expect(tasks).toEqual(changed.filter((name) => theirs.has(name)).sort());
    expect(tasks).toEqual(expect.arrayContaining(['Integration complete', 'Release for user acceptance testing', 'Write the operations handbook']));
    expect(lists.yousef.filter((l) => l.kind === 'risk').map((l) => l.kind === 'risk' && l.risk)).toEqual([TITLES.hosting]);
  });

  it('tells the sponsor of milestones done and contract deadlines changed, and of nothing else in the plan', () => {
    const plan = lists.omar.filter((l) => l.kind === 'task_changed' || l.kind === 'milestone_done');
    expect(plan.map((l) => (l.kind === 'task_changed' ? [l.task, l.fields] : l.kind === 'milestone_done' ? [l.task, 'done'] : null))).toEqual([
      ['Release for user acceptance testing', 'done'],
      ['Integration complete', ['deadline']],
    ]);
  });

  it('gives the managers and the sponsor the budget as totals, and the risks as the register names them', () => {
    const budget = lists.omar.find((l) => l.kind === 'budget')!;
    expect(budget.kind === 'budget' && [budget.part, budget.count, budget.amount.currency]).toEqual(['costs', 1, 'SAR']);
    expect(budget.who).toBeNull();
    const risks = lists.omar.flatMap((l) => (l.kind === 'risk' ? [[l.risk, l.change]] : [])).sort();
    expect(risks).toEqual([
      [TITLES.annexA, 'closed'],
      [TITLES.hosting, 'changed'],
    ]);
  });

  it('says what the status became and where the likely finish moved from, to everyone who reads the status; the leaders read the status word alone', () => {
    expect(before.status).toBe('at_risk');
    const omars = lists.omar.find((l) => l.kind === 'status' && l.status === 'off_track')!;
    expect(omars.kind === 'status' && [omars.status, omars.likely, omars.before]).toEqual(['off_track', '2027-12-20', before]);
    const faris = lists.faris.find((l) => l.kind === 'status' && l.status === 'off_track')!;
    expect(faris.kind === 'status' && [faris.status, faris.likely, faris.before]).toEqual(['off_track', null, { status: 'at_risk', likely: null }]);
  });

  it('runs the status rule before it lists the status, as every read of the status does', () => {
    // The move to off track was written by hand; the list's own read ran the rule on the evidence. The one date missed was the design's,
    // delivered since and waiting for the client, so nothing puts the project at risk any more (E168).
    for (const who of ['omar', 'faris'] as const) {
      const newest = lists[who].find((l) => l.kind === 'status')!;
      expect(newest.kind === 'status' && [newest.status, newest.before?.status], who).toEqual(['on_track', 'off_track']);
      // Dated on the day the rule ran for, as the status block's "Updated" line is.
      expect(newest.day, who).toBe(TODAY);
    }
  });

  it('gives the sponsor the question asked them, and the managers the sponsor’s answer', () => {
    const question = lists.omar.find((l) => l.kind === 'question')!;
    expect(question.kind === 'question' && [question.asks, question.who, question.opens]).toEqual(['decide', 'Layla Haddad', { decision: QUESTION }]);
    const answer = lists.layla.find((l) => l.kind === 'answer')!;
    expect(answer.kind === 'answer' && [answer.choice, answer.who]).toEqual(['approve', 'Omar Saleh']);
    const reply = lists.omar.find((l) => l.kind === 'comment')!;
    expect(reply.kind === 'comment' && [reply.on, reply.reply]).toEqual(['status', true]);
  });

  it('tells everyone who may read a decision what was decided, by whom and why, and nobody else that there was one', async () => {
    const decided = (who: Who) => lists[who].flatMap((l) => (l.kind === 'answer' && 'decision' in l.opens && l.opens.decision === FIXTURE.sponsorDecision ? [[l.question, l.option, l.reason, l.who]] : []));
    const line = ['Who asks Qamar for the hosting approval?', 'The sponsor', 'He knows their board.', 'Layla Haddad'];
    for (const who of ['hana', 'yousef', 'omar'] as const) expect(decided(who), who).toEqual([line]);
    // Her own decision is never listed back to her, and whoever reads no decision learns of none, by a line or by its words.
    for (const who of ['layla', 'salma', 'rami', 'observer', 'faris', 'maha'] as const) {
      expect(decided(who), who).toEqual([]);
      if (who !== 'layla') expect(JSON.stringify(lists[who]), who).not.toMatch(/hosting approval|He knows their board/);
    }
    // One that names nobody else is the managers' alone.
    for (const who of ['yousef', 'omar'] as const) expect(lists[who].filter((l) => l.kind === 'answer'), who).toHaveLength(1);
  });

  it('names, before it is decided, exactly those who read a decision besides the managers', async () => {
    const reads = async (id: string) => {
      const can = await Promise.all(WHO.map((who) => api(who).decisions.get.query({ projectId: P, id }).then(() => who, () => null)));
      return can.filter((who) => who !== null && who !== 'layla' && who !== 'hana');
    };
    expect(told).toEqual(['Omar Saleh', 'Yousef Karim']);
    expect(await reads(FIXTURE.sponsorDecision)).toEqual(['yousef', 'omar']);
    // One on a client's request names both too, and is the managers' all the same.
    expect((await api('layla').decisions.get.query({ projectId: P, id: FIXTURE.requestDecision })).readers).toEqual([]);
    expect(await reads(FIXTURE.requestDecision)).toEqual([]);
    // A question asked of the sponsor is read by the sponsor, though it names nobody.
    expect((await api('layla').decisions.get.query({ projectId: P, id: QUESTION })).readers).toEqual(['Omar Saleh']);
    expect(await reads(QUESTION)).toEqual(['omar']);
    // Nobody who isn't a manager is told who else reads it.
    expect((await api('omar').decisions.get.query({ projectId: P, id: QUESTION })).readers).toEqual([]);
  });

  it('lists a report shared with the person, opening the report, and only for the roles it was shared with', () => {
    const omars = lists.omar.filter((l) => l.kind === 'shared');
    expect(omars.map((l) => [l.kind === 'shared' && l.title, l.who, l.opens])).toEqual([['Weekly status for the sponsor, 10 March 2027', 'Layla Haddad', { report: REPORT.sponsor }]]);
    expect(lists.yousef.filter((l) => l.kind === 'shared').map((l) => l.opens)).toEqual([{ report: REPORT.team }]);
    expect(lists.observer.filter((l) => l.kind === 'shared').map((l) => l.opens)).toEqual([{ report: REPORT.team }]);
    const prepared = lists.layla.find((l) => l.kind === 'report_prepared')!;
    expect(prepared.kind === 'report_prepared' && [prepared.title, prepared.scheduled, prepared.who]).toEqual(['Weekly status, 17 March 2027', false, 'Hana Aziz']);
  });

  it('never gives the sponsor another person’s check-in, a people prompt, workload by person or anything private', () => {
    const text = JSON.stringify(lists.omar);
    expect(kindsOf(lists.omar).has('checkin')).toBe(false);
    for (const forbidden of [checkinId, lineId(`checkin:${checkinId}`), CHECKIN_NOTE, PROMPT, 'Dana Yassin', 'overloaded', 'workload']) expect(text).not.toContain(forbidden);
    // The managers do read the check-in, so the sponsor's list is not empty for want of one.
    expect(JSON.stringify(lists.layla)).toContain(lineId(`checkin:${checkinId}`));
    // Nor does anyone else's list hold the prompt, not even the project manager's: it is theirs, and not a change.
    for (const who of WHO) expect(JSON.stringify(lists[who])).not.toContain(PROMPT);
  });
});

describe('clearing', () => {
  it('a visit alone clears nothing; opening a line clears it; "Mark all as seen" clears the rest up to the newest line shown', async () => {
    const first = await look('yousef');
    expect(first.lines.length).toBeGreaterThan(2);
    const again = await look('yousef');
    expect(again.lines.map((l) => l.id)).toEqual(first.lines.map((l) => l.id));

    const opened = first.lines[1]!;
    expect(await api('yousef').since.open.mutate({ projectId: P, space: 'today', lineId: opened.id, newest: first.newest! })).toEqual({ cleared: false });
    const after = await look('yousef');
    expect(after.lines.map((l) => l.id)).toEqual(first.lines.filter((l) => l.id !== opened.id).map((l) => l.id));

    // A change made while Yousef looked is newer than anything shown: marking all as seen leaves it.
    await as('hana', (q) => q("insert into task_comment (id, org_id, project_id, task_id, author_id, body) values (app.uuidv7(), $1, $2, $3, $4, 'One more thing.')", [DEMO.org, P, planId('sdd'), USER.hana]));
    await api('yousef').since.markAll.mutate({ projectId: P, space: 'today', newest: after.newest! });
    const left = await look('yousef');
    expect(left.lines.map((l) => l.kind)).toEqual(['task_comment']);

    // Opening the last line left clears the list.
    expect(await api('yousef').since.open.mutate({ projectId: P, space: 'today', lineId: left.lines[0]!.id, newest: left.newest! })).toEqual({ cleared: true });
    const none = await look('yousef');
    expect([none.firstVisit, none.lines]).toEqual([false, []]);
  });

  it('opening a line no longer listed changes nothing', async () => {
    expect(await api('omar').since.open.mutate({ projectId: P, space: 'today', lineId: lineId('nothing'), newest: new Date().toISOString() })).toEqual({ cleared: false });
  });

  it('each person clears only their own list', async () => {
    const omar = await look('omar');
    const hana = await look('hana');
    await api('hana').since.markAll.mutate({ projectId: P, space: 'today', newest: hana.newest! });
    expect((await look('omar')).lines.map((l) => l.id)).toEqual(omar.lines.map((l) => l.id));
    expect((await look('hana')).lines).toEqual([]);
  });
});

describe('the bounds (E29)', () => {
  it('reaches back 30 days at most, and says older changes are not listed', async () => {
    await lookedAgo('yousef', 'today', '40 days');
    const [{ id: recent }, { id: old }] = await as('hana', async (q) => [
      (await q("insert into task_comment (id, org_id, project_id, task_id, author_id, body, created_at) values (app.uuidv7(), $1, $2, $3, $4, 'Twenty days ago.', now() - interval '20 days') returning id", [DEMO.org, P, planId('sdd'), USER.hana])).rows[0] as { id: string },
      (await q("insert into task_comment (id, org_id, project_id, task_id, author_id, body, created_at) values (app.uuidv7(), $1, $2, $3, $4, 'Thirty-five days ago.', now() - interval '35 days') returning id", [DEMO.org, P, planId('sdd'), USER.hana])).rows[0] as { id: string },
    ]);
    const list = await look('yousef');
    const ids = list.lines.map((l) => l.id);
    expect(ids).toContain(lineId(`task_comment:${recent}`));
    expect(ids).not.toContain(lineId(`task_comment:${old}`));
    expect(list.olderCut).toBe(true);
  });

  it('holds 200 lines, the newest, counts the earlier ones, and clears them with the rest', async () => {
    await freshStart('yousef');
    await as('hana', (q) =>
      q(
        `insert into task_comment (id, org_id, project_id, task_id, author_id, body, created_at)
         select app.uuidv7(), $1, $2, $3, $4, 'Comment ' || n, now() + n * interval '1 millisecond' from generate_series(1, 210) n`,
        [DEMO.org, P, planId('sdd'), USER.hana],
      ),
    );
    await written(210);
    const list = await look('yousef');
    expect([list.lines.length, list.earlier, list.olderCut]).toEqual([200, 10, false]);
    await api('yousef').since.markAll.mutate({ projectId: P, space: 'today', newest: list.newest! });
    expect((await look('yousef')).lines).toEqual([]);
    await owner.query("delete from task_comment where project_id = $1 and body like 'Comment %'", [P]);
  });
});

describe('beyond 200 lines (E29)', () => {
  it('keeps the 200 it shows as they are opened, so every line shown opens, and the list empties with the earlier lines', { timeout: 180_000 }, async () => {
    await freshStart('hana');
    const snapshot = (await owner.query('select id from status_snapshot where project_id = $1 order by computed_at desc, id desc limit 1', [P])).rows[0].id as string;
    // Layla comments 150 times on a task and 150 times on the status: two sources, 300 lines for Hana.
    await as('layla', async (q) => {
      await q(
        `insert into task_comment (id, org_id, project_id, task_id, author_id, body, created_at)
         select app.uuidv7(), $1, $2, $3, $4, 'Task note ' || n, now() + n * interval '1 millisecond' from generate_series(1, 150) n`,
        [DEMO.org, P, planId('sdd'), USER.layla],
      );
      await q(
        `insert into comment (id, org_id, project_id, subject_type, subject_id, author_id, body, created_at)
         select app.uuidv7(), $1, $2, 'status_snapshot', $3, $4, 'Status note ' || n, now() + (150 + n) * interval '1 millisecond' from generate_series(1, 150) n`,
        [DEMO.org, P, snapshot, USER.layla],
      );
    });
    await written(300);
    // Three hundred rows at once, as no team writes them: the planner learns of them now, as autovacuum would in a minute, rather
    // than read the comments row by row against each other until it does (seconds a look, and the test's time with them).
    await owner.query('analyze task_comment, comment');
    const shown = await look('hana');
    expect([shown.lines.length, shown.earlier >= 100]).toEqual([200, true]);
    const ids = shown.lines.map((l) => l.id);
    const open = (lineId: string) => api('hana').since.open.mutate({ projectId: P, space: 'today', lineId, newest: shown.newest! });
    // Every line but the last, ten at a time, as fast hands would: each open locks Hana's own row, so they add up in whatever
    // order they land. None clears the list, and opening a line never lets an earlier one into it.
    for (let i = 0; i < ids.length - 1; i += 10) {
      const batch = ids.slice(i, Math.min(i + 10, ids.length - 1));
      expect((await Promise.all(batch.map(open))).map((o) => o.cleared)).toEqual(batch.map(() => false));
      if (i % 50 === 0) expect((await look('hana')).lines.map((l) => l.id)).toEqual(ids.slice(i + batch.length));
    }
    // The last line shown clears the list.
    expect((await open(ids.at(-1)!)).cleared).toBe(true);
    // The earlier lines the list left out clear with the rest.
    expect(await look('hana')).toMatchObject({ lines: [], earlier: 0 });
    await owner.query("delete from task_comment where project_id = $1 and body like 'Task note %'", [P]);
  });
});

describe('items newly overdue, and what each space lists', () => {
  it('lists nothing as late of a milestone delivered and waiting for the client, and lists it once the client sends it back (E168)', async () => {
    const design = async () => (await look('omar')).lines.filter((l) => l.kind === 'overdue' && l.task === 'Solution design accepted').length;
    await lookedAgo('omar', 'today', '5 days');
    expect(await design()).toBe(0);
    await as('layla', (q) => q("update acceptance set status = 'defects', defects_on = $2, defects_note = 'Two screens are missing.', version = version + 1 where task_id = $1", [planId('m2'), TODAY]));
    await lookedAgo('omar', 'today', '5 days');
    expect(await design()).toBe(1);
  });

  it('lists the commitments due after the day of the last look and before today, by role: every one, their own, milestones', async () => {
    for (const who of ['layla', 'yousef', 'omar'] as const) await lookedAgo(who, 'today', '5 days');
    const all = (await api('layla').commitments.list.query({ projectId: P })).commitments;
    const due = all.filter((c) => !c.kept && c.due > '2027-03-05' && c.due < TODAY);
    expect(due.length).toBeGreaterThan(0);
    const overdue = async (who: Who) =>
      (await look(who)).lines.flatMap((l) => (l.kind === 'overdue' ? [l.task] : [])).sort();
    expect(await overdue('layla')).toEqual(due.map((c) => c.name).sort());
    expect(await overdue('yousef')).toEqual(due.filter((c) => c.owners.some((o) => o.personId === DEMO.people.yousef)).map((c) => c.name).sort());
    expect(await overdue('omar')).toEqual(due.filter((c) => c.milestone).map((c) => c.name).sort());
    expect(await overdue('omar')).toContain('Solution design accepted');
    const line = (await look('omar')).lines.find((l) => l.kind === 'overdue' && l.task === 'Solution design accepted')!;
    expect([line.kind === 'overdue' && line.due, line.overdueOn, line.who, line.waits]).toEqual(['2027-03-07', '2027-03-08', null, undefined]);
    // Layla owns it, and it waits for the two late designs: they are told that it waits, with no day it became late.
    const own = (await look('layla')).lines.find((l) => l.kind === 'overdue' && l.task === 'Solution design accepted')!;
    expect([own.waits, own.overdueOn]).toEqual([true, undefined]);
  });

  it('lists nothing as newly overdue when the last look was today', async () => {
    await freshStart('layla');
    expect((await look('layla')).lines.filter((l) => l.kind === 'overdue')).toEqual([]);
  });

  it('on Run’s home lists only what became overdue, from Run’s own last look', async () => {
    expect((await look('layla', 'run')).firstVisit).toBe(true);
    await lookedAgo('layla', 'run', '5 days');
    const run = await look('layla', 'run');
    expect(run.lines.length).toBeGreaterThan(0);
    expect([...kindsOf(run.lines)]).toEqual(['overdue']);
    expect(run.lastLookDay).toBe('2027-03-05');
  });

  it('on Plan’s home lists only the milestones that moved or were marked done', async () => {
    expect((await look('layla', 'plan')).firstVisit).toBe(true);
    await as('hana', (q) => q("update plan_task set deadline = '2027-08-02', version = version + 1 where id = $1", [planId('m5')]));
    await as('hana', (q) => q('update plan_task set duration = duration + 1, version = version + 1 where id = $1', [planId('booking')]));
    const plan = await look('layla', 'plan');
    expect(plan.lines.map((l) => (l.kind === 'task_changed' ? [l.task, l.fields, l.milestone] : l.kind))).toEqual([['User acceptance testing complete', ['deadline'], true]]);
    // Today's list holds both changes.
    const today = await look('layla');
    expect(today.lines.filter((l) => l.kind === 'task_changed').map((l) => l.kind === 'task_changed' && l.task).sort()).toEqual(['Build appointment booking', 'User acceptance testing complete']);
  });
});

describe('work that moved because other work was given new days (E183)', () => {
  const UAT = planId('uat');
  const task = async (key: string) => (await api('layla').plan.get.query({ projectId: P })).tasks.find((t) => t.id === planId(key))!;
  /** Layla gives the testing with users another length. */
  const lasts = async (duration: number) => api('layla').plan.updateTask.mutate({ taskId: UAT, version: (await task('uat')).version, duration });
  /** All that somebody is told of it: one line at most, with each piece of their work in it. */
  const told = async (who: Who) => {
    const lines = (await look(who)).lines.flatMap((l) => (l.kind === 'task_moved' ? [l] : []));
    expect(lines.length).toBeLessThan(2);
    return lines[0] ?? null;
  };
  const moved = async (who: Who) => (await told(who))?.moved ?? [];
  let length = 0;

  beforeAll(async () => {
    length = (await task('uat')).duration;
    await freshStart(...WHO);
    await lasts(length + 5);
  });

  it('tells whoever of ours does it their new days and what moved them, in one line, never who, and tells nobody else', async () => {
    const theirs = (await told('yousef'))!;
    const tasks = await Promise.all((['handbook', 'cutover', 'hypercare'] as const).map(task));
    // Whoever does several things reads one line for all of them, the soonest first, and opens their own tasks from it.
    expect(theirs.moved.length).toBeGreaterThan(1);
    expect(theirs.moved).toEqual(tasks.filter((t) => theirs.moved.some((m) => m.task === t.name)).map((t) => ({ task: t.name, says: 'starts', to: t.start })).sort((x, y) => x.to.localeCompare(y.to)));
    expect(theirs).toMatchObject({ cause: 'User acceptance testing', who: null, today: TODAY, opens: { mine: true } });
    expect(await told('hana')).toMatchObject({ moved: [{ task: 'Keep the phone booking line running', says: 'starts' }], cause: 'User acceptance testing', who: null, opens: { task: expect.any(String) } });
    // Layla moved it. The sponsor, the client, the vendor, an observer and the leaders are told by us, not by the list.
    for (const who of WHO.filter((w) => w !== 'yousef' && w !== 'hana')) expect([who, await told(who)]).toEqual([who, null]);
  });

  it('is given by the database to them alone', async () => {
    const rows = (who: Who) => as(who, async (q) => (await q("select task_id from app.my_moves($1, now() - interval '1 day')", [P])).rows.length);
    expect(await rows('yousef')).toBeGreaterThan(0);
    for (const who of ['layla', 'omar', 'salma', 'rami', 'faris', 'observer'] as const) expect([who, await rows(who)]).toEqual([who, 0]);
    const app = await pools.app.connect();
    try {
      await expect(app.query('select * from task_move')).rejects.toThrow(/permission denied/);
    } finally {
      app.release();
    }
    await expect(as('yousef', (q) => q("select app.keep_moves($1, null, '[]'::jsonb)", [P]))).rejects.toThrow('only a manager moves work');
  });

  it('says once that the testing moved: whoever waits for it hears of their own work', async () => {
    const lines = (await look('yousef')).lines;
    expect(lines.filter((l) => l.kind === 'task_changed' && l.task === 'User acceptance testing')).toEqual([]);
    // A manager hears of every change in the plan, and of who made it.
    expect((await look('hana')).lines.filter((l) => l.kind === 'task_changed').map((l) => [l.kind === 'task_changed' && l.task, l.who])).toEqual([['User acceptance testing', DEMO.users.layla.name]]);
  });

  it('is one line for the days it has now, however often they changed', async () => {
    const before = await moved('yousef');
    await lasts(length + 10);
    const after = await moved('yousef');
    expect(after.map((l) => l.task)).toEqual(before.map((l) => l.task));
    const hypercare = await task('hypercare');
    expect(after.find((l) => l.task === hypercare.name)!.to).toBe(hypercare.start);
    expect(hypercare.start > before.find((l) => l.task === hypercare.name)!.to).toBe(true);
  });

  it('is there again, with what moved it, once a task that was deleted is put back', async () => {
    const [before, handbook, uat] = [await told('yousef'), await task('handbook'), await task('uat')];
    expect(before!.moved.map((l) => l.task)).toContain(handbook.name);
    const { trashId } = await api('layla').plan.deleteTasks.mutate({ projectId: P, tasks: [handbook, uat].map((t) => ({ taskId: t.id, version: t.version })) });
    expect((await moved('yousef')).map((l) => l.task)).not.toContain(handbook.name);
    await api('layla').plan.restoreTasks.mutate({ trashId });
    expect(await told('yousef')).toMatchObject({ moved: before!.moved, cause: before!.cause });
  });

  it('clears as every line does, and does not come again', async () => {
    const list = await look('yousef');
    await api('yousef').since.markAll.mutate({ projectId: P, space: 'today', newest: list.newest! });
    expect(await moved('yousef')).toEqual([]);
  });

  it('names no task where several were given new days at once, and says nothing of days that were put back', async () => {
    const hana = await moved('hana');
    expect(hana.length).toBeGreaterThan(0);
    const [uat, system] = [await task('uat'), await task('system')];
    const { restore } = await api('layla').plan.setStarts.mutate({ projectId: P, tasks: [uat, system].map((t) => ({ taskId: t.id, version: t.version, start: '2027-09-05' })) });
    expect(await told('hana')).toMatchObject({ cause: null });
    expect((await moved('yousef')).length).toBeGreaterThan(0);
    await api('layla').plan.restoreMovedWork.mutate({ projectId: P, tasks: restore });
    // Yousef cleared the list before these two; Hana still has the longer testing to hear of.
    expect(await moved('yousef')).toEqual([]);
    expect((await moved('hana')).map((l) => [l.task, l.to])).toEqual(hana.map((l) => [l.task, l.to]));
    await lasts(length);
    expect(await moved('hana')).toEqual([]);
  });

  it('tells them of days that moved by a link too, whichever way that was made, changed or taken away, and names nothing as what moved them', async () => {
    const [handbook, cutover] = [planId('handbook'), planId('cutover')];
    const plan = api('layla').plan;
    const [name, first] = [(await task('handbook')).name, (await task('handbook')).start];
    const links = async () => (await plan.get.query({ projectId: P })).links.filter((l) => l.successorId === handbook);
    const made = async () => (await links()).find((l) => l.predecessorId === cutover)!;
    const into = async () => (await links()).map(({ predecessorId, type, lag, lagUnit }) => ({ predecessorId, type, lag, lagUnit }));
    const before = await into();
    const link = { predecessorId: cutover, successorId: handbook, type: 'FS' as const, lag: 0, lagUnit: 'd' as const };
    /** What Yousef is told after a change, from a list that he has just cleared. */
    const after = async (change: () => Promise<unknown>) => {
      const { newest } = await look('yousef');
      if (newest) await api('yousef').since.markAll.mutate({ projectId: P, space: 'today', newest });
      expect(await told('yousef')).toBeNull();
      await change();
      const now = await told('yousef');
      const { start } = await task('handbook');
      expect(now).toMatchObject({ moved: [{ task: name, says: 'starts', to: start }], cause: null, who: null });
      return start;
    };
    const later = await after(() => plan.addLink.mutate(link));
    expect(later > first).toBe(true);
    expect(await after(async () => plan.removeLink.mutate({ linkId: (await made()).id, version: (await made()).version }))).toBe(first);
    expect(await after(() => plan.addLinks.mutate({ projectId: P, links: [link] }))).toBe(later);
    expect(await after(async () => plan.removeLinks.mutate({ projectId: P, links: [{ linkId: (await made()).id, version: (await made()).version }] }))).toBe(first);
    expect(await after(async () => plan.setPredecessors.mutate({ taskId: handbook, links: [...before, { predecessorId: cutover, type: 'FS', lag: 0, lagUnit: 'd' }], expected: before }))).toBe(later);
    expect((await after(async () => plan.updateLink.mutate({ linkId: (await made()).id, version: (await made()).version, type: 'FS', lag: 5, lagUnit: 'd' }))) > later).toBe(true);
    expect(await after(async () => plan.setPredecessors.mutate({ taskId: handbook, links: before, expected: await into() }))).toBe(first);
    // A link that moves nothing is nothing to tell of.
    await plan.addLink.mutate({ ...link, predecessorId: planId('kickoff') });
    expect((await moved('yousef')).map(({ to }) => to)).toEqual([first]);
    await plan.setPredecessors.mutate({ taskId: handbook, links: before, expected: await into() });
  });
});

describe('the time a shared document was sent', () => {
  it('is given for the documents shared with the caller, and no other', async () => {
    const sentAt = (who: Who) => as(who, async (q) => (await q('select id from app.shared_outgoing_sent_at($1) order by id', [P])).rows.map((r) => r.id as string));
    expect(await sentAt('omar')).toEqual([REPORT.sponsor]);
    expect(await sentAt('yousef')).toEqual([REPORT.team]);
    expect(await sentAt('observer')).toEqual([REPORT.team]);
    expect(await sentAt('salma')).toEqual([]);
    expect(await sentAt('faris')).toEqual([]);
  });
});
