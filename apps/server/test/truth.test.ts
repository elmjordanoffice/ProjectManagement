/**
 * One answer everywhere (docs/architecture.md section 3.19): the pages that say when something finished, when
 * it is expected, which dates the contract sets and what needs a person read the same facts, on the seed's
 * three projects as they are played, with the day pinned to Wednesday 10 March 2027.
 */
import { decisionCounts, waitingRows, type TodayDigest } from '@almodeer/domain';
import { columnCount, contractDateText, expectedText, finishedSentence, finishLine, milestonesTitle, registerLines, sinceLineText } from '@almodeer/i18n';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { TEST_DB } from '../../../packages/db/test/harness';
import { rewriteTimes } from '../scripts/story-days';
import { playedToday, type Person, type PlayedToday } from './today-all-setup';

const TODAY = '2027-03-10';
let p: PlayedToday;
beforeAll(async () => {
  p = await playedToday();
}, 900_000);
afterAll(async () => p?.close());

async function digestOf(who: Person, projectId: string): Promise<TodayDigest> {
  await p.api(who).today.prepare.mutate({ projectIds: [projectId], language: 'en' });
  return p.api(who).today.project.query({ projectId });
}

describe('a finished project', () => {
  it('reads Finished with its day and no date still to come, on All my projects and in what changed', async () => {
    const row = (await digestOf('hana', p.ids.qlr)).status!;
    expect(row).toMatchObject({ status: 'on_track', shown: 'finished', finish: { finished: { on: '2026-10-28', days: 28, accepted: '2026-11-03' }, restToPlan: null, atPace: null, noDate: null } });
    expect(finishLine('en', row.finish!)).toBe('Finished on 28 October 2026, 28 days after its contract date');
  });

  it('finished the day it was delivered, with the client’s acceptance beside it where the finish is told in full (E164)', async () => {
    const hana = p.api('hana');
    const inFull = 'Finished on 28 October 2026, 28 days after its contract date, 30 September 2026. Accepted on 3 November 2026.';
    for (const forecast of [(await hana.status.read.query({ projectId: p.ids.qlr }))!.forecast!, (await hana.status.health.query({ projectId: p.ids.qlr })).forecast]) {
      expect(forecast.done).toEqual({ on: '2026-10-28', days: 28, accepted: '2026-11-03' });
      expect(finishedSentence('en', forecast)).toBe(inFull);
    }
    // The sponsor reads acceptances too. A team member reads the day it was done, and no day of the client's answer.
    const quick = { projectId: p.ids.qlr };
    expect((await p.api('omar').status.read.query(quick))?.forecast?.done).toEqual({ on: '2026-10-28', days: 28, accepted: '2026-11-03' });
    expect((await p.api('yousef').status.read.query(quick))?.forecast?.done).toEqual({ on: '2026-10-28', days: 28 });
  });

  it('is known to be done, with its day, to the client and the organisation’s leaders, who read no forecast', async () => {
    for (const who of ['hana', 'salma', 'noura'] as const) {
      expect((await p.api(who).projects.get.query({ projectId: p.ids.qlr })).keyDate, who).toEqual({ done: true, doneOn: '2026-10-28' });
      expect((await p.api(who).projects.get.query({ projectId: p.ids.qpp })).keyDate, who).toEqual({ done: false, doneOn: null });
    }
    // The vendor's own page holds no go-live, so nothing is said of it.
    expect((await p.api('rami').projects.get.query({ projectId: p.ids.qpp })).keyDate).toBeNull();
  });

  it('is said to have finished on its day since the person last looked, with no likely date', async () => {
    const hana = p.api('hana');
    await hana.since.list.query({ projectId: p.ids.qlr, space: 'today' });
    // The list reaches back 30 days and the project finished four months before the demo's day, so its own snapshots
    // are read as if it had closed today.
    await rewriteTimes(TEST_DB, (db) =>
      db.query(
        `update status_snapshot set computed_at = computed_at + (now() - (select max(computed_at) from status_snapshot where project_id = $1 and computed_at < now() - interval '60 days'))
         where project_id = $1 and computed_at < now() - interval '60 days'`,
        [p.ids.qlr],
      ),
    );
    // Hana last looked before the snapshot that holds the finish was recorded: the first since the client accepted, for the day it was delivered.
    const first = (await p.owner.query<{ at: Date }>("select min(computed_at) as at from status_snapshot where project_id = $1 and likely_on = '2026-10-28' and computed_on >= '2026-11-03'", [p.ids.qlr])).rows[0]!;
    await p.owner.query("update last_seen set seen_at = $2::timestamptz - interval '1 second' where project_id = $1", [p.ids.qlr, first.at]);
    const list = await hana.since.list.query({ projectId: p.ids.qlr, space: 'today' });
    const status = list.lines.filter((l) => l.kind === 'status');
    const said = status.map((l) => sinceLineText('en', l));
    expect(said.filter((text) => text.startsWith('Finished on 28 October 2026, 28 days after its contract date.'))).toHaveLength(1);
    expect(said[0]).toMatch(/^(Finished on|The status is now Finished)/);
    expect(said.filter((text) => /likely|at the pace/i.test(text))).toEqual([]);
    expect(status.filter((l) => l.kind === 'status' && (l.likely !== null || (l.before?.likely ?? null) !== null))).toEqual([]);
  });
});

