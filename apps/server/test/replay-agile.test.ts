/**
 * The chances of releases (docs/foresight.md section 1, item 6, and section 5.5; journey F3 of section
 * 14.3). Wadi Ghaim refill app as its fixture plays it: with Sprint 4 closed, four sprints have closed and
 * Release 2's chances are too early; with Sprint 5 played and closed on its last day, the last five are
 * replayed against Release 2's due date. Jabal Sahr clinics booking, converted to continuous flow as in
 * step 3f, with one item finished each week (hand-written fixture data): too early until eight four-week
 * stretches hold a finished item, then the release's chances. The same for every reader of the forecast.
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPool, DEMO } from '@almodeer/db';
import { releaseChancesLine } from '@almodeer/i18n';
import { prepareTestDatabase, TEST_DB } from '../../../packages/db/test/harness';
import { roleUrl } from '../../../packages/db/scripts/env';
import { buildSchedule, insertShells, JABAL_SAHR, type Call } from '../../e2e/fixtures/second-project';
import { createApp } from '../src/app';
import { loadEnv } from '../src/env';
import { baseEnv, client as clientFor, signIn } from './helpers';
import { playedWadiGhaim, type Played } from './wadi-ghaim-setup';

describe('Wadi Ghaim refill app in sprints (item 6)', () => {
  let t: Played;
  beforeAll(async () => {
    t = await playedWadiGhaim();
  }, 300_000);
  afterAll(async () => {
    await t?.close();
  });

  const project = () => t.wg.project;
  const forecast = async () => (await t.api('layla').status.read.query({ projectId: project() })).forecast!;
  const release2 = async () => (await forecast()).releaseChances!.find((r) => r.releaseId === t.wg.releases[2])!;
  const versionOf = async (id: string) => (await t.owner.query('select version from plan_task where id = $1', [id])).rows[0]!.version as number;
  /** Closes the running sprint on its last day as Yousef Karim, the team lead, carrying what is unfinished into the next. */
  const closeRunning = async () => {
    const sheet = await t.api('yousef').sprints.closeSheet.query({ projectId: project() });
    const unfinished = (await t.owner.query("select id from plan_task where sprint_id = $1 and status <> 'done'", [sheet.sprint.id])).rows.map((r) => r.id as string);
    t.day(sheet.sprint.endsOn);
    await t.api('yousef').sprints.close.mutate({ projectId: project(), sprintId: sheet.sprint.id, version: sheet.sprint.version, next: sheet.next?.id ?? null, choices: Object.fromEntries(unfinished.map((id) => [id, 'next' as const])) });
  };

  it('with four sprints closed, says it is too early for Release 2\'s chances', async () => {
    t.day('2027-03-11');
    await closeRunning();
    const r = await release2();
    expect(r).toMatchObject({ case: 'too_early', k: 4, cadence: 'sprints' });
    expect(releaseChancesLine('en', r, 'Release 2')).toBe('Too early for chances: they need five closed sprints, and 4 have closed.');
  });

  it('with five closed, replays each of the last five against the due date, the same for the sponsor', async () => {
    // Sprint 5, hand-written fixture data: what Sprint 4 carried in, and Release 2's first stories, three of them finished.
    const planning = (await t.api('layla').sprints.planning.query({ projectId: project() })).sprint!;
    t.day(planning.startsOn);
    for (const key of ['r2a', 'r2b', 'r2c']) {
      const id = t.wg.items[key]!;
      await t.api('yousef').backlog.plan.mutate({ projectId: project(), taskId: id, version: await versionOf(id), sprintId: planning.id });
    }
    const planned = (await t.api('layla').sprints.planning.query({ projectId: project() })).sprint!;
    await t.api('yousef').sprints.start.mutate({ projectId: project(), sprintId: planned.id, version: planned.version });
    const done = (await t.owner.query("select id from board_column where project_id = $1 and preset = 'done'", [project()])).rows[0]!.id as string;
    for (const [key, on] of [['s4c', '2027-03-16'], ['s4e', '2027-03-17'], ['r2c', '2027-03-22'], ['r2a', '2027-03-24']] as const) {
      t.day(on);
      const id = t.wg.items[key]!;
      await t.api('yousef').sprints.moveItem.mutate({ projectId: project(), taskId: id, version: await versionOf(id), columnId: done });
    }
    await closeRunning();
    const r = await release2();
    expect(r.case).toBe('chances');
    expect(r.k).toBe(5);
    expect(r.periods.map((p) => p.number)).toEqual([5, 4, 3, 2, 1]);
    expect(r.m).toBe(r.periods.filter((p) => p.byDue).length);
    const line = releaseChancesLine('en', r, 'Release 2')!;
    expect(line).toMatch(/^If every sprint from now went like each of the last 5, Release 2 would be done by its due date, .+, in \d of them, and at the slowest by .+\.$/);
    const omar = (await t.api('omar').status.read.query({ projectId: project() })).forecast!.releaseChances!.find((x) => x.releaseId === t.wg.releases[2]);
    expect(omar).toEqual(r);
  });
});

