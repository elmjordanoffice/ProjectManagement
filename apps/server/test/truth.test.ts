/**
 * One answer everywhere (docs/architecture.md section 3.19): the pages that say when something finished, when
 * it is expected, which dates the contract sets and what needs a person read the same facts, on the seed's
 * three projects as they are played, with the day pinned to Wednesday 10 March 2027.
 */
import { countsInRing, decisionCounts, ringKeys, waitingRows, type TodayDigest } from '@almodeer/domain';
import { contractDateText, expectedText, finishLine, milestonesTitle, sinceLineText } from '@almodeer/i18n';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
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
    expect(row).toMatchObject({ status: 'on_track', shown: 'finished', finish: { finished: { on: '2026-11-03', days: 34 }, restToPlan: null, atPace: null, noDate: null } });
    expect(finishLine('en', row.finish!)).toBe('Finished on 3 November 2026, 34 days after its contract date');
  });

  it('is said to have finished on its day since the person last looked, with no likely date', async () => {
    const hana = p.api('hana');
    await hana.since.list.query({ projectId: p.ids.qlr, space: 'today' });
    // Hana last looked before the snapshot that holds the finish was recorded.
    const first = (await p.owner.query<{ at: Date }>('select min(computed_at) as at from status_snapshot where project_id = $1 and likely_on = $2 and computed_on >= $2', [p.ids.qlr, '2026-11-03'])).rows[0]!;
    await p.owner.query("update last_seen set seen_at = $2::timestamptz - interval '1 second' where project_id = $1", [p.ids.qlr, first.at]);
    const list = await hana.since.list.query({ projectId: p.ids.qlr, space: 'today' });
    const status = list.lines.filter((l) => l.kind === 'status');
    const said = status.map((l) => sinceLineText('en', l));
    expect(said.filter((text) => text.startsWith('Finished on 3 November 2026, 34 days after its contract date.'))).toHaveLength(1);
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
    expect(said).toMatchObject({ status: { on: '2026-11-03', days: 34 }, today: { on: '2026-11-03', days: 34 }, keyDate: '2026-11-03', task: '2026-11-03' });
    expect(said.pack).toContain('done on 3 November 2026');
  });

  it('is none in all four when none is recorded, and never the planned day', async () => {
    const goLive = (await p.owner.query<{ id: string; done: string }>("select id, actual_finish_on::text as done from plan_task where project_id = $1 and name = 'Go-live'", [p.ids.qlr])).rows[0]!;
    const accepted = (await p.owner.query<{ id: string; on: string }>('select id, accepted_on::text as on from acceptance where task_id = $1', [goLive.id])).rows[0]!;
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
      // With its acceptance alone, the day it was accepted.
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

  it('is the actual finish, else what the database gives a milestone, for every done task of every project', async () => {
    for (const [who, project] of [['layla', p.ids.qpp], ['layla', p.ids.wgr], ['hana', p.ids.qlr]] as const) {
      const plan = await p.api(who).plan.get.query({ projectId: project });
      const rows = (await p.owner.query<{ id: string; on: string | null }>('select id, coalesce(actual_finish_on, app.milestone_done_day(id))::text as on from plan_task where project_id = $1', [project])).rows;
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
    expect([...items('dates_missed'), ...items('dates_expected_missed')].every((i) => dated.some((t) => t.id === i.id))).toBe(true);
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

describe('what needs a person', () => {
  it('shows Layla the people to talk to and never counts them, on her project and on All my projects alike', async () => {
    const digest = await digestOf('layla', p.ids.qpp);
    const rows = waitingRows(digest.counts!);
    const people = rows.find((r) => r.kind === 'people')!;
    expect(people.count).toBeGreaterThan(0);
    const inRing = ringKeys(digest).filter((k) => k.startsWith('row:'));
    expect(inRing).toEqual(rows.filter((r) => r.kind !== 'people').map((r) => `row:${r.key}`));
    expect(inRing).toHaveLength(rows.length - 1);
    expect(countsInRing('people')).toBe(false);
  });

  it('counts none of the decisions the sponsor was asked as the project manager’s to make', async () => {
    const log = await p.api('layla').decisions.list.query({ projectId: p.ids.qpp });
    expect(decisionCounts(log.decisions, log.today)).toEqual({ toMake: 0, withSponsor: 2, toLookBack: 1, late: 0 });
    expect((await digestOf('layla', p.ids.qpp)).counts!.money).toMatchObject({ toDecide: 0, toLookBack: 1 });
  });
});