describe('the day something was done', () => {
  /** Go-live of the finished lab results app as its four pages say it. */
  async function goLiveDone() {
    const hana = p.api('hana');
    const party = (await p.owner.query<{ id: string }>("select id from party where project_id = $1 and name = 'Qamar Health Cluster'", [p.ids.qlr])).rows[0]!.id;
    const status = await hana.status.read.query({ projectId: p.ids.qlr });
    const digest = await digestOf('hana', p.ids.qlr);
    const plan = await hana.plan.get.query({ projectId: p.ids.qlr });
    const pack = (await hana.closurePack.prepare.mutate({ projectId: p.ids.qlr, partyId: party })).id;
    const view = await hana.closurePack.get.query({ projectId: p.ids.qlr, id: pack });
    if (view.view !== 'manager') throw new Error('Hana manages the lab results app');
    await hana.closurePack.cancel.mutate({ id: pack, version: view.version });
    const goLive = plan.tasks.find((t) => t.id === plan.keyDate!.taskId)!;
    return {
      status: status!.forecast!.done,
      today: digest.status!.finish!.finished,
      keyDate: plan.keyDate!.doneOn,
      task: goLive.doneOn,
      planned: goLive.finish,
      pack: view.documents.find((d) => d.language === 'en')!.sections.find((s) => s.key === 'delivered')!.lines.map((l) => l.text).find((l) => l.startsWith('Go-live'))!,
    };
  }

  it('is the same in the status, One Today, the plan and the closure pack', async () => {
    const said = await goLiveDone();
    expect(said).toMatchObject({ status: { on: '2026-10-28', days: 28 }, today: { on: '2026-10-28', days: 28 }, keyDate: '2026-10-28', task: '2026-10-28' });
    expect(said.pack).toContain('done on 28 October 2026; accepted in Almodeer on 3 November 2026');
  });

  it('is the same in a report, which never gives the planned day of what is done', async () => {
    const hana = p.api('hana');
    const { id } = await hana.reports.create.mutate({ projectId: p.ids.qlr, language: 'both', kind: 'milestone_closure', audience: 'sponsor', milestoneTaskId: null });
    const page = await hana.reports.get.query({ projectId: p.ids.qlr, id, locale: 'en' });
    if (page.view !== 'manager') throw new Error('Hana manages the lab results app');
    const [en, ar] = page.laid.map((laid) => laid.blocks.find((b) => b.key === 'milestones')!.lines.map((l) => l.text).find((l) => l.includes('Go-live'))!);
    expect(en).toBe('Go-live: done on 28 October 2026. Accepted.');
    expect(ar).toContain('أُنجز في 28 أكتوبر 2026.');
    // The plan as it was made, untouched by the work, would have finished in April.
    expect(JSON.stringify(page.laid)).not.toMatch(/30 April 2026|30 أبريل 2026|2026-04-30/);
    await hana.reports.cancel.mutate({ id, version: page.version });
  });

  it('is what a custom report measures lateness by, in calendar days: the 28 its status sentence gives', async () => {
    const late = async (period: unknown) => {
      const query = { measures: ['tasks_late', 'working_days_late'], dimensions: ['phase'], filters: [], period, sort: null };
      const outcome = await p.api('hana').customReports.run.query({ projectId: p.ids.qlr, query: query as never });
      if (!outcome.ok) throw new Error(JSON.stringify(outcome.refusals));
      return outcome.result.rows.map((r) => ({ values: r.values, tasks: r.items[0]!.map((i) => i.label) }));
    };
    // Both dated by the contract for 30 September 2026 and done on 28 October, 28 days each: what the client took to accept is not counted.
    expect(await late({ kind: 'month', year: 2026, month: 9 })).toEqual([{ values: [2, 56], tasks: ['Release to patients', 'Go-live'] }]);
    const status = await p.api('hana').status.read.query({ projectId: p.ids.qlr });
    expect(status.forecast).toMatchObject({ done: { on: '2026-10-28', days: 28 } });
  });

  it('is none in all four when none is recorded, and never the planned day', async () => {
    const goLive = (await p.owner.query<{ id: string; done: string }>("select id, actual_finish_on::text as done from plan_task where project_id = $1 and name = 'Go-live'", [p.ids.qlr])).rows[0]!;
    const accepted = (await p.owner.query<{ id: string; on: string }>('select id, delivered_on::text as on from acceptance where task_id = $1', [goLive.id])).rows[0]!;
    const other = (await p.owner.query<{ id: string }>("select t.id from plan_task t where t.project_id = $1 and t.id <> $2 and not exists (select 1 from acceptance a where a.task_id = t.id) limit 1", [p.ids.qlr, goLive.id])).rows[0]!;
    // Written past the audit trail, with its triggers off: the project's row says something changed.
    const set = async (actual: string | null, acceptanceOf: string) => {
      await p.owner.query('update plan_task set actual_finish_on = $2 where id = $1', [goLive.id, actual]);
      await p.owner.query('alter table acceptance disable trigger user');
      await p.owner.query('update acceptance set task_id = $2 where id = $1', [accepted.id, acceptanceOf]);
      await p.owner.query('alter table acceptance enable trigger user');
      await p.owner.query('update project set version = version + 1 where id = $1', [p.ids.qlr]);
    };
    try {
      // With its delivery alone, and no day the plan was marked, the day it was delivered.
      await set(null, goLive.id);
      expect(await goLiveDone()).toMatchObject({ status: { on: accepted.on }, today: { on: accepted.on }, keyDate: accepted.on, task: accepted.on });
      // With neither, no day is made up: the plan holds one it was planned for, and nobody reads it.
      await set(null, other.id);
      const said = await goLiveDone();
      expect(said).toMatchObject({ status: { on: null, days: null }, today: { on: null, days: null }, keyDate: null, task: null });
      expect(said.pack).toMatch(/^Go-live: due 30 September 2026 \(Clause 4\.3\); done; /);
      expect(said.planned).toMatch(/^2026-/);
    } finally {
      await set(goLive.done, goLive.id);
    }
  });

  it('is what the database’s one rule gives, for every done task of every project', async () => {
    for (const [who, project] of [['layla', p.ids.qpp], ['layla', p.ids.wgr], ['hana', p.ids.qlr]] as const) {
      const plan = await p.api(who).plan.get.query({ projectId: project });
      const rows = (await p.owner.query<{ id: string; on: string | null }>('select id, app.milestone_done_day(id)::text as on from plan_task where project_id = $1', [project])).rows;
      const kept = new Map(rows.map((r) => [r.id, r.on]));
      const done = plan.tasks.filter((t) => !t.summary && t.status === 'done');
      expect(done.length).toBeGreaterThan(0);
      expect(done.map((t) => [t.name, t.doneOn])).toEqual(done.map((t) => [t.name, kept.get(t.id)]));
      expect(plan.tasks.filter((t) => t.status !== 'done' && t.doneOn !== null)).toEqual([]);
    }
  });
});

