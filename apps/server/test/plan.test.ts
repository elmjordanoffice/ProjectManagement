/**
 * The Project plan and Tasks through the API, as the app uses them: reading the computed
 * schedule, editing it the way MS Project does, progress, comments, workload and live updates.
 */
import net from 'node:net';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it, onTestFinished, vi } from 'vitest';
import { createPool, DEMO } from '@almodeer/db';
import { emptySection, sectionsOf } from '@almodeer/domain';
import { messages } from '@almodeer/i18n';
import { planId } from '../../../packages/db/seed/plan';
import { roleUrl } from '../../../packages/db/scripts/env';
import { prepareTestDatabase, TEST_DB } from '../../../packages/db/test/harness';
import { createApp } from '../src/app';
import { loadEnv } from '../src/env';
import { renderHtml } from '../src/exports/render';
import { NOTHING, type Hears } from '../src/live/hears';
import { STREAMS_EACH } from '../src/live/route';
import { LiveUpdates, type Listener } from '../src/live/updates';
import { layoutPlan } from '../src/plans/export';
import { baseEnv, client as clientFor, code, message, signIn as signInTo } from './helpers';

let pools: { app: pg.Pool; auth: pg.Pool };
let created: ReturnType<typeof createApp>;
const TODAY = '2027-03-10';

beforeAll(async () => {
  await prepareTestDatabase();
  pools = { app: createPool(baseEnv.DATABASE_URL), auth: createPool(baseEnv.AUTH_DATABASE_URL) };
  created = createApp(loadEnv({ ...baseEnv, ALMODEER_TODAY: TODAY }), pools);
}, 60_000);

afterAll(async () => {
  await created?.events.stop();
  await pools?.app.end();
  await pools?.auth.end();
});

const cookies = new Map<string, string>();
async function as(user: keyof typeof DEMO.users) {
  const email = DEMO.users[user].email;
  if (!cookies.has(email)) cookies.set(email, await signInTo(created.app, email));
  return clientFor(created.app, cookies.get(email)!);
}

type Api = Awaited<ReturnType<typeof as>>;
const plan = (api: Api) => api.plan.get.query({ projectId: DEMO.project });
const taskIn = async (api: Api, key: string) => (await plan(api)).tasks.find((t) => t.id === planId(key))!;
/** A task's changes and comments, newest first, as its activity lists them. */
const changesOf = async (api: Api, taskId: string) => (await api.tasks.activity.query({ taskId })).items.flatMap((i) => (i.kind === 'change' ? [i] : [])).reverse();
const commentsOf = async (api: Api, taskId: string) => (await api.tasks.activity.query({ taskId })).items.flatMap((i) => (i.kind === 'comment' ? [i] : []));

async function refusal(promise: Promise<unknown>): Promise<{ code: string | undefined; message: string | undefined }> {
  try {
    await promise;
  } catch (e) {
    return { code: code(e), message: message(e) };
  }
  throw new Error('expected a refusal');
}

describe('reading the plan', () => {
  it('computes the demo schedule from the links and durations', async () => {
    const p = await plan(await as('layla'));
    expect(p.canEdit).toBe(true);
    expect(p.today).toBe(TODAY);
    // The overview counts the days from the same date, so the two pages never disagree.
    expect((await (await as('layla')).projects.get.query({ projectId: DEMO.project })).today).toBe(TODAY);
    expect(p.tasks).toHaveLength(34);
    expect(p.projectStart).toBe('2027-01-10');
    expect(p.projectFinish).toBe('2027-09-26');
    expect(p.issues).toEqual([]);
    const byKey = (key: string) => p.tasks.find((t) => t.id === planId(key))!;
    expect(byKey('m6')).toMatchObject({ milestone: true, start: '2027-08-22', deadline: '2027-08-31', deadlineMissed: false, critical: true });
    expect(byKey('sdd')).toMatchObject({ row: 7, predecessors: '6SS+5d', critical: true });
    expect(byKey('envs').predecessors).toBe('7FS-5d');
    expect(byKey('design')).toMatchObject({ summary: true, wbs: '2', assignees: [] });
    // The baseline was saved before the integration estimate grew from 35 to 40 days.
    expect(byKey('his').variance).toEqual({ startDays: 0, finishDays: 5 });
    expect(p.people.map((x) => x.name)).toContain('Tariq Habib');
  });

  it('says what each task waits for', async () => {
    const p = await plan(await as('layla'));
    const review = p.tasks.find((t) => t.id === planId('review'))!;
    expect(review.ready).toBe(false);
    expect(review.waitingOn.sort()).toEqual([planId('sdd'), planId('ux')].sort());
    // Named in the plan's own order, so a card names the same task first on every visit.
    const order = (id: string) => p.tasks.findIndex((t) => t.id === id);
    const again = (await plan(await as('layla'))).tasks.find((t) => t.id === planId('review'))!.waitingOn;
    expect(again.map(order)).toEqual([...again.map(order)].sort((a, b) => a - b));
    // The workshops it waits for are done, so the design document can go ahead.
    expect(p.tasks.find((t) => t.id === planId('sdd'))!).toMatchObject({ ready: true, waitingOn: [] });
    // A finished task is not "ready": there is nothing left to start.
    expect(p.tasks.find((t) => t.id === planId('sponsor'))!).toMatchObject({ status: 'done', ready: false });
  });

  it('the team and the sponsor see it but cannot change it; the client and the owner without a project role do not see it', async () => {
    const yousef = await plan(await as('yousef'));
    expect(yousef.canEdit).toBe(false);
    expect(yousef.myPersonId).toBe(DEMO.people.yousef);
    expect((await plan(await as('omar'))).canEdit).toBe(false);
    for (const user of ['salma', 'rami', 'faris'] as const) {
      expect([user, (await refusal(plan(await as(user)))).code]).toEqual([user, 'FORBIDDEN']);
    }
  });
});

