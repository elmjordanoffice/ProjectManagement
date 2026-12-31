/**
 * Continuous flow (docs/delivery-and-agile.md section 14 and gate item 25): Jabal Sahr clinics booking,
 * step 3c's fixture project, converted to continuous flow, its tasks becoming items on a board with
 * limits; then the pinned date moved working day by working day while items move: flow over time draws
 * once five working days hold a move, item age shows each item in progress, and the forecast is too
 * early until four of the last six weeks hold a finished item. With it, the stand-up of continuous flow
 * asks everyone with an item in progress and names nobody who has not answered, the retrospective is
 * offered four weeks on, an item in progress with no deadline is a commitment that is never overdue,
 * and the status is set by the rule for work in sprints or in a flow, with its forecast by the week.
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPool, DEMO } from '@almodeer/db';
import { STATUS_RULE_SPRINTS, type FlowReleaseForecast } from '@almodeer/domain';
import { forecastSentence } from '@almodeer/i18n';
import { createCalendar, SAUDI_WEEK } from '@almodeer/schedule';
import { prepareTestDatabase, TEST_DB } from '../../../packages/db/test/harness';
import { roleUrl } from '../../../packages/db/scripts/env';
import { buildSchedule, insertShells, JABAL_SAHR, type Call } from '../../e2e/fixtures/second-project';
import { createApp } from '../src/app';
import { loadEnv } from '../src/env';
import { baseEnv, client as clientFor, code, signIn } from './helpers';

const J = JABAL_SAHR.project;
const env = loadEnv({ ...baseEnv, ALMODEER_TODAY: '2027-03-10' });
let pools: { app: pg.Pool; auth: pg.Pool };
let built: ReturnType<typeof createApp>;
let owner: pg.Client;
type Who = 'layla' | 'omar';
const cookies = {} as Record<Who, string>;
const api = (who: Who) => clientFor(built.app, cookies[who]);
const day = (on: string) => (env.ALMODEER_TODAY = on);
/** Jabal Sahr works Sunday to Thursday. */
const cal = createCalendar({ workingWeekdays: SAUDI_WEEK });

function caller(who: Who): Call {
  return async <T>(procedure: string, input: unknown, kind: 'query' | 'mutation') => {
    const [space, name] = procedure.split('.') as [string, string];
    const node = (api(who) as unknown as Record<string, Record<string, { query: (i: unknown) => Promise<T>; mutate: (i: unknown) => Promise<T> }>>)[space]![name]!;
    return kind === 'query' ? node.query(input) : node.mutate(input);
  };
}

beforeAll(async () => {
  await prepareTestDatabase();
  owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
  await owner.connect();
  await insertShells((text, params) => owner.query(text, params as unknown[]));
  pools = { app: createPool(baseEnv.DATABASE_URL), auth: createPool(baseEnv.AUTH_DATABASE_URL) };
  built = createApp(env, pools, { ai: () => ({ available: false, reason: 'off', effort: 'high' }) });
  cookies.layla = await signIn(built.app, DEMO.users.layla.email);
  cookies.omar = await signIn(built.app, DEMO.users.omar.email);
  await buildSchedule(caller('layla'));
}, 120_000);

afterAll(async () => {
  await built?.pdf.stop();
  await owner?.end();
  await pools?.app.end();
  await pools?.auth.end();
});

const idOf = async (name: string) => (await owner.query('select id from plan_task where project_id = $1 and name = $2', [J, name])).rows[0]!.id as string;
const versionOf = async (id: string) => (await owner.query('select version from plan_task where id = $1', [id])).rows[0]!.version as number;
const column = async (preset: string) => (await owner.query('select id from board_column where project_id = $1 and preset = $2', [J, preset])).rows[0]!.id as string;
/** Moves an item to a column of the board, as Layla. */
async function move(name: string, preset: 'to_do' | 'in_progress' | 'in_review' | 'done') {
  const id = await idOf(name);
  return api('layla').sprints.moveItem.mutate({ projectId: J, taskId: id, version: await versionOf(id), columnId: await column(preset) });
}
const charts = () => api('layla').flow.charts.query({ projectId: J });