describe('when something is expected', () => {
  it('is one finish on the status, All my projects and the plan, each date with what it rests on, and never the planned 22 August', async () => {
    const layla = p.api('layla');
    const plan = await layla.plan.get.query({ projectId: p.ids.qpp });
    const digest = await digestOf('layla', p.ids.qpp);
    expect(digest.status!.finish).toMatchObject({
      contract: { date: '2027-08-31' },
      restToPlan: { on: '2027-09-26', days: 26 },
      atPace: { on: '2027-12-08', days: 99 },
      finished: null,
    });
    expect(plan.keyDate).toMatchObject({ planned: '2027-08-22', expected: '2027-09-26' });
    expect(finishLine('en', digest.status!.finish!)).toBe('26 September 2027 if the rest goes to plan, or 8 December 2027 at the pace so far');
    // No unfinished task is expected before today, and one that is done is expected no more.
    expect(plan.tasks.filter((t) => t.expected !== null && (t.expected < TODAY || t.status === 'done'))).toEqual([]);
  });

  it('is the same in What if, for the plan as it is, on all three projects: in sprints, step by step, and once it has finished', async () => {
    for (const [who, projectId, on, pace] of [
      ['layla', p.ids.qpp, '2027-09-26', '2027-12-08'],
      ['layla', p.ids.wgr, '2027-07-15', '2027-07-15'],
      ['hana', p.ids.qlr, '2026-10-28', '2026-10-28'],
    ] as const) {
      const { forecast } = (await p.api(who).status.read.query({ projectId }))!;
      expect([forecast!.earliest, forecast!.likely]).toEqual([on, pace]);
      const finish = (await digestOf(who, projectId)).status!.finish;
      expect((await p.api(who).whatIf.list.query({ projectId })).planAsIs).toEqual(finish);
      const { plan, result } = await p.api(who).whatIf.get.query({ projectId, id: null });
      expect(plan.finish).toEqual(finish);
      // A scenario is read against the same dates, so none starts from another finish.
      if (!plan.finish.finished) expect(result.key.asIs).toEqual({ earliest: on, likely: pace });
    }
  });

  it('is the release’s own forecast for the milestone it delivers', async () => {
    const plan = await p.api('layla').plan.get.query({ projectId: p.ids.wgr });
    const status = await p.api('layla').status.read.query({ projectId: p.ids.wgr });
    const releases = status!.forecast!.agile!.releases.filter((r) => r.milestoneId && r.likely);
    expect(releases.length).toBeGreaterThan(0);
    expect(releases.map((r) => [r.name, plan.tasks.find((t) => t.id === r.milestoneId)!.atPace])).toEqual(releases.map((r) => [r.name, r.likely]));
  });

  it('is said to the sponsor with what each date rests on, in both languages', async () => {
    const { milestones } = await p.api('omar').sponsor.home.query({ projectId: p.ids.qpp });
    expect(milestonesTitle('en', milestones)).toContain('if the rest goes to plan');
    expect(milestonesTitle('ar', milestones)).toContain('إذا سار باقي العمل وفق الخطة');
    const key = milestones.find((m) => m.key)!;
    expect(expectedText('en', key)).toBe('26 September 2027 if the rest goes to plan, or 8 December 2027 at the pace so far');
    expect(JSON.stringify(milestones)).not.toContain('2027-08-22');
  });
});