describe('one schedule story', () => {
  it('names the date the header leads with, where the plan ends, and a deadline passed with the work unfinished', async () => {
    const p = await plan(await as('layla'));
    // Go-live carries the contract's finish date; the plan's own end is the warranty handover.
    expect(p.keyDate).toEqual({ taskId: planId('m6'), name: 'Go-live', deadline: '2027-08-31', source: 'Clause 4.4', planned: '2027-08-22', late: false, expected: '2027-09-26', doneOn: null });
    const after = (await (await as('layla')).plan.moveUnfinishedPreview.query({ projectId: DEMO.project })).planEnd.after;
    expect(p.planEnd).toEqual({ finish: '2027-09-26', phase: 'Warranty and handover', expected: after });
    // The milestone is still planned for 28 February, but 7 March has passed and it has not happened.
    const m2 = p.tasks.find((t) => t.id === planId('m2'))!;
    expect(m2).toMatchObject({ finish: '2027-02-28', deadline: '2027-03-07', deadlineMissed: true, deadlineSource: 'Annex B, M2' });
    expect(p.counts).toMatchObject({ datesMissed: 1, datesExpectedMissed: 5 });
    // The critical path runs through two tasks already done: they hold nothing up, so the count leaves them out.
    expect(p.tasks.filter((x) => !x.summary && x.critical)).toHaveLength(16);
    expect(p.counts).toMatchObject({ late: 5, behind: 0, critical: 14 });
    // The contract gives two dates for the release, open with the client.
    expect(p.tasks.find((t) => t.id === planId('m4'))!).toMatchObject({
      deadline: '2027-06-15',
      deadlineSource: 'Clause 4.3',
      altDeadline: { date: '2027-06-22', source: 'Annex B, M4' },
    });
    // Tasks only waiting for late work are not counted as behind; what they wait for is.
    const behindAndWaiting = p.tasks.filter((t) => !t.summary && t.progress === 'behind' && t.waitingOn.length > 0);
    expect(p.counts.behind).toBe(p.tasks.filter((t) => !t.summary && t.progress === 'behind').length - behindAndWaiting.length);
  });

  it('gives the key date to everyone who sees the plan', async () => {
    for (const user of ['omar', 'yousef'] as const) {
      const { keyDate } = await plan(await as(user));
      expect([user, keyDate?.planned, keyDate?.expected]).toEqual([user, '2027-08-22', '2027-09-26']);
    }
  });

  it('records where a deadline comes from and a second date, settles it, and clears both with the deadline', async () => {
    const layla = await as('layla');
    let m3 = await taskIn(layla, 'm3');
    let v = (await layla.plan.updateTask.mutate({ taskId: m3.id, version: m3.version, altDeadline: { date: '2027-05-07', source: 'Annex C' } })).version;
    m3 = await taskIn(layla, 'm3');
    expect(m3).toMatchObject({ deadline: '2027-04-30', deadlineSource: 'Annex B, M3', altDeadline: { date: '2027-05-07', source: 'Annex C' } });
    // A second date the same as the deadline is no second date.
    expect((await refusal(layla.plan.updateTask.mutate({ taskId: m3.id, version: v, altDeadline: { date: '2027-04-30', source: null } }))).message).toBe('invalid');
    // Keeping the other date: it becomes the deadline and the conflict is gone.
    v = (await layla.plan.updateTask.mutate({ taskId: m3.id, version: v, deadline: '2027-05-07', deadlineSource: 'Annex C', altDeadline: null })).version;
    expect(await taskIn(layla, 'm3')).toMatchObject({ deadline: '2027-05-07', deadlineSource: 'Annex C', altDeadline: null });
    v = (await layla.plan.updateTask.mutate({ taskId: m3.id, version: v, altDeadline: { date: '2027-04-30', source: 'Annex B, M3' } })).version;
    v = (await layla.plan.updateTask.mutate({ taskId: m3.id, version: v, deadline: null })).version;
    expect(await taskIn(layla, 'm3')).toMatchObject({ deadline: null, deadlineSource: null, altDeadline: null });
    await layla.plan.updateTask.mutate({ taskId: m3.id, version: v, deadline: '2027-04-30', deadlineSource: 'Annex B, M3' });
    // The task history counts a change to the source or the second date as a deadline change.
    const history = await changesOf(layla, m3.id);
    expect(history.filter((h) => h.changes.includes('deadline')).length).toBeGreaterThanOrEqual(5);
    // Only the project manager records them.
    const yousef = await as('yousef');
    const now = await taskIn(layla, 'm3');
    expect((await refusal(yousef.plan.updateTask.mutate({ taskId: now.id, version: now.version, deadlineSource: 'Clause 1' }))).code).toBe('FORBIDDEN');
  });
});

describe('moving unfinished work to after today', () => {
  it('previews the move: the tasks moved, the new forecast and the deadlines then missed, changing nothing', async () => {
    const layla = await as('layla');
    const before = await plan(layla);
    const preview = await layla.plan.moveUnfinishedPreview.query({ projectId: DEMO.project });
    expect(preview.today).toBe(TODAY);
    const moved = new Map(preview.moved.map((m) => [m.taskId, m]));
    // The design document, 60% done and planned to finish in February, keeps its start and runs on past today.
    expect(preview).toMatchObject({ from: TODAY, plannedBeforeToday: 8 });
    expect(moved.get(planId('sdd'))).toMatchObject({ startBefore: before.tasks.find((t) => t.id === planId('sdd'))!.start, how: 'resumes' });
    expect(moved.get(planId('sdd'))!.finishAfter >= TODAY).toBe(true);
    // The acceptance milestone waits for it, so it moves with it and needs no edit of its own.
    expect(moved.get(planId('m2'))).toMatchObject({ startBefore: '2027-02-28', how: 'follows' });
    expect(preview.updates.map((u) => u.taskId)).toContain(planId('sdd'));
    expect(preview.updates.map((u) => u.taskId)).not.toContain(planId('m2'));
    // Nothing done moves.
    for (const key of ['sponsor', 'mobilise', 'kickoff', 'workshops']) expect(moved.has(planId(key))).toBe(false);
    // Go-live is forecast later once late work no longer catches up by itself.
    expect(preview.keyDate).toMatchObject({ name: 'Go-live', deadline: '2027-08-31', before: '2027-08-22' });
    expect(preview.keyDate!.after > preview.keyDate!.before).toBe(true);
    expect(preview.planEnd.before).toBe('2027-09-26');
    expect(preview.planEnd.after > preview.planEnd.before).toBe(true);
    const m2 = preview.missed.find((m) => m.taskId === planId('m2'))!;
    expect(m2).toMatchObject({ deadline: '2027-03-07', newly: false });
    // The plan itself has not changed.
    expect((await plan(layla)).tasks.map((t) => [t.id, t.start, t.finish, t.version])).toEqual(before.tasks.map((t) => [t.id, t.start, t.finish, t.version]));
  });

  it('the Schedule plan and its export say its dates assume late work catches up, to those who see the plan', async () => {
    for (const user of ['layla', 'omar'] as const) {
      expect([user, (await (await as(user)).plans.get.query({ projectId: DEMO.project, kind: 'schedule' })).lateWork]).toEqual([user, 8]);
    }
    // Other plans have no such dates.
    expect((await (await as('layla')).plans.get.query({ projectId: DEMO.project, kind: 'charter' })).lateWork).toBe(0);
    const content = { language: 'en' as const, sections: Object.fromEntries(sectionsOf('schedule').map((d) => [d.key, emptySection(d)])) };
    const source = { kind: 'schedule' as const, content, number: 1, status: 'draft' as const, approvedBy: null, approvedOn: null, project: { name: 'Portal', code: 'P', client: null }, today: TODAY };
    expect(layoutPlan({ ...source, lateWork: 8 }, 'en').warning).toBe('Planned dates assume late work catches up. 8 unfinished tasks are still planned before today.');
    expect(layoutPlan({ ...source, lateWork: 8 }, 'ar').warning).toContain(messages('ar').plans.lateWarning);
    expect(layoutPlan({ ...source, lateWork: 0 }, 'en').warning).toBeNull();
    expect(renderHtml(layoutPlan({ ...source, lateWork: 8 }, 'en'))).toContain('class="warning"');
  });

  it('gives anyone who reads the plan the day the key date is expected if the rest goes to plan', async () => {
    const preview = await (await as('layla')).plan.moveUnfinishedPreview.query({ projectId: DEMO.project });
    for (const user of ['layla', 'yousef', 'omar'] as const) {
      const { keyDate } = await plan(await as(user));
      expect([user, keyDate!.planned, keyDate!.expected]).toEqual([user, '2027-08-22', preview.keyDate!.after]);
    }
    // A client representative reads no plan, so no date it only expects.
    expect((await refusal(plan(await as('salma')))).code).toBe('FORBIDDEN');
  });

  it('only the project manager may preview or move work', async () => {
    for (const user of ['yousef', 'omar', 'salma'] as const) {
      const api = await as(user);
      expect([user, (await refusal(api.plan.moveUnfinishedPreview.query({ projectId: DEMO.project }))).code]).toEqual([user, 'FORBIDDEN']);
      expect([user, (await refusal(api.plan.moveUnfinished.mutate({ projectId: DEMO.project, expected: [{ taskId: planId('sdd'), version: 1 }] }))).code]).toEqual([
        user,
        'FORBIDDEN',
      ]);
    }
  });

  it('applies the move as one change, refuses one made against an older preview, and undoes it', async () => {
    const layla = await as('layla');
    const before = await plan(layla);
    const preview = await layla.plan.moveUnfinishedPreview.query({ projectId: DEMO.project });
    const expected = preview.updates.map((u) => ({ taskId: u.taskId, version: u.version }));
    // A preview the plan has moved on from is refused, and nothing moves.
    const stale = expected.map((e, i) => (i === 0 ? { ...e, version: e.version - 1 } : e));
    expect((await refusal(layla.plan.moveUnfinished.mutate({ projectId: DEMO.project, expected: stale }))).code).toBe('CONFLICT');
    expect((await refusal(layla.plan.moveUnfinished.mutate({ projectId: DEMO.project, expected: expected.slice(1) }))).code).toBe('CONFLICT');
    expect((await plan(layla)).tasks.map((t) => t.version)).toEqual(before.tasks.map((t) => t.version));

    const applied = await layla.plan.moveUnfinished.mutate({ projectId: DEMO.project, expected });
    expect(applied.moved).toBe(preview.moved.length);
    const after = await plan(layla);
    expect(after.keyDate!.planned).toBe(preview.keyDate!.after);
    expect(after.planEnd.finish).toBe(preview.planEnd.after);
    // No unfinished work is left planned before today, and nothing more is there to move.
    for (const t of after.tasks.filter((x) => !x.summary && x.percentComplete < 100)) {
      expect([t.name, t.percentComplete === 0 ? t.start >= TODAY : t.finish >= TODAY]).toEqual([t.name, true]);
    }
    expect((await layla.plan.moveUnfinishedPreview.query({ projectId: DEMO.project })).updates).toEqual([]);
    // What is left of the design document now starts today, so it runs longer than planned.
    expect(after.tasks.find((t) => t.id === planId('sdd'))!.duration).toBeGreaterThan(15);

    // The undo puts every task back as it was.
    await layla.plan.restoreMovedWork.mutate({ projectId: DEMO.project, tasks: applied.restore });
    const restored = await plan(layla);
    expect(restored.tasks.map((t) => [t.id, t.start, t.finish, t.duration, t.constraint])).toEqual(
      before.tasks.map((t) => [t.id, t.start, t.finish, t.duration, t.constraint]),
    );
    // An undo against tasks changed since is refused rather than overwriting the newer change.
    expect((await refusal(layla.plan.restoreMovedWork.mutate({ projectId: DEMO.project, tasks: applied.restore }))).code).toBe('CONFLICT');
  });
});