describe('Jabal Sahr clinics booking in continuous flow (item 6)', () => {
  const J = JABAL_SAHR.project;
  const env = loadEnv({ ...baseEnv, ALMODEER_TODAY: '2027-03-10' });
  let pools: { app: pg.Pool; auth: pg.Pool };
  let built: ReturnType<typeof createApp>;
  let owner: pg.Client;
  let cookie: string;
  const api = () => clientFor(built.app, cookie);
  const day = (on: string) => (env.ALMODEER_TODAY = on);
  const call: Call = async <T>(procedure: string, input: unknown, kind: 'query' | 'mutation') => {
    const [space, name] = procedure.split('.') as [string, string];
    const node = (api() as unknown as Record<string, Record<string, { query: (i: unknown) => Promise<T>; mutate: (i: unknown) => Promise<T> }>>)[space]![name]!;
    return kind === 'query' ? node.query(input) : node.mutate(input);
  };
  const idOf = async (name: string) => (await owner.query('select id from plan_task where project_id = $1 and name = $2', [J, name])).rows[0]!.id as string;
  const versionOf = async (id: string) => (await owner.query('select version from plan_task where id = $1', [id])).rows[0]!.version as number;
  /** Hand-written fixture data: twelve items, one finished in each week from the week of Sunday 14 March 2027. */
  const ITEMS = Array.from({ length: 12 }, (_, i) => `Clinic booking item ${i + 1}`);
  const finishedOn = (week: number) => new Date(Date.parse('2027-03-16T00:00:00Z') + week * 7 * 86_400_000).toISOString().slice(0, 10);

  beforeAll(async () => {
    await prepareTestDatabase();
    owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
    await owner.connect();
    await insertShells((text, params) => owner.query(text, params as unknown[]));
    pools = { app: createPool(baseEnv.DATABASE_URL), auth: createPool(baseEnv.AUTH_DATABASE_URL) };
    built = createApp(env, pools, { ai: () => ({ available: false, reason: 'off', effort: 'high' }) });
    cookie = await signIn(built.app, DEMO.users.layla.email);
    await buildSchedule(call);
    const preview = await api().approach.conversion.query({ projectId: J, to: 'flow' });
    await api().approach.convert.mutate({ projectId: J, to: 'flow', version: preview.projectVersion, mark: preview.mark, language: 'en' });
    await api().releases.create.mutate({ projectId: J, name: null, milestoneId: await idOf('Booking live'), plannedOn: '2027-06-24' });
    const release = (await owner.query('select id from release where project_id = $1', [J])).rows[0]!.id as string;
    for (const name of ITEMS) {
      const { id } = await api().backlog.add.mutate({ projectId: J, kind: 'task', name, parentId: null, criteria: [] });
      await api().backlog.setRelease.mutate({ projectId: J, taskId: id, version: await versionOf(id), releaseId: release });
    }
  }, 120_000);

  afterAll(async () => {
    await built?.pdf.stop();
    await owner?.end();
    await pools?.app.end();
    await pools?.auth.end();
  });

  const chances = async () => (await api().status.read.query({ projectId: J })).forecast!.releaseChances![0]!;

  it('is too early until eight four-week stretches hold a finished item, then gives the release its chances', async () => {
    const done = (await owner.query("select id from board_column where project_id = $1 and preset = 'done'", [J])).rows[0]!.id as string;
    for (let week = 0; week < 8; week++) {
      day(finishedOn(week));
      const id = await idOf(ITEMS[week]!);
      await api().sprints.moveItem.mutate({ projectId: J, taskId: id, version: await versionOf(id), columnId: done });
    }
    // Wednesday 5 May 2027: seven stretches, ending each Sunday from 21 March to 2 May, hold a finished item.
    day('2027-05-05');
    const early = await chances();
    expect(early).toMatchObject({ case: 'too_early', cadence: 'flow', k: 7 });
    expect(releaseChancesLine('en', early, 'Release 1')).toBe('Too early for chances: they need eight four-week stretches that each hold a finished item, and this project has 7.');
    // Sunday 9 May 2027: the eighth.
    day('2027-05-09');
    const c = await chances();
    expect(c.case).toBe('chances');
    expect(c.k).toBe(8);
    expect(c.m).toBe(c.periods.filter((p) => p.byDue).length);
    expect(releaseChancesLine('en', c, 'Release 1')).toMatch(/^If every week from now went like each of the 8 four-week stretches of finished items so far, Release 1 would be done by its due date, /);
  });
});