describe('a contract date', () => {
  it('is the same set in the plan, Health and What if, a task with a length among them', async () => {
    const layla = p.api('layla');
    const plan = await layla.plan.get.query({ projectId: p.ids.qpp });
    const dated = plan.tasks.filter((t) => t.contractDate);
    expect(dated.find((t) => t.name === 'Production environment ready')!.duration).toBeGreaterThan(0);
    const { result } = await layla.whatIf.get.query({ projectId: p.ids.qpp, id: null });
    expect(result.milestones.map((m) => m.name).sort()).toEqual(dated.map((t) => t.name).sort());
    const schedule = (await layla.status.health.query({ projectId: p.ids.qpp })).rings.find((r) => r.domain === 'schedule')!;
    const items = (key: string) => schedule.checks.find((c) => c.key === key)!.items;
    expect([items('dates_missed').length, items('dates_expected_missed').length]).toEqual([plan.counts.datesMissed, plan.counts.datesExpectedMissed]);
    expect([plan.counts.datesMissed, plan.counts.datesExpectedMissed]).toEqual([1, 5]);
    expect(plan.counts.noDatePassed).toBe(false);
    expect([...items('dates_missed'), ...items('dates_expected_missed')].every((i) => dated.some((t) => t.id === i.id))).toBe(true);
  });

  it('met after its day is counted as that on a finished project, never as a date nobody missed', async () => {
    const plan = await p.api('hana').plan.get.query({ projectId: p.ids.qlr });
    const late = plan.tasks.filter((t) => t.contractDate && t.doneOn! > t.deadline!).map((t) => t.name);
    expect(late).toContain('Go-live');
    expect(plan.counts).toMatchObject({ datesMissed: 0, datesExpectedMissed: 0, datesMetLate: late.length, noDatePassed: false });
    // Wadi Ghaim has passed none of its contract dates with the work not done.
    const wadi = await p.api('layla').plan.get.query({ projectId: p.ids.wgr });
    expect(wadi.counts).toMatchObject({ datesMissed: 0, datesMetLate: 0, noDatePassed: true });
  });

  it('keeps both days while the contract gives two, for Health and the sponsor, and one once it is settled', async () => {
    const layla = p.api('layla');
    const NAME = 'Release for user acceptance testing';
    const both = async () => {
      const health = (await layla.status.health.query({ projectId: p.ids.qpp })).rings.find((r) => r.domain === 'schedule')!.checks.flatMap((c) => c.items).find((i) => i.name === NAME)!;
      const row = (await p.api('omar').sponsor.home.query({ projectId: p.ids.qpp })).milestones.find((m) => m.name === NAME)!;
      return [contractDateText('en', { due: health.date!, other: health.other ?? null }), contractDateText('en', { due: row.due!, other: row.other })];
    };
    const open = 'due 15 June or 22 June 2027; the contract gives two dates';
    expect(await both()).toEqual([open, open]);
    const row = (await layla.plan.get.query({ projectId: p.ids.qpp })).tasks.find((t) => t.name === NAME)!;
    const settled = await layla.plan.updateTask.mutate({ taskId: row.id, version: row.version, altDeadline: null });
    try {
      expect(await both()).toEqual(['due 15 June 2027', 'due 15 June 2027']);
    } finally {
      await layla.plan.updateTask.mutate({ taskId: row.id, version: settled.version, altDeadline: row.altDeadline });
    }
  });
});