describe('editing the plan', () => {
  it('lengthening a critical task moves everything after it, and the project finish', async () => {
    const api = await as('layla');
    const review = await taskIn(api, 'review');
    await api.plan.updateTask.mutate({ taskId: review.id, version: review.version, duration: 12 });
    const p = await plan(api);
    expect(p.tasks.find((t) => t.id === planId('m2'))!.start).toBe('2027-03-02');
    expect(p.projectFinish).toBe('2027-09-28');
    await api.plan.updateTask.mutate({ taskId: review.id, version: review.version + 1, duration: 10 });
    expect((await plan(api)).projectFinish).toBe('2027-09-26');
  });

  it('keeps the days that others’ work had when a task moves it, without the phases over it, and tells whoever does it', async () => {
    const api = await as('layla');
    const before = await plan(api);
    const review = await taskIn(api, 'review');
    const owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
    onTestFinished(() => owner.end());
    await owner.connect();
    const kept = async () => (await owner.query<{ task_id: string; start: string; finish: string; cause_id: string }>('select task_id, start_was::text as start, finish_was::text as finish, cause_id from task_move where project_id = $1 order by moved_at, task_id', [DEMO.project])).rows;
    const first = (await kept()).length;
    const { version } = await api.plan.updateTask.mutate({ taskId: review.id, version: review.version, duration: 13 });
    const was = new Map(before.tasks.map((t) => [t.id, t]));
    const others = (await plan(api)).tasks.filter((t) => t.id !== review.id && (t.start !== was.get(t.id)!.start || t.finish !== was.get(t.id)!.finish));
    expect(others.some((t) => t.summary)).toBe(true);
    // Of ours with an account who isn't the one who moves it: Hana and Yousef, not Layla, the client, the vendor or someone who doesn't sign in.
    const theirs: string[] = [DEMO.people.hana, DEMO.people.yousef];
    const told = others.filter((t) => !t.summary && t.assignees.some((a) => theirs.includes(a.personId)));
    expect(told.length).toBeGreaterThan(3);
    const rows = (await kept()).slice(first);
    expect(rows.map((r) => [r.task_id, r.start, r.finish, r.cause_id]).sort()).toEqual(told.map((t) => [t.id, was.get(t.id)!.start, was.get(t.id)!.finish, review.id]).sort());
    // Another name moves nothing, and the way back moves as many again.
    const named = await api.plan.updateTask.mutate({ taskId: review.id, version, name: review.name });
    expect(await kept()).toHaveLength(first + told.length);
    await api.plan.updateTask.mutate({ taskId: review.id, version: named.version, duration: review.duration });
    expect(await kept()).toHaveLength(first + 2 * told.length);
    expect((await plan(api)).tasks.map((t) => [t.id, t.start, t.finish])).toEqual(before.tasks.map((t) => [t.id, t.start, t.finish]));
  });

  it('refuses a change made against an old version, and a change from someone who cannot edit', async () => {
    const api = await as('layla');
    const ux = await taskIn(api, 'ux');
    await api.plan.updateTask.mutate({ taskId: ux.id, version: ux.version, name: 'UX design and prototype' });
    expect(await refusal(api.plan.updateTask.mutate({ taskId: ux.id, version: ux.version, name: 'Stale' }))).toEqual({ code: 'CONFLICT', message: 'changedElsewhere' });
    const yousef = await as('yousef');
    expect((await refusal(yousef.plan.updateTask.mutate({ taskId: ux.id, version: ux.version + 1, name: 'Mine' }))).code).toBe('FORBIDDEN');
  });

  it('moving a task sets "start no earlier than", as dragging does in MS Project', async () => {
    const api = await as('layla');
    const envs = await taskIn(api, 'envs');
    await api.plan.updateTask.mutate({ taskId: envs.id, version: envs.version, start: '2027-02-19' });
    const moved = await taskIn(api, 'envs');
    // 19 February 2027 is a Friday, outside the Sunday-to-Thursday week: it starts the next working day.
    expect(moved).toMatchObject({ constraint: { type: 'SNET', date: '2027-02-21' }, start: '2027-02-21' });
    await api.plan.updateTask.mutate({ taskId: envs.id, version: moved.version, constraint: { type: 'ASAP', date: null } });
    expect((await taskIn(api, 'envs')).start).toBe('2027-02-08');
  });

  it('a manual task keeps its dates when its links would move it, and says so', async () => {
    const api = await as('layla');
    const ux = await taskIn(api, 'ux');
    await api.plan.updateTask.mutate({ taskId: ux.id, version: ux.version, mode: 'manual', start: '2027-01-18' });
    const p = await plan(api);
    const manual = p.tasks.find((t) => t.id === ux.id)!;
    expect(manual).toMatchObject({ mode: 'manual', start: '2027-01-18' });
    expect(p.issues).toContainEqual(expect.objectContaining({ code: 'link_conflict', taskId: ux.id }));
    await api.plan.updateTask.mutate({ taskId: ux.id, version: manual.version, mode: 'auto' });
    expect((await plan(api)).issues).toEqual([]);
  });

  it('a summary task rolls up: its dates and length cannot be set', async () => {
    const api = await as('layla');
    const design = await taskIn(api, 'design');
    expect(await refusal(api.plan.updateTask.mutate({ taskId: design.id, version: design.version, duration: 5 }))).toEqual({ code: 'BAD_REQUEST', message: 'summaryRollsUp' });
    await api.plan.updateTask.mutate({ taskId: design.id, version: design.version, name: 'Design phase' });
  });

  it('a task that gets tasks under it has no alarm about the day it was put on, and a rule that no longer counts comes off and goes back', async () => {
    const api = await as('layla');
    const today = (await plan(api)).today;
    const { id } = await api.plan.addTask.mutate({ projectId: DEMO.project, name: 'Alpha', duration: 5, start: today });
    await api.plan.addTask.mutate({ projectId: DEMO.project, name: 'Beta', parentId: id, duration: 2 });
    const issues = async () => (await plan(api)).issues.filter((i) => i.code === 'summary_constraint');
    const phase = (await plan(api)).tasks.find((t) => t.id === id)!;
    expect(phase).toMatchObject({ summary: true, constraint: { type: 'SNET', date: today } });
    expect(phase.start < today).toBe(true);
    expect(await issues()).toEqual([]);
    const rule = { type: 'FNLT' as const, date: '2027-05-02' };
    const { version } = await api.plan.updateTask.mutate({ taskId: id, version: phase.version, constraint: rule });
    expect(await issues()).toEqual([{ code: 'summary_constraint', taskId: id }]);
    const off = await api.plan.updateTask.mutate({ taskId: id, version, constraint: { type: 'ASAP', date: null } });
    expect(await issues()).toEqual([]);
    await api.plan.updateTask.mutate({ taskId: id, version: off.version, constraint: rule });
    const back = (await plan(api)).tasks.find((t) => t.id === id)!;
    expect(back.constraint).toEqual(rule);
    await api.plan.deleteTasks.mutate({ projectId: DEMO.project, tasks: [{ taskId: id, version: back.version }] });
  });

  it('adds a task after another, indents it, outdents it, moves it and deletes it', async () => {
    const api = await as('layla');
    const { id } = await api.plan.addTask.mutate({ projectId: DEMO.project, name: 'Accessibility review', afterTaskId: planId('ux'), duration: 3 });
    let p = await plan(api);
    let added = p.tasks.find((t) => t.id === id)!;
    const ux = p.tasks.find((t) => t.id === planId('ux'))!;
    expect(added).toMatchObject({ row: ux.row + 1, wbs: '2.4', parentId: planId('design'), duration: 3 });

    await api.plan.indent.mutate({ taskId: id, version: added.version });
    p = await plan(api);
    added = p.tasks.find((t) => t.id === id)!;
    expect(added).toMatchObject({ parentId: planId('ux'), wbs: '2.3.1' });
    expect(p.tasks.find((t) => t.id === planId('ux'))!.summary).toBe(true);

    await api.plan.outdent.mutate({ taskId: id, version: added.version });
    p = await plan(api);
    added = p.tasks.find((t) => t.id === id)!;
    expect(added).toMatchObject({ parentId: planId('design'), wbs: '2.4' });
    expect(p.tasks.find((t) => t.id === planId('ux'))!.summary).toBe(false);

    await api.plan.move.mutate({ taskId: id, version: added.version, direction: 'up' });
    p = await plan(api);
    added = p.tasks.find((t) => t.id === id)!;
    expect(added.wbs).toBe('2.3');
    expect(p.tasks.find((t) => t.id === planId('ux'))!.wbs).toBe('2.4');

    const { trashId } = await api.plan.deleteTasks.mutate({ projectId: DEMO.project, tasks: [{ taskId: id, version: added.version }] });
    p = await plan(api);
    expect(p.tasks).toHaveLength(34);
    expect(p.tasks.find((t) => t.id === planId('ux'))!.wbs).toBe('2.3');

    // A link to it says what it was, and its way back to the one who deleted it; to a guest and the sponsor there never was one.
    const told = { projectId: DEMO.project, name: added.name, deletedBy: 'Layla Haddad' };
    expect(await api.plan.deletedTask.query({ taskId: id })).toEqual({ ...told, deletedAt: expect.stringMatching(/^\d{4}-\d\d-\d\dT/), trashId });
    expect(await (await as('yousef')).plan.deletedTask.query({ taskId: id })).toMatchObject({ ...told, trashId: null });
    for (const who of ['salma', 'rami', 'omar'] as const) expect(await (await as(who)).plan.deletedTask.query({ taskId: id })).toBeNull();
    expect(await api.plan.deletedTask.query({ taskId: planId('ux') })).toBeNull();
  });

  it('the quick add places a task from today with its due date and person, in one change, for managers only', async () => {
    const api = await as('layla');
    const before = (await plan(api)).tasks.length;
    const { id } = await api.plan.addTask.mutate({
      projectId: DEMO.project,
      name: 'Site photos',
      parentId: planId('design'),
      start: TODAY,
      deadline: '2027-03-24',
      assignees: [{ personId: DEMO.people.yousef, allocation: 100 }],
    });
    const added = (await plan(api)).tasks.find((t) => t.id === id)!;
    expect(added).toMatchObject({
      parentId: planId('design'),
      start: TODAY,
      deadline: '2027-03-24',
      constraint: { type: 'SNET', date: TODAY },
      assignees: [{ personId: DEMO.people.yousef, allocation: 100 }],
    });
    // Someone who is not on the project cannot be put on the task, and then nothing is added.
    const stranger = { personId: '01a2309e-0000-7000-8000-000000000000', allocation: 100 };
    expect((await refusal(api.plan.addTask.mutate({ projectId: DEMO.project, name: 'Nobody’s task', assignees: [stranger] }))).code).toBeDefined();
    expect((await plan(api)).tasks).toHaveLength(before + 1);
    // Only those who change the plan may add to it.
    expect((await refusal((await as('yousef')).plan.addTask.mutate({ projectId: DEMO.project, name: 'Mine', start: TODAY }))).code).toBe('FORBIDDEN');
    await api.plan.deleteTasks.mutate({ projectId: DEMO.project, tasks: [{ taskId: id, version: added.version }] });
    expect((await plan(api)).tasks).toHaveLength(before);
  });

  it('outdenting a task takes the tasks below it at its level along, as MS Project does', async () => {
    const api = await as('layla');
    // A small phase of its own at the end of the plan, so the demo plan is left as it was.
    const phase = await api.plan.addTask.mutate({ projectId: DEMO.project, name: 'Lessons learned' });
    const ids: string[] = [];
    for (const name of ['Gather feedback', 'Hold the review', 'Publish the lessons']) {
      ids.push((await api.plan.addTask.mutate({ projectId: DEMO.project, name, parentId: phase.id })).id);
    }
    const [gather, hold, publish] = ids as [string, string, string];
    const holdTask = (await plan(api)).tasks.find((t) => t.id === hold)!;
    const out = await api.plan.outdent.mutate({ taskId: hold, version: holdTask.version });
    let p = await plan(api);
    const find = (id: string) => p.tasks.find((t) => t.id === id)!;
    expect(find(gather).parentId).toBe(phase.id);
    expect(find(hold)).toMatchObject({ parentId: null, summary: true });
    expect(find(publish).parentId).toBe(hold);
    // The rows keep their order on screen.
    expect([find(phase.id).row, find(gather).row, find(hold).row, find(publish).row]).toEqual([35, 36, 37, 38]);

    // Undoing it gives the rows that went along back to the phase, after it, in the order they had.
    expect(out.below).toEqual([publish]);
    const undone = await api.plan.indent.mutate({ taskId: hold, version: out.version, below: out.below });
    p = await plan(api);
    expect([gather, hold, publish].map((id) => [find(id).parentId, find(id).row])).toEqual([[phase.id, 36], [phase.id, 37], [phase.id, 38]]);
    await api.plan.outdent.mutate({ taskId: hold, version: undone.version });
    p = await plan(api);

    // Linking a task to its own summary task makes no sense: indenting removes such a link.
    await api.plan.addLink.mutate({ predecessorId: gather, successorId: publish });
    const publishTask = find(publish);
    await api.plan.outdent.mutate({ taskId: publish, version: publishTask.version });
    p = await plan(api);
    expect(find(hold).summary).toBe(false);
    const again = find(hold);
    const result = await api.plan.indent.mutate({ taskId: hold, version: again.version });
    expect(result.removed).toEqual([]);
    p = await plan(api);
    expect(find(hold).parentId).toBe(phase.id);

    for (const id of [publish, hold, phase.id]) {
      const t = (await plan(api)).tasks.find((x) => x.id === id);
      if (t) await api.plan.deleteTasks.mutate({ projectId: DEMO.project, tasks: [{ taskId: id, version: t.version }] });
    }
    expect((await plan(api)).tasks).toHaveLength(34);
  });

  it('the plan reports links that a summary task makes meaningless, and indenting removes a link to its own summary', async () => {
    const api = await as('layla');
    const phase = await api.plan.addTask.mutate({ projectId: DEMO.project, name: 'Close-out checks' });
    const first = await api.plan.addTask.mutate({ projectId: DEMO.project, name: 'Check the archive', afterTaskId: phase.id });
    await api.plan.addLink.mutate({ predecessorId: phase.id, successorId: first.id, lag: 2 });
    const firstTask = (await plan(api)).tasks.find((t) => t.id === first.id)!;
    const result = await api.plan.indent.mutate({ taskId: first.id, version: firstTask.version });
    const taken = { predecessorId: phase.id, successorId: first.id, type: 'FS', lag: 2, lagUnit: 'd' } as const;
    expect(result.removed).toEqual([taken]);
    let p = await plan(api);
    expect(p.links.some((l) => l.successorId === first.id)).toBe(false);
    expect(p.issues).toEqual([]);
    // Undoing it puts the row and the link back, and it can be done again.
    const back = await api.plan.outdent.mutate({ taskId: first.id, version: result.version, links: result.removed });
    p = await plan(api);
    expect(p.tasks.find((t) => t.id === first.id)!.parentId).toBeNull();
    expect(p.links.find((l) => l.successorId === first.id)).toMatchObject(taken);
    expect((await api.plan.indent.mutate({ taskId: first.id, version: back.version })).removed).toEqual([taken]);
    p = await plan(api);
    await api.plan.deleteTasks.mutate({ projectId: DEMO.project, tasks: [{ taskId: phase.id, version: p.tasks.find((t) => t.id === phase.id)!.version }] });
    expect((await plan(api)).tasks).toHaveLength(34);
  });
});