const ADDED = ['Show each clinic’s hours', 'List the doctors', 'Book a slot', 'Cancel a slot', 'Remind by text message', 'Keep a waiting list'];

describe('Jabal Sahr clinics booking in continuous flow (gate item 25)', () => {
  it('converts its tasks into items on a flow board with limits, its milestones staying where they are', async () => {
    const preview = await api('layla').approach.conversion.query({ projectId: J, to: 'flow' });
    expect(preview.groups.flatMap((g) => g.changes.map((c) => [c.change, c.name]))).toEqual([
      ['item', 'Load the clinic list'],
      ['item', 'Open booking to patients'],
    ]);
    expect([preview.sprintsAdded, preview.milestonesStay, preview.rowsChanged]).toEqual([[], 2, 2]);
    await api('layla').approach.convert.mutate({ projectId: J, to: 'flow', version: preview.projectVersion, mark: preview.mark, language: 'en' });

    expect((await api('layla').projects.get.query({ projectId: J })).approachChoice).toEqual({ choice: 'flow', chosen: true });
    const board = await api('layla').flow.board.query({ projectId: J });
    expect(board.columns.map((c) => [c.preset, c.limit, c.items.map((i) => i.name)])).toEqual([
      ['to_do', null, ['Open booking to patients']],
      ['in_progress', 3, ['Load the clinic list']],
      ['in_review', null, []],
      ['done', null, []],
    ]);
    expect([board.inProgress, board.doneRecently]).toEqual([1, 0]);
    // The sponsor reads the board, read-only; Run → Sprint is not this project's.
    expect((await api('omar').flow.board.query({ projectId: J })).can).toEqual({ moveAny: false, columns: false });
    await expect(api('layla').sprints.board.query({ projectId: J })).rejects.toSatisfy((e) => code(e) === 'NOT_FOUND');
    // No sprint is added in continuous flow.
    await expect(api('layla').sprints.addUntil.mutate({ projectId: J, until: '2027-06-30' })).rejects.toSatisfy((e) => code(e) === 'BAD_REQUEST');
  });

  it('draws flow over time once five working days hold a move, naming the column that grew', async () => {
    for (const name of ADDED) await api('layla').backlog.add.mutate({ projectId: J, kind: 'task', name, parentId: null, criteria: [] });
    let c = await charts();
    expect([c.overTime.moveDays, c.overTime.drawn]).toEqual([0, false]);

    // One move on each working day from Wednesday 10 March: four days hold a move, and it is not drawn yet.
    const moves: [string, string, 'in_progress' | 'in_review' | 'done'][] = [
      ['2027-03-10', 'Show each clinic’s hours', 'in_progress'],
      ['2027-03-11', 'List the doctors', 'in_progress'],
      ['2027-03-14', 'Show each clinic’s hours', 'in_review'],
      ['2027-03-15', 'Book a slot', 'in_progress'],
    ];
    for (const [on, name, to] of moves) {
      day(on);
      await move(name, to);
      c = await charts();
      expect([on, c.overTime.drawn]).toEqual([on, false]);
    }
    expect(c.overTime.moveDays).toBe(4);
    // The fourth move fills In progress to its limit of 3; a fifth on Tuesday 16 March goes past it, and nothing refuses it.
    day('2027-03-16');
    const over = await move('Cancel a slot', 'in_progress');
    expect([over.count, over.limit, over.state]).toEqual([4, 3, 'over']);
    c = await charts();
    expect([c.overTime.moveDays, c.overTime.drawn]).toEqual([5, true]);
    const inProgress = c.columns.find((x) => x.preset === 'in_progress')!.id;
    expect(c.overTime.growth).toEqual({ columnId: inProgress, from: 0, to: 4 });
    // Each working day of the last eight weeks, a weekend no gap.
    expect(c.overTime.days.at(-1)).toEqual({ day: '2027-03-16', counts: [3, 4, 1, 0] });
    expect(c.overTime.days.every((d) => cal.isWorkday(d.day))).toBe(true);
  });

  it('shows each item in progress by item, oldest first, in working days since it first entered progress', async () => {
    const c = await charts();
    expect(c.age.items.map((a) => [a.name, a.since, a.days])).toEqual([
      ['Load the clinic list', '2027-03-10', 5],
      ['Show each clinic’s hours', '2027-03-10', 5],
      ['List the doctors', '2027-03-11', 4],
      ['Book a slot', '2027-03-15', 2],
      ['Cancel a slot', '2027-03-16', 1],
    ]);
    expect([c.age.finished, c.age.line, c.age.usual]).toEqual([0, null, null]);
  });

  it('is too early to forecast until four of the last six weeks hold a finished item, then gives each release its likely date', async () => {
    const live = await idOf('Booking live');
    await api('layla').releases.create.mutate({ projectId: J, name: null, milestoneId: live, plannedOn: '2027-06-24' });
    const release = (await owner.query('select id from release where project_id = $1', [J])).rows[0]!.id as string;
    for (const name of ['Open booking to patients', ...ADDED]) {
      const id = await idOf(name);
      await api('layla').backlog.setRelease.mutate({ projectId: J, taskId: id, version: await versionOf(id), releaseId: release });
    }
    // One item finished in each of four weeks, from the week of Sunday 14 March.
    const finishes: [string, string][] = [
      ['2027-03-17', 'Show each clinic’s hours'],
      ['2027-03-23', 'List the doctors'],
      ['2027-03-30', 'Book a slot'],
      ['2027-04-06', 'Cancel a slot'],
    ];
    for (const [on, name] of finishes) {
      day(on);
      await move(name, 'done');
      const f = (await charts()).releases[0]!.forecast;
      // The week a finish falls in is not yet a whole week the forecast counts.
      expect([on, f.case]).toEqual([on, 'too_early']);
    }
    // A report says why in the words of Project health: what is finished by the week, not the pace of step-by-step work.
    const { forecast } = await api('layla').status.read.query({ projectId: J });
    expect(forecast).toMatchObject({ case: 'too_early', agile: { tooEarly: ['releases'] } });
    const why = forecastSentence('en', forecast!, 'other');
    expect(why).toBe('What is finished per week is measured once four weeks have finished items.');
    const made = await api('layla').reports.create.mutate({ projectId: J, kind: 'weekly_status', language: 'en' });
    const page = await api('layla').reports.get.query({ projectId: J, id: made.id, locale: 'en' });
    if (page.view !== 'manager') throw new Error('Layla manages the project');
    const said = page.laid[0]!.blocks.find((b) => b.key === 'status')!.lines.map((l) => l.text);
    expect(said).toContain(why);
    expect(said.join(' ')).not.toContain('The pace is measured only after four weeks of work');
    // Sunday 11 April 2027: the last six whole weeks hold four weeks with a finished item, 4 items in all.
    day('2027-04-11');
    const f = (await charts()).releases[0]!.forecast as FlowReleaseForecast;
    expect([f.case, f.flow.weeks, f.flow.perWeek, f.leftWithBefore, f.flow.weeksNeeded, f.likely]).toEqual(['forecast', [0, 0, 1, 1, 1, 1], 0.7, 3, 5, '2027-05-20']);
  });

  it('asks everyone with an item in progress to the stand-up, never naming who has not answered, and keeps it from the sponsor', async () => {
    day('2027-04-11');
    const mine = (await api('layla').standup.mine.query({ projectId: J }))!;
    expect(mine.sprint).toBeNull();
    expect(mine.items.map((i) => i.name)).toEqual(['Load the clinic list']);
    await api('layla').standup.answer.mutate({ projectId: J, sprintId: null, personId: null, todayLine: 'Loading the last clinics.', stuck: [], version: mine.answer?.version ?? null });
    const summary = await api('layla').standup.summary.query({ projectId: J });
    expect([summary.flow, summary.summary]).toEqual([true, { case: 'all_in', asked: 1, answered: 1, toCome: 0, stuck: 0 }]);
    // Saved over the answer that was read, as in a sprint: from a page that still shows none, it is refused.
    const again = (version: number | null) => api('layla').standup.answer.mutate({ projectId: J, sprintId: null, personId: null, todayLine: 'Checking the last clinics.', stuck: [], version });
    await expect(again(null)).rejects.toSatisfy((e) => code(e) === 'CONFLICT');
    expect((await again(summary.answers[0]!.version)).version).toBe(summary.answers[0]!.version + 1);
    await expect(api('omar').standup.summary.query({ projectId: J })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
  });

  it('offers a retrospective four weeks after the work came to run in continuous flow, and the team lead or a manager starts one', async () => {
    day('2027-04-06');
    expect((await api('layla').flow.retrospectives.query({ projectId: J })).due).toBe(false);
    day('2027-04-07');
    const r = await api('layla').flow.retrospectives.query({ projectId: J });
    expect([r.due, r.since, r.retrospectives]).toEqual([true, '2027-03-10', []]);
    // Started by two at the same moment, or pressed twice: it is one, and both land on it.
    const start = () => api('layla').flow.startRetrospective.mutate({ projectId: J });
    expect(await Promise.all([start(), start()])).toEqual([{ number: 1 }, { number: 1 }]);
    expect(await start()).toEqual({ number: 1 });
    expect((await api('layla').flow.retrospectives.query({ projectId: J })).retrospectives.map((x) => x.heldOn)).toEqual(['2027-04-07']);
    const view = await api('layla').retrospective.flowGet.query({ projectId: J, number: 1 });
    await api('layla').retrospective.addNote.mutate({ projectId: J, retrospectiveId: view.retrospective.id, list: 'helped', text: 'Limits kept us finishing.' });
    expect((await api('layla').retrospective.flowGet.query({ projectId: J, number: 1 })).counts).toMatchObject({ helped: 1 });
    expect((await api('layla').flow.retrospectives.query({ projectId: J })).due).toBe(false);
    await expect(api('omar').retrospective.flowGet.query({ projectId: J, number: 1 })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
  });

  it('saved as a template, it is offered as continuous flow, never as sprints, to a member who may create a project', async () => {
    const { id } = await api('layla').projects.saveAsTemplate.mutate({ projectId: J, name: 'Support, item by item', line: null });
    expect((await api('layla').newProject.setup.query()).templates).toEqual([{ id, name: 'Support, item by item', line: null, approach: 'flow' }]);
  });

  it('makes an owned item in progress with no deadline a commitment, "In progress since" its day and never overdue', async () => {
    day('2027-04-11');
    const list = await api('layla').commitments.list.query({ projectId: J });
    const load = list.commitments.find((c) => c.name === 'Load the clinic list')!;
    expect([load.inProgressSince, load.overdue, load.due]).toEqual(['2027-03-10', false, '2027-04-11']);
    expect(list.commitments.some((c) => c.name === 'Book a slot')).toBe(false);
  });

  it('sets the status by the rule for work in sprints or in a flow, its forecast from the items finished per week', async () => {
    day('2027-04-11');
    const v = await api('layla').status.read.query({ projectId: J });
    expect([v.rule.version, v.rule.agile]).toEqual([STATUS_RULE_SPRINTS.version, 'flow']);
    expect(v.forecast?.agile?.method).toBe('flow');
    expect((await api('omar').status.read.query({ projectId: J })).status).toBe(v.status);
  });
});