describe('the project’s clock', () => {
  /** Every value of an answer that is a moment or a day, with where it is. */
  const daysIn = (value: unknown, path = ''): [string, string][] =>
    value instanceof Date
      ? [[path, value.toISOString()]]
      : typeof value === 'string'
        ? /^\d{4}-\d{2}-\d{2}(T|$)/.test(value) ? [[path, value]] : []
        : value && typeof value === 'object'
          ? Object.entries(value).flatMap(([k, v]) => daysIn(v, `${path}.${k}`))
          : [];
  /** Half past midnight in Riyadh so many days ago, which by UTC is still the evening before. */
  const back = (days: number) => `(date_trunc('day', now() at time zone 'Asia/Riyadh') - interval '${days} days' + interval '30 minutes') at time zone 'Asia/Riyadh'`;

  it('dates what is done now on the project’s today, on the Documents, the reading, the plans and the Schedule', async () => {
    const layla = p.api('layla');
    const projectId = p.ids.qpp;
    const question = (await layla.reading.questions.query({ projectId }))[0]!;
    await layla.reading.answer.mutate({ questionId: question.id, version: question.version, answer: 'By the end of March.' });
    expect((await layla.reading.state.query({ projectId })).run!.readOn).toBe(TODAY);
    expect((await layla.reading.questions.query({ projectId })).find((q) => q.id === question.id)!.answeredOn).toBe(TODAY);
    expect((await layla.projects.documents.query({ projectId })).filter((d) => d.readOn !== null).map((d) => d.readOn)).toEqual([TODAY]);

    const fact = (await layla.reading.items.query({ projectId })).find((i) => i.reviewStatus === 'proposed')!;
    await layla.reading.review.mutate({ action: 'confirm', itemId: fact.id, version: fact.version });
    expect((await layla.reading.items.query({ projectId })).find((i) => i.id === fact.id)!.reviewedOn).toBe(TODAY);

    await layla.plans.draft.mutate({ projectId, kinds: ['charter'], language: 'en' });
    const listed = await layla.plans.list.query({ projectId });
    if (!listed.visible) throw new Error('Layla sees the plans');
    expect(listed.plans.find((x) => x.kind === 'charter')!.current!.updatedOn).toBe(TODAY);
    const charter = await layla.plans.get.query({ projectId, kind: 'charter' });
    expect([charter.version!.createdOn, charter.version!.updatedOn, charter.versions[0]!.createdOn]).toEqual([TODAY, TODAY, TODAY]);

    // The baseline keeps the story's day.
    expect((await layla.plan.get.query({ projectId })).baseline!.savedOn).toBe('2026-12-01');
    expect((await layla.status.read.query({ projectId }))!.forecast!.baselineSavedOn).toBe('2026-12-01');

    const task = (await layla.plan.get.query({ projectId })).tasks.find((t) => t.name === 'Write the solution design document')!;
    const { id } = await layla.tasks.addComment.mutate({ taskId: task.id, body: 'Said today.' });
    const said = (await layla.tasks.activity.query({ taskId: task.id })).items.find((i) => i.id === id)!;
    expect(said.on).toBe(TODAY);
  });

  it('dates a moment by the day it was where the project is, moved as the project’s today is', async () => {
    const hana = p.api('hana');
    const projectId = p.ids.qpp;
    const version = (await p.api('layla').plans.get.query({ projectId, kind: 'charter' })).version!.id;
    await p.owner.query(`update plan_version set created_at = ${back(4)} where id = $1`, [version]);
    expect((await hana.plans.get.query({ projectId, kind: 'charter' })).version!.createdOn).toBe('2027-03-06');
    const row = (await hana.archive.items.query({ projectId })).items.find((i) => i.id === version)!;
    expect([row.datedOn, row.addedOn]).toEqual(['2027-03-06', '2027-03-06']);
  });

  it('gives no day later than the project’s today, and the contract the day the story gives it', async () => {
    const layla = p.api('layla');
    const projectId = p.ids.qpp;
    const files = await layla.archive.items.query({ projectId });
    const contract = files.items.find((i) => i.type === 'source' && i.subKind === 'contract')!;
    expect(contract.addedOn).toBe('2026-12-01');
    const answers = {
      plans: await layla.plans.list.query({ projectId }),
      reading: await layla.reading.state.query({ projectId }),
      questions: (await layla.reading.questions.query({ projectId })).map((q) => q.answeredOn),
      documents: (await layla.projects.documents.query({ projectId })).map((d) => d.readOn),
      archive: files.items.map((i) => [i.datedOn, i.addedOn]),
    };
    const found = daysIn(answers);
    expect(found.length).toBeGreaterThan(5);
    // A day of the project, never a moment for the page to turn into one, and none still to come.
    expect(found.filter(([, v]) => v.length !== 10 || v > TODAY)).toEqual([]);
  });

  it('says one day for an approved plan, on its page, in its versions and in the archive', async () => {
    const hana = p.api('hana');
    const projectId = p.ids.qlr;
    const charter = await hana.plans.get.query({ projectId, kind: 'charter' });
    const row = (await hana.archive.items.query({ projectId })).items.find((i) => i.id === charter.version!.id)!;
    expect(charter.version!.approvedOn).toBe('2026-03-01');
    expect([charter.versions[0]!.approvedOn, row.datedOn]).toEqual(['2026-03-01', '2026-03-01']);
  });
});