describe('links', () => {
  it('adds, changes and removes a link, and refuses loops and summary tasks', async () => {
    const api = await as('layla');
    const { id } = await api.plan.addLink.mutate({ predecessorId: planId('handbook'), successorId: planId('handover'), type: 'FS', lag: 2, lagUnit: 'd' });
    let link = (await plan(api)).links.find((l) => l.id === id)!;
    expect(link).toMatchObject({ type: 'FS', lag: 2 });
    await api.plan.updateLink.mutate({ linkId: id, version: link.version, type: 'SS', lag: 50, lagUnit: '%' });
    link = (await plan(api)).links.find((l) => l.id === id)!;
    expect(link).toMatchObject({ type: 'SS', lag: 50, lagUnit: '%' });
    // A link is removed only while it is as the person saw it, so a change made since is not lost.
    expect(await refusal(api.plan.removeLink.mutate({ linkId: id, version: link.version - 1 }))).toEqual({ code: 'CONFLICT', message: 'changedElsewhere' });
    await api.plan.removeLink.mutate({ linkId: id, version: link.version });
    expect((await plan(api)).links.find((l) => l.id === id)).toBeUndefined();

    expect(await refusal(api.plan.addLink.mutate({ predecessorId: planId('handover'), successorId: planId('kickoff') }))).toEqual({ code: 'BAD_REQUEST', message: 'wouldLoop' });
    expect(await refusal(api.plan.addLink.mutate({ predecessorId: planId('design'), successorId: planId('booking') }))).toEqual({ code: 'BAD_REQUEST', message: 'summaryLink' });
    expect((await refusal((await as('yousef')).plan.addLink.mutate({ predecessorId: planId('handbook'), successorId: planId('handover') }))).code).toBe('FORBIDDEN');
  });

  it('replaces the links into a task by task id, and says what is wrong with a bad entry', async () => {
    const api = await as('layla');
    const p = await plan(api);
    const row = (key: string) => p.tasks.find((t) => t.id === planId(key))!.row;
    const handover = planId('handover');
    const into = async (taskId: string) =>
      (await plan(api)).links.filter((l) => l.successorId === taskId).map(({ predecessorId, type, lag, lagUnit }) => ({ predecessorId, type, lag, lagUnit }));
    const fs = (key: string) => ({ predecessorId: planId(key), type: 'FS' as const, lag: 0, lagUnit: 'd' as const });

    const before = await into(handover);
    const links = [fs('hypercare'), { predecessorId: planId('handbook'), type: 'FF' as const, lag: 2, lagUnit: 'd' as const }];
    expect(await api.plan.setPredecessors.mutate({ taskId: handover, links, expected: before })).toEqual({ ok: true });
    expect((await taskIn(api, 'handover')).predecessors).toBe(`${row('hypercare')}, ${row('handbook')}FF+2d`);
    expect(await api.plan.setPredecessors.mutate({ taskId: handover, links: [fs('hypercare')], expected: links })).toEqual({ ok: true });
    expect(await into(handover)).toHaveLength(1);

    expect(await api.plan.setPredecessors.mutate({ taskId: handover, links: [fs('handover')], expected: [fs('hypercare')] })).toEqual({
      ok: false,
      error: 'self',
      predecessorId: handover,
    });
    expect(await api.plan.setPredecessors.mutate({ taskId: planId('kickoff'), links: [fs('handover')], expected: await into(planId('kickoff')) })).toEqual({
      ok: false,
      error: 'loop',
      predecessorId: handover,
    });
    expect(await api.plan.setPredecessors.mutate({ taskId: handover, links: [fs('design')], expected: [fs('hypercare')] })).toEqual({
      ok: false,
      error: 'summary',
      predecessorId: planId('design'),
    });
    expect((await refusal(api.plan.setPredecessors.mutate({ taskId: handover, links: [fs('handbook'), fs('handbook')], expected: [fs('hypercare')] }))).code).toBe(
      'BAD_REQUEST',
    );

    // Put the demo plan back as it was.
    expect(await api.plan.setPredecessors.mutate({ taskId: handover, links: before, expected: [fs('hypercare')] })).toEqual({ ok: true });
  });

  it('refuses to replace links someone else changed since the person saw them, or that point to a task no longer there', async () => {
    const layla = await as('layla');
    const hana = await as('hana');
    const handover = planId('handover');
    const into = async () =>
      (await plan(layla)).links.filter((l) => l.successorId === handover).map(({ predecessorId, type, lag, lagUnit }) => ({ predecessorId, type, lag, lagUnit }));
    const seen = await into();
    // The co-manager changes the same task's links first.
    const hanaLinks = [...seen, { predecessorId: planId('handbook'), type: 'FS' as const, lag: 0, lagUnit: 'd' as const }];
    expect(await hana.plan.setPredecessors.mutate({ taskId: handover, links: hanaLinks, expected: seen })).toEqual({ ok: true });
    // Layla's edit, made against what they saw before, is refused and the co-manager's stands.
    expect(await refusal(layla.plan.setPredecessors.mutate({ taskId: handover, links: [], expected: seen }))).toEqual({ code: 'CONFLICT', message: 'changedElsewhere' });
    expect(await into()).toHaveLength(hanaLinks.length);

    // A task deleted meanwhile cannot be linked, whatever row it had.
    const { id: gone, version } = await layla.plan.addTask.mutate({ projectId: DEMO.project, name: 'Short-lived task' });
    await layla.plan.deleteTasks.mutate({ projectId: DEMO.project, tasks: [{ taskId: gone, version }] });
    expect(
      await refusal(layla.plan.setPredecessors.mutate({ taskId: handover, links: [{ predecessorId: gone, type: 'FS', lag: 0, lagUnit: 'd' }], expected: hanaLinks })),
    ).toEqual({ code: 'CONFLICT', message: 'changedElsewhere' });

    expect(await layla.plan.setPredecessors.mutate({ taskId: handover, links: seen, expected: hanaLinks })).toEqual({ ok: true });
  });
});

describe('assigning and workload', () => {
  it('assigns people with an allocation and shows who is already busy', async () => {
    const api = await as('layla');
    const busy = await api.plan.busy.query({ taskId: planId('results') });
    const tariq = busy.find((b) => b.personId === DEMO.people.tariq)!;
    // Tariq builds appointment booking over the same weeks.
    expect(tariq.peakPercent).toBe(100);
    const seen = (await taskIn(api, 'results')).assignees;
    const shared = [{ personId: DEMO.people.sami, allocation: 50 }, { personId: DEMO.people.tariq, allocation: 50 }];
    await api.plan.assign.mutate({ taskId: planId('results'), assignees: shared, expected: seen });
    expect((await taskIn(api, 'results')).assignees).toEqual(expect.arrayContaining(shared));
    await api.plan.assign.mutate({ taskId: planId('results'), assignees: [{ personId: DEMO.people.tariq, allocation: 100 }], expected: [...shared].reverse() });
    expect((await taskIn(api, 'results')).assignees).toEqual([{ personId: DEMO.people.tariq, allocation: 100 }]);
    expect((await refusal(api.plan.assign.mutate({ taskId: planId('build'), assignees: [], expected: [] }))).message).toBe('summaryRollsUp');
  });

  it('refuses an assignment made against people someone else has changed since', async () => {
    const layla = await as('layla');
    const hana = await as('hana');
    const seen = (await taskIn(layla, 'results')).assignees;
    const hanas = [...seen, { personId: DEMO.people.sami, allocation: 25 }];
    await hana.plan.assign.mutate({ taskId: planId('results'), assignees: hanas, expected: seen });
    expect(await refusal(layla.plan.assign.mutate({ taskId: planId('results'), assignees: [], expected: seen }))).toEqual({ code: 'CONFLICT', message: 'changedElsewhere' });
    expect((await taskIn(layla, 'results')).assignees).toEqual(expect.arrayContaining(hanas));
    await layla.plan.assign.mutate({ taskId: planId('results'), assignees: seen, expected: hanas });
  });

  it('counts workload in working days and flags the overload', async () => {
    const view = await (await as('layla')).tasks.workload.query({ projectId: DEMO.project, from: '2027-03-14', weeks: 4 });
    expect(view.scope).toBe('everyone');
    expect(view.weeks.map((w) => w.start)).toEqual(['2027-03-14', '2027-03-21', '2027-03-28', '2027-04-04']);
    expect(view.weeks[0]!.workdays).toBe(5);
    const tariq = view.people.find((p) => p.personId === DEMO.people.tariq)!;
    // Booking all week, and results from Monday: nine days of work in five, two tasks at once on four of them.
    expect(tariq.cells[0]).toMatchObject({ assignedDays: 9, capacityDays: 5, percent: 180, peakPercent: 200 });
  });

  it('says how much of a load cannot start by then: Sami’s two tasks wait for the late designs', async () => {
    const layla = await as('layla');
    const view = await layla.tasks.workload.query({ projectId: DEMO.project, weeks: 8 });
    const { tasks } = await plan(layla);
    const sami = view.people.find((p) => p.personId === DEMO.people.sami)!;
    expect(sami.cells[0]).toMatchObject({ assignedDays: 10, capacityDays: 5, waitingDays: 10 });
    const his = tasks.filter((t) => sami.cells[0]!.taskIds.includes(t.id));
    expect(his.map((t) => t.waiting)).toEqual([true, true]);
    // The days before each can start, and none after: from there the plan's own days hold.
    for (const t of his) expect(t.canStartOn! > t.start).toBe(true);
    const from = view.weeks.findIndex((w) => his.every((t) => w.start >= t.canStartOn!));
    expect(from).toBeGreaterThan(0);
    expect(sami.cells.slice(from).map((c) => c.waitingDays)).toEqual(sami.cells.slice(from).map(() => 0));
    // Dana's prototype has begun, so none of the days on it wait.
    expect(view.people.find((p) => p.name === 'Dana Yassin')!.cells[0]).toMatchObject({ assignedDays: 2, waitingDays: 0 });
    expect(tasks.filter((t) => !t.waiting && t.canStartOn !== null)).toEqual([]);
  });

  it('a team member sees only their own load; the sponsor sees none', async () => {
    const mine = await (await as('yousef')).tasks.workload.query({ projectId: DEMO.project });
    expect(mine.scope).toBe('mine');
    expect(mine.people.map((p) => p.personId)).toEqual([DEMO.people.yousef]);
    expect((await refusal((await as('omar')).tasks.workload.query({ projectId: DEMO.project }))).code).toBe('FORBIDDEN');
  });

  it('counts late work on the days it still needs, for the part not done', async () => {
    // Dana's prototype is half done and its fifteen planned days ended on 10 February. Its other half takes
    // eight working days from today, Wednesday 10 March: two this week, five the next and one after it.
    const layla = await as('layla');
    const view = await layla.tasks.workload.query({ projectId: DEMO.project, weeks: 4 });
    const dana = view.people.find((p) => p.name === 'Dana Yassin')!;
    expect(dana.cells.map((c) => c.assignedDays)).toEqual([2, 5, 1, 0]);
    const task = (await plan(layla)).tasks.find((t) => t.id === planId('ux'))!;
    expect([task.finish, task.left]).toEqual(['2027-02-10', { start: '2027-03-10', finish: '2027-03-21' }]);
    expect(dana.cells[0]!.taskIds).toEqual([task.id]);
    // The days are the ones the move sheet and the forecast give, so no page disagrees about them.
    expect(task.expected).toBe(task.left!.finish);
    // Work whose planned days are still ahead stays on them: the Schedule has not moved it.
    const booking = (await plan(layla)).tasks.find((t) => t.name === 'Build appointment booking')!;
    expect(booking.left).toEqual({ start: booking.start, finish: booking.finish });
  });

  it('the plan says whose workload each person sees, so the app offers it only where the workload answers', async () => {
    const readers = [
      ['layla', 'everyone'],
      ['hana', 'everyone'],
      ['yousef', 'mine'],
      ['omar', null],
    ] as const;
    for (const [user, scope] of readers) expect([user, (await plan(await as(user))).workload]).toEqual([user, scope]);

    // A team member no person record is linked to yet, as after accepting an invitation sent to an
    // address that no person on the project had: nothing can be assigned to them, so no workload.
    const owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
    await owner.connect();
    try {
      await owner.query('update person set user_id = null where id = $1', [DEMO.people.yousef]);
      const yousef = await as('yousef');
      expect((await plan(yousef)).workload).toBeNull();
      expect((await refusal(yousef.tasks.workload.query({ projectId: DEMO.project }))).code).toBe('FORBIDDEN');
    } finally {
      await owner.query('update person set user_id = $1 where id = $2', [DEMO.users.yousef.id, DEMO.people.yousef]);
      await owner.end();
    }
  });
});