describe('what needs a person', () => {
  it('shows Layla the people to talk to and never counts them among what needs her, on her project and on All my projects alike', async () => {
    const digest = await digestOf('layla', p.ids.qpp);
    const rows = waitingRows(digest.counts!);
    const people = rows.find((r) => r.kind === 'people')!;
    expect(people.count).toBeGreaterThan(0);
    // Both pages read her matters, with the people beside them: no matter and no row of "When you have time" is one of them.
    const list = await p.api('layla').matters.list.query({ projectId: p.ids.qpp });
    expect(list.people).toBe(people.count);
    expect([...list.matters, ...list.later].map((m) => m.kind as string)).not.toContain('people');
  });

  it('counts none of the decisions the sponsor was asked as the project manager’s to make', async () => {
    const log = await p.api('layla').decisions.list.query({ projectId: p.ids.qpp });
    expect(decisionCounts(log.decisions, log.today)).toEqual({ toMake: 0, withSponsor: 2, toLookBack: 1, late: 0 });
    expect((await digestOf('layla', p.ids.qpp)).counts!.money).toMatchObject({ toDecide: 0, toLookBack: 1 });
  });
});

describe('a register nobody has filled in', () => {
  const laid = async (projectId: string, kind: 'sponsor_summary' | 'client_progress', locale: 'en' | 'ar' = 'en') => {
    const { id } = await p.api('layla').reports.create.mutate({ projectId, kind, language: locale, milestoneTaskId: null });
    const page = await p.api('layla').reports.get.query({ projectId, id, locale });
    if (page.view !== 'manager') throw new Error('Layla manages both projects');
    const stored = JSON.stringify((await p.owner.query('select content from outgoing where id = $1', [id])).rows[0]!.content);
    return { stored, of: (key: string) => page.laid[0]!.blocks.find((b) => b.key === key) };
  };

  it('is said to have no entry confirmed in the sponsor’s report, never to hold nothing to report', async () => {
    for (const projectId of [p.ids.qpp, p.ids.wgr]) {
      const report = await laid(projectId, 'sponsor_summary');
      expect([report.of('risks')!.empty, report.of('issues')!.empty]).toEqual(['No risk confirmed yet.', 'No issue confirmed yet.']);
    }
    const arabic = await laid(p.ids.qpp, 'sponsor_summary', 'ar');
    expect([arabic.of('risks')!.empty, arabic.of('issues')!.empty]).toEqual(['لم يُؤكَّد أي خطر بعد.', 'لم تُؤكَّد أي مشكلة بعد.']);
    // The client's report leaves both sections out, and what is kept of it says nothing of why.
    const client = await laid(p.ids.qpp, 'client_progress');
    for (const key of ['risks', 'issues']) expect(client.of(key)).toMatchObject({ leftOut: true, empty: null });
    expect(client.stored).not.toMatch(/noneConfirmed|confirmed yet/);
  });

  it('gives the portfolio no count of risks or issues until one is confirmed, and the lessons it holds', async () => {
    const { rows } = await p.api('noura').portfolio.list.query();
    const counts = (code: string) => rows.find((r) => r.code === code)!.counts!;
    for (const code of ['QPP', 'WGR', 'QLR']) expect([code, 'risksOpen' in counts(code), 'risksNeedAttention' in counts(code), 'issuesOpen' in counts(code)]).toEqual([code, false, false, false]);
    expect(columnCount('en', counts('QPP').risksNeedAttention)).toBe('No register yet');
    expect(registerLines('en', counts('QLR'))!.map((l) => `${l.label}: ${l.text}`)).toEqual([
      'Risks: None confirmed',
      'Issues: None confirmed',
      'Assumptions: None confirmed',
      'Dependencies: None confirmed',
      'Lessons: 4 confirmed in the project',
    ]);
  });
});