describe('progress, comments and history', () => {
  it('a person on a task updates its progress; others are refused', async () => {
    const yousef = await as('yousef');
    const sdd = await taskIn(yousef, 'sdd');
    await yousef.tasks.updateProgress.mutate({ taskId: sdd.id, version: sdd.version, status: 'done' });
    expect(await taskIn(yousef, 'sdd')).toMatchObject({ status: 'done', percentComplete: 100 });
    const booking = await taskIn(yousef, 'booking');
    expect((await refusal(yousef.tasks.updateProgress.mutate({ taskId: booking.id, version: booking.version, percent: 10 }))).code).toBe('FORBIDDEN');
    expect(await refusal(yousef.tasks.updateProgress.mutate({ taskId: sdd.id, version: sdd.version, percent: 10 }))).toEqual({ code: 'CONFLICT', message: 'changedElsewhere' });
    // The review now waits only on the UX work.
    expect((await taskIn(yousef, 'review')).waitingOn).toEqual([planId('ux')]);
    // Marked done by mistake and set back, it has the 60% it had, and a page knows as much before it asks.
    const done = await taskIn(yousef, 'sdd');
    expect(done.shareBefore).toBe(60);
    const back = await yousef.tasks.updateProgress.mutate({ taskId: sdd.id, version: done.version, status: 'in_progress' });
    expect(await taskIn(yousef, 'sdd')).toMatchObject({ status: 'in_progress', percentComplete: 60 });
    await yousef.tasks.updateProgress.mutate({ taskId: sdd.id, version: back.version, status: 'done' });
  });

  it('anyone who sees the plan comments; only the author deletes', async () => {
    const omar = await as('omar');
    const { id } = await omar.tasks.addComment.mutate({ taskId: planId('m2'), body: 'Please share the design a week early.' });
    const yousef = await as('yousef');
    expect((await commentsOf(yousef, planId('m2'))).map((c) => [c.body, c.mine, c.authorName])).toEqual([
      ['Please share the design a week early.', false, 'Omar Saleh'],
    ]);
    expect((await refusal(yousef.tasks.deleteComment.mutate({ commentId: id }))).code).toBe('NOT_FOUND');
    await omar.tasks.editComment.mutate({ commentId: id, body: 'Please share the design five days early.' });
    expect((await taskIn(yousef, 'm2')).commentCount).toBe(1);
    await omar.tasks.deleteComment.mutate({ commentId: id });
    expect(await commentsOf(yousef, planId('m2'))).toEqual([]);
    // Undo is theirs alone, and brings back the same comment.
    expect((await refusal(yousef.tasks.putBackComment.mutate({ commentId: id }))).code).toBe('NOT_FOUND');
    await omar.tasks.putBackComment.mutate({ commentId: id });
    expect((await commentsOf(yousef, planId('m2'))).map((c) => [c.id, c.body, c.authorName])).toEqual([[id, 'Please share the design five days early.', 'Omar Saleh']]);
    await omar.tasks.deleteComment.mutate({ commentId: id });
    expect(await commentsOf(yousef, planId('m2'))).toEqual([]);
    expect((await refusal((await as('salma')).tasks.addComment.mutate({ taskId: planId('m2'), body: 'Hello' }))).code).not.toBeUndefined();
  });

  it('shows who changed what on a task, by kind of change', async () => {
    const history = await changesOf(await as('yousef'), planId('sdd'));
    expect(history[0]).toMatchObject({ actorName: 'Yousef Karim', changes: ['progress'] });
    const ux = await changesOf(await as('yousef'), planId('ux'));
    expect(ux.some((h) => h.changes.includes('name') && h.actorName === 'Layla Haddad')).toBe(true);
  });

  it('saving a baseline clears the variance', async () => {
    const api = await as('layla');
    await api.plan.saveBaseline.mutate({ projectId: DEMO.project });
    const p = await plan(api);
    expect(p.tasks.find((t) => t.id === planId('his'))!.variance).toEqual({ startDays: 0, finishDays: 0 });
    expect(p.baseline?.savedBy).toBe('Layla Haddad');
  });

  it('changing the working week reschedules the plan', async () => {
    const api = await as('layla');
    const before = await plan(api);
    await api.plan.setCalendar.mutate({ projectId: DEMO.project, version: before.calendar.version, workingWeekdays: [0, 1, 2, 3, 4], holidays: ['2027-02-22'] });
    const after = await plan(api);
    expect(after.calendar.holidays).toEqual(['2027-02-22']);
    expect(after.projectFinish > before.projectFinish).toBe(true);
    await api.plan.setCalendar.mutate({ projectId: DEMO.project, version: after.calendar.version, workingWeekdays: [0, 1, 2, 3, 4], holidays: [] });
  });
});

describe('live updates', () => {
  /** As the browser of somebody with the project's Schedule open. */
  const address = (query: string = `org=${DEMO.org}&at=${DEMO.project}`) => `http://localhost:8787/api/live?${query}`;
  const listen = async (user: keyof typeof DEMO.users, query?: string, app = created.app) => {
    await as(user);
    return app.fetch(new Request(address(query), { headers: { cookie: cookies.get(DEMO.users[user].email)! } }));
  };
  /** A browser of somebody on the team, told of by name. */
  const TEAM: Hears = { ...NOTHING, projects: new Map([[DEMO.project, 'ours']]), member: true };
  const browser = (name: string, seen: string[] = []): Listener => ({
    orgId: DEMO.org, viewer: { userId: name.toLowerCase(), name }, at: DEMO.project, hears: TEAM, read: () => Promise.resolve(TEAM), tell: (event) => void seen.push(event),
  });

  async function readUntil(reader: ReadableStreamDefaultReader<Uint8Array>, pattern: RegExp): Promise<string> {
    const decoder = new TextDecoder();
    let text = '';
    const deadline = Date.now() + 5000;
    while (!pattern.test(text)) {
      if (Date.now() > deadline) throw new Error(`timed out waiting for ${pattern}; got ${text}`);
      const { value, done } = await reader.read();
      if (done) break;
      text += decoder.decode(value, { stream: true });
    }
    return text;
  }

  it('tells everyone with the plan open when it changes, and who else is looking', async () => {
    const res = await listen('yousef');
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toMatch(/text\/event-stream/);
    const reader = res.body!.getReader();
    const first = await readUntil(reader, /event: presence[\s\S]*Yousef Karim/);
    expect(first.indexOf('event: ready')).toBe(0);
    const api = await as('layla');
    const ux = await taskIn(api, 'ux');
    await api.plan.updateTask.mutate({ taskId: ux.id, version: ux.version, notes: 'Prototype reviewed with the client' });
    const next = await readUntil(reader, /event: changed/);
    // Only that something changed: the change itself is fetched with the person's own access.
    expect(next).toContain(`data: {"project":"${DEMO.project}"}`);
    expect(next).not.toMatch(/Prototype/);
    await reader.cancel();
  });

  it('holds so many streams for one person and no more, which keeps nobody else out, and gives a place back as one ends or is refused', async () => {
    const all = (user: keyof typeof DEMO.users, count: number, query?: string) => Promise.all(Array.from({ length: count }, () => listen(user, query)));
    await as('yousef');
    const refused = await all('yousef', STREAMS_EACH, 'org=01a2309e-0000-7000-8000-000000000000');
    expect(new Set(refused.map((r) => r.status))).toEqual(new Set([403]));
    const open = await all('yousef', STREAMS_EACH);
    expect(new Set(open.map((r) => r.status))).toEqual(new Set([200]));
    const over = await listen('yousef');
    expect([over.status, await over.json()]).toEqual([429, { error: 'tooManyAtOnce' }]);
    const other = await listen('layla');
    expect(other.status).toBe(200);
    await open[0]!.body!.cancel();
    const again = await listen('yousef');
    expect(again.status).toBe(200);
    for (const one of [other, again, ...open.slice(1)]) await one.body!.cancel();
  });

  it('keeps telling the people still looking after someone else leaves, however late the leaving is noticed', async () => {
    const seen: string[] = [];
    const leaving = await created.events.open(browser('A'));
    leaving();
    const staying = await created.events.open(browser('B', seen));
    // The first stream is told to stop a second time, as a stream is when its keep-alive loop ends.
    leaving();
    const api = await as('layla');
    const ux = await taskIn(api, 'ux');
    await api.plan.updateTask.mutate({ taskId: ux.id, version: ux.version, notes: 'Checked after someone left' });
    await expect.poll(() => seen.includes('changed'), { timeout: 5000 }).toBe(true);
    expect(created.events.viewers(DEMO.project).map((v) => v.name)).toEqual(['B']);
    staying();
  });

  it('listens again after the database drops its connection, and tells open pages to ask for what they missed', async () => {
    const seen: string[] = [];
    const stop = await created.events.open(browser('C', seen));
    try {
      // End the server's listening connection, as a database restart or failover does.
      const ended = await pools.app.query<{ ok: boolean }>(
        "select pg_terminate_backend(pid) as ok from pg_stat_activity where datname = current_database() and pid <> pg_backend_pid() and query = 'listen almodeer_presence'",
      );
      expect(ended.rows).toEqual([{ ok: true }]);
      // Nothing changed on the plan, but whatever did while the connection was down was never announced.
      await expect.poll(() => seen.filter((e) => e === 'ready').length, { timeout: 10_000 }).toBe(2);
      seen.length = 0;
      const api = await as('layla');
      const ux = await taskIn(api, 'ux');
      await api.plan.updateTask.mutate({ taskId: ux.id, version: ux.version, notes: 'Checked after the database came back' });
      await expect.poll(() => seen.includes('changed'), { timeout: 5000 }).toBe(true);
    } finally {
      stop();
    }
  });

  it('asks a proxy in front to pass a stream on as it comes, and lets every browser go when the server stops', async () => {
    const other = createApp(loadEnv({ ...baseEnv, ALMODEER_TODAY: TODAY }), pools);
    const res = await listen('yousef', undefined, other.app);
    expect([res.headers.get('content-type'), res.headers.get('cache-control'), res.headers.get('x-accel-buffering')]).toEqual(['text/event-stream', 'no-store, no-transform', 'no']);
    const reader = res.body!.getReader();
    await readUntil(reader, /event: presence/);
    other.events.endStreams();
    while (!(await reader.read()).done);
    await other.events.stop();
  });

  it('keeps a browser’s stream open through a database outage, so it hears about what it missed once the database is back', async () => {
    // A second server whose streams beat every 50 ms, so access checks fall inside the outage.
    const fast = createApp(loadEnv({ ...baseEnv, ALMODEER_TODAY: TODAY }), pools, { liveBeatMs: 50 });
    const res = await listen('yousef', undefined, fast.app);
    expect(res.status).toBe(200);
    const reader = res.body!.getReader();
    let refused = 0;
    const outage = vi.spyOn(pools.app, 'connect');
    try {
      await readUntil(reader, /event: presence/);
      // The database restarts: the listening connections end, and new connections are refused for a while.
      await pools.app.query("select pg_terminate_backend(pid) from pg_stat_activity where datname = current_database() and pid <> pg_backend_pid() and query = 'listen almodeer_presence'");
      outage.mockImplementation(((callback?: (error: Error) => void) => {
        refused++;
        const error = Object.assign(new Error('the database system is starting up'), { code: '57P03' });
        if (!callback) return Promise.reject(error);
        setImmediate(() => callback(error));
        return undefined;
      }) as never);
      const during = await readUntil(reader, /(: still here\n\n[\s\S]*){6}/);
      // Access checks failed meanwhile, and the stream carried on rather than send the browser back.
      expect(refused).toBeGreaterThanOrEqual(2);
      expect(during.match(/: still here/g)?.length ?? 0).toBeGreaterThanOrEqual(6);
      outage.mockRestore();
      // Once the database is back, the server listens again and tells the stream to fetch what it missed.
      expect(await readUntil(reader, /event: ready/)).toContain('data: {"quiet":0}');
    } finally {
      outage.mockRestore();
      await reader.cancel();
      await fast.events.stop();
    }
  });

  /**
   * A relay to the database that can stop passing anything on without closing a connection, as when
   * a failover takes the database host away: neither end hears of it until it next needs an answer.
   */
  async function relay(target: URL) {
    const pairs: [net.Socket, net.Socket][] = [];
    const server = net.createServer((near) => {
      const far = net.connect(Number(target.port || 5432), target.hostname);
      pairs.push([near, far]);
      near.on('error', () => undefined).pipe(far);
      far.on('error', () => undefined).pipe(near);
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const url = new URL(target.href);
    url.hostname = '127.0.0.1';
    url.port = String((server.address() as net.AddressInfo).port);
    return {
      url: url.href,
      /** Every connection open now goes silent both ways; new connections still get through. */
      silence() {
        for (const [near, far] of pairs) {
          near.unpipe(far).pause();
          far.unpipe(near).pause();
        }
      },
      async close() {
        for (const pair of pairs) for (const socket of pair) socket.destroy();
        await new Promise((resolve) => server.close(resolve));
      },
    };
  }

  it('notices a listening connection that went silent without closing, listens on another, and tells open pages to ask again', async () => {
    const database = await relay(new URL(baseEnv.DATABASE_URL));
    const pool = createPool(database.url);
    const hub = new LiveUpdates(pool, { firstMs: 50, maxMs: 200 }, { everyMs: 200, timeoutMs: 300 });
    const seen: string[] = [];
    try {
      await hub.open(browser('D', seen));
      seen.length = 0;
      // While the connection answers, being asked again and again does not make the server drop it.
      await new Promise((resolve) => setTimeout(resolve, 700));
      expect(seen).not.toContain('ready');
      database.silence();
      // Nothing on the plan changed, but whatever did while the connection was silent never reached the server.
      await expect.poll(() => seen.includes('ready'), { timeout: 10_000 }).toBe(true);
      seen.length = 0;
      const api = await as('layla');
      const ux = await taskIn(api, 'ux');
      await api.plan.updateTask.mutate({ taskId: ux.id, version: ux.version, notes: 'Checked after a silent failover' });
      await expect.poll(() => seen.includes('changed'), { timeout: 5000 }).toBe(true);
    } finally {
      await hub.stop();
      await database.close();
      await pool.end();
    }
  });

  it('is heard in the organisation that is open by whoever is in it, and who has a plan open only by those who read it', async () => {
    const salma = (await listen('salma')).body!.getReader();
    const reader = (await listen('yousef')).body!.getReader();
    await readUntil(reader, /event: presence/);
    const api = await as('layla');
    const ux = await taskIn(api, 'ux');
    await api.tasks.addComment.mutate({ taskId: ux.id, body: 'Our own side’s' });
    await readUntil(reader, /event: changed/);
    // What a client may read something of changes: she hears of that, and heard of nothing before it.
    await api.plan.updateTask.mutate({ taskId: ux.id, version: ux.version, notes: 'Shown to the client' });
    expect(await readUntil(salma, /event: changed[^\n]*\n[^\n]*\n\n/)).toMatch(/^event: ready\ndata: \{"quiet":\d+\}\n\nevent: changed\n/);
    await salma.cancel();
    await reader.cancel();
  });

  it('tells a person taken off a project to ask who they are, and nothing of it from then on', async () => {
    const fast = createApp(loadEnv({ ...baseEnv, ALMODEER_TODAY: TODAY }), pools, { liveBeatMs: 50 });
    const reader = (await listen('yousef', undefined, fast.app)).body!.getReader();
    const owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
    await owner.connect();
    const { rows } = await owner.query("delete from project_member where project_id = $1 and user_id = $2 returning *", [DEMO.project, DEMO.users.yousef.id]);
    const back = () => owner.query('insert into project_member select * from jsonb_populate_record(null::project_member, $1) on conflict do nothing', [JSON.stringify(rows[0])]);
    try {
      await readUntil(reader, /event: you/);
      const api = await as('layla');
      const ux = await taskIn(api, 'ux');
      await api.plan.updateTask.mutate({ taskId: ux.id, version: ux.version, notes: 'After he was taken off it' });
      expect(await readUntil(reader, /(: still here\n\n[\s\S]*){8}/)).not.toMatch(/event: changed/);
      // Put back, he hears of it again without opening anything.
      await back();
      await readUntil(reader, /event: you/);
      await api.plan.updateTask.mutate({ taskId: ux.id, version: ux.version + 1, notes: 'After he was put back' });
      await readUntil(reader, /event: changed/);
    } finally {
      await back();
      await owner.end();
      await reader.cancel();
      await fast.events.stop();
    }
  });

  it('tells every browser of a session that ended, then lets it go; and a page left open prolongs nobody’s session', async () => {
    const fast = createApp(loadEnv({ ...baseEnv, ALMODEER_TODAY: TODAY }), pools, { liveBeatMs: 50 });
    const cookie = await signInTo(fast.app, DEMO.users.yousef.email);
    const reader = (await fast.app.fetch(new Request(address(), { headers: { cookie } }))).body!.getReader();
    const session = () => pools.auth.query<{ id: string; expires_at: Date }>('select id, expires_at from auth.session where user_id = $1 order by created_at desc limit 1', [DEMO.users.yousef.id]).then((r) => r.rows[0]!);
    try {
      // So old that anybody at work would have it prolonged.
      const { id } = await session();
      await pools.auth.query("update auth.session set expires_at = now() + interval '5 days', updated_at = now() - interval '9 days' where id = $1", [id]);
      const before = await session();
      await readUntil(reader, /(: still here\n\n[\s\S]*){6}/);
      expect(await session()).toEqual(before);
      const out = await fast.app.fetch(new Request('http://localhost:8787/api/auth/sign-out', { method: 'POST', headers: { cookie, origin: 'http://localhost:8787', 'content-type': 'application/json' }, body: '{}' }));
      expect(out.status).toBe(200);
      await readUntil(reader, /event: you/);
      while (!(await reader.read()).done);
    } finally {
      await fast.events.stop();
    }
  });

  it('refuses somebody who isn’t in the organisation, what isn’t an id, and anyone not signed in', async () => {
    const refused = async (res: Response) => [res.status, await res.json()];
    expect(await refused(await listen('layla', 'org=01a2309f-0000-7000-8000-000000000001'))).toEqual([403, { error: 'notAMember' }]);
    expect(await refused(await listen('layla', 'org=mine'))).toEqual([400, { error: 'invalid' }]);
    expect(await refused(await listen('layla', `org=${DEMO.org}&at=here`))).toEqual([400, { error: 'invalid' }]);
    expect(await refused(await created.app.fetch(new Request(address())))).toEqual([401, { error: 'signInRequired' }]);
  });
});