describe('what is late in a custom report', () => {
  const counts = async (projectId: string, measures: string[]) => {
    const query = { measures, dimensions: [], filters: [], period: { kind: 'range', from: '2026-01-01', to: '2028-12-31' }, sort: null };
    const outcome = await p.api(projectId === p.ids.qlr ? 'hana' : 'layla').customReports.run.query({ projectId, query: query as never });
    if (!outcome.ok) throw new Error(JSON.stringify(outcome.refusals));
    return outcome.result.totals;
  };

  it('is what the Schedule and Commitments count that day, on all three projects', async () => {
    for (const projectId of [p.ids.qpp, p.ids.wgr, p.ids.qlr]) {
      const who = projectId === p.ids.qlr ? 'hana' : 'layla';
      const plan = await p.api(who).plan.get.query({ projectId });
      const late = plan.tasks.filter((t) => t.late && !t.summary);
      expect(late).toHaveLength(plan.counts.late);
      expect([projectId, await counts(projectId, ['tasks_overdue', 'milestones_overdue', 'commitments_overdue'])]).toEqual([
        projectId,
        [plan.counts.late, late.filter((t) => t.milestone).length, (await p.api(who).commitments.list.query({ projectId })).commitments.filter((c) => c.overdue).length],
      ]);
    }
    expect(await counts(p.ids.qpp, ['tasks_overdue', 'milestones_overdue'])).toEqual([5, 1]);
  });

  it('is never what is only expected to finish late, which has its own name', async () => {
    const [late, finishingLate] = await counts(p.ids.qpp, ['tasks_overdue', 'tasks_late']);
    expect(finishingLate).toBeGreaterThan(late!);
    // The finished project has nothing late, and says what finished late, go-live among it.
    expect(await counts(p.ids.qlr, ['tasks_overdue', 'milestones_overdue', 'milestones_missed'])).toEqual([0, 0, expect.any(Number)]);
    expect((await counts(p.ids.qlr, ['milestones_missed']))[0]).toBeGreaterThan(0);
  });
});

describe('the archive check on a running project', () => {
  it('says that there is none where the project has no instalment, signed document, lesson or plan, and counts only what it could look at', async () => {
    for (const projectId of [p.ids.qpp, p.ids.wgr]) {
      const { lines, summary } = await p.api('layla').archive.check.query({ projectId });
      const none = lines.filter((l) => l.state === 'nothing').map((l) => l.check);
      const [{ plans }] = (await p.owner.query('select count(*)::int as plans from plan_version v join plan_document d on d.id = v.document_id where d.project_id = $1', [projectId])).rows as [{ plans: number }];
      expect([projectId, none.includes('plan_not_approved')]).toEqual([projectId, plans === 0]);
      expect(none).toEqual(expect.arrayContaining(['final_payment_unclaimed', 'signed_copy_missing', 'lessons_unconfirmed']));
      expect(summary).toEqual({ met: lines.filter((l) => l.state === 'in_place').length, total: 10 - none.length, gaps: lines.filter((l) => l.state === 'gap').length });
    }
  });
});
