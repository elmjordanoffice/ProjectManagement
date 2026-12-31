/**
 * Converting between approaches (docs/delivery-and-agile.md section 15 and gate item 26; decision E59):
 * Jabal Sahr clinics booking, step 3c's fixture project, converted from Step by step to Mixed and back,
 * finding every task, name, assignee, comment, check-in, link and duration as it was and the status as
 * it was, with the sprints the round trip laid out kept read-only; the records of a spell in sprints kept
 * read-only, "From when the project worked in sprints"; and every conversion of section 15 on the Qamar
 * patient portal, on this test's own database, deleting nothing and ending where it started. Only the
 * project manager converts; each conversion is recorded and shown to the managers.
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDb, createPool, DEMO, sql, withContext } from '@almodeer/db';
import { STATUS_RULE, STATUS_RULE_SPRINTS } from '@almodeer/domain';
import { agileSinceLineText } from '@almodeer/i18n';
import { prepareTestDatabase, TEST_DB } from '../../../packages/db/test/harness';
import { roleUrl } from '../../../packages/db/scripts/env';
import { buildSchedule, insertShells, JABAL_SAHR, type Call } from '../../e2e/fixtures/second-project';
import { createApp } from '../src/app';
import { loadEnv } from '../src/env';
import { recordSeededStatus } from '../src/status/seed';
import { baseEnv, client as clientFor, code, message, signIn } from './helpers';

const J = JABAL_SAHR.project;
const Q = DEMO.project;
const env = loadEnv({ ...baseEnv, ALMODEER_TODAY: '2027-03-10' });
let pools: { app: pg.Pool; auth: pg.Pool };
let built: ReturnType<typeof createApp>;
let owner: pg.Client;
type Who = 'layla' | 'hana' | 'yousef' | 'omar';
const cookies = {} as Record<Who, string>;
const api = (who: Who) => clientFor(built.app, cookies[who]);
const day = (on: string) => (env.ALMODEER_TODAY = on);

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
  await recordSeededStatus(roleUrl('owner', TEST_DB));
  pools = { app: createPool(baseEnv.DATABASE_URL), auth: createPool(baseEnv.AUTH_DATABASE_URL) };
  built = createApp(env, pools, { ai: () => ({ available: false, reason: 'off', effort: 'high' }) });
  for (const [who, email] of [
    ['layla', DEMO.users.layla.email],
    ['hana', DEMO.users.hana.email],
    ['yousef', DEMO.users.yousef.email],
    ['omar', DEMO.users.omar.email],
  ] as const) {
    cookies[who] = await signIn(built.app, email);
  }
  await buildSchedule(caller('layla'));
}, 120_000);

afterAll(async () => {
  await built?.pdf.stop();
  await owner?.end();
  await pools?.app.end();
  await pools?.auth.end();
});

/** Everything a person entered on the project's plan, as the table owner reads it. */
async function entered(project: string) {
  const q = async (text: string) => (await owner.query(text, [project])).rows;
  return {
    tasks: await q('select id, parent_id, position, name, duration, kind, status, percent_complete, deadline::text, owed_to_party_id from plan_task where project_id = $1 order by id'),
    assignments: await q('select task_id, person_id, allocation from task_assignment where project_id = $1 order by task_id, person_id'),
    links: await q('select predecessor_id, successor_id, type, lag from task_link where project_id = $1 order by predecessor_id, successor_id'),
    comments: await q('select id, task_id, body from task_comment where project_id = $1 order by id'),
    checkins: await q('select id, task_id, person_id, confidence from commitment_checkin where project_id = $1 order by id'),
  };
}

/** Previews a conversion as the project manager, checks the preview says what the record will, and converts. */
async function convert(project: string, to: 'step_by_step' | 'sprints' | 'mixed' | 'flow', phases?: string[]) {
  const preview = await api('layla').approach.conversion.query({ projectId: project, to, phases });
  const done = await api('layla').approach.convert.mutate({ projectId: project, to, phases, version: preview.projectVersion, mark: preview.mark, language: 'en' });
  expect(done.rowsChanged).toBe(preview.rowsChanged);
  return preview;
}

const taskId = async (project: string, name: string) => (await owner.query('select id from plan_task where project_id = $1 and name = $2', [project, name])).rows[0]!.id as string;

describe('Jabal Sahr clinics booking, from Step by step to Mixed and back (gate item 26)', () => {
  let before: Awaited<ReturnType<typeof entered>>;
  let status: { layla: Awaited<ReturnType<ReturnType<typeof api>['status']['read']['query']>>; omar: Awaited<ReturnType<ReturnType<typeof api>['status']['read']['query']>> };

  it('offers Layla Convert while Jabal Sahr reads as Step by step with no approach chosen, and nobody else', async () => {
    const view = await api('layla').approach.get.query({ projectId: J });
    expect([view.chosen, view.choice]).toEqual([false, 'step_by_step']);
    expect(view.can.convert).toBe(true);
    expect(view.conversions).toEqual(['mixed', 'sprints', 'flow']);
    const omar = await api('omar').approach.get.query({ projectId: J });
    expect([omar.can.convert, omar.conversions]).toEqual([false, []]);
  });

  it('previews the task "Open booking to patients" as a phase that runs in sprints, three sprints over its dates, and converts it as the preview said', async () => {
    const booking = await taskId(J, 'Open booking to patients');
    await api('layla').tasks.addComment.mutate({ taskId: booking, body: 'The clinics want evening slots first.' });
    await api('layla').commitments.checkIn.mutate({ projectId: J, taskId: await taskId(J, 'Load the clinic list'), personId: JABAL_SAHR.personLayla, confidence: 'likely' });
    before = await entered(J);
    status = { layla: await api('layla').status.read.query({ projectId: J }), omar: await api('omar').status.read.query({ projectId: J }) };
    // Layla's first look at Since you last looked starts her list before the conversion.
    expect((await api('layla').since.list.query({ projectId: J, space: 'today' })).firstVisit).toBe(true);
    expect(status.layla.status).toBe(status.omar.status);
    expect(status.layla.rule.version).toBe(STATUS_RULE.version);

    // Only the project manager converts.
    for (const who of ['hana', 'omar'] as const) {
      await expect(api(who).approach.conversion.query({ projectId: J, to: 'mixed', phases: [booking] })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
    }
    const preview = await convert(J, 'mixed', [booking]);
    expect(preview.from).toBe('step_by_step');
    expect(preview.candidates.map((c) => c.name)).toEqual(['Load the clinic list', 'Open booking to patients']);
    expect(preview.groups).toEqual([{ phaseId: booking, name: 'Open booking to patients', changes: [{ change: 'phase_in_sprints', id: booking, name: 'Open booking to patients', done: false, sprints: 3 }] }]);
    expect(preview.sprintsAdded.map((s) => [s.number, s.startsOn, s.endsOn])).toEqual([
      [1, '2027-03-14', '2027-03-25'],
      [2, '2027-03-28', '2027-04-08'],
      [3, '2027-04-11', '2027-04-22'],
    ]);
    expect([preview.rowsChanged, preview.milestonesStay, preview.sprintsEnded]).toEqual([1, 2, []]);

    const p = await api('layla').projects.get.query({ projectId: J });
    expect(p.approachChoice).toEqual({ choice: 'mixed', chosen: true });
    const row = (await owner.query('select in_sprints, planned_sprints, duration, original_duration from plan_task where id = $1', [booking])).rows[0];
    expect(row).toEqual({ in_sprints: true, planned_sprints: 3, duration: 30, original_duration: 20 });
    const change = (await owner.query('select from_approach, to_approach, to_cadence, rows_changed, sprints_added, converted_by from approach_change where project_id = $1', [J])).rows;
    expect(change).toEqual([{ from_approach: 'predictive', to_approach: 'hybrid', to_cadence: 'sprints', rows_changed: 1, sprints_added: 3, converted_by: DEMO.users.layla.id }]);
  });

  it('reads the status by the rule for work in sprints at once, and says so in Since you last looked', async () => {
    const v = await api('layla').status.read.query({ projectId: J });
    expect(v.rule.version).toBe(STATUS_RULE_SPRINTS.version);
    const since = await api('layla').since.list.query({ projectId: J, space: 'today' });
    const line = since.lines.find((l) => l.kind === 'rule_changed');
    expect(line).toMatchObject({ on: '2027-03-10', version: STATUS_RULE_SPRINTS.version });
    expect(line && agileSinceLineText('en', line as never)).toBe('The rule that sets the status changed.');
  });

  it('converts back to Step by step: every task, name, assignee, comment, check-in, link and duration as it was, and the status as it was', async () => {
    const preview = await convert(J, 'step_by_step');
    const booking = await taskId(J, 'Open booking to patients');
    expect(preview.groups.flatMap((g) => g.changes)).toEqual([{ change: 'phase', id: booking, name: 'Open booking to patients', done: false, duration: 20 }]);
    expect(preview.sprintsEnded).toEqual([
      { number: 1, becomes: 'cancelled' },
      { number: 2, becomes: 'cancelled' },
      { number: 3, becomes: 'cancelled' },
    ]);
    expect(await entered(J)).toEqual(before);
    const after = { layla: await api('layla').status.read.query({ projectId: J }), omar: await api('omar').status.read.query({ projectId: J }) };
    for (const who of ['layla', 'omar'] as const) {
      expect([after[who].status, after[who].forecast?.likely ?? null, after[who].forecast?.earliest ?? null]).toEqual([status[who].status, status[who].forecast?.likely ?? null, status[who].forecast?.earliest ?? null]);
    }
    expect(after.layla.rule.version).toBe(STATUS_RULE.version);
    const since = await api('layla').since.list.query({ projectId: J, space: 'today' });
    // Changed twice since the last look, it is said once, by the rule that holds now.
    expect(since.lines.filter((l) => l.kind === 'rule_changed')).toMatchObject([{ on: '2027-03-10', version: STATUS_RULE.version }]);
    expect((await owner.query('select count(*)::int as n from agile_setup where project_id = $1', [J])).rows[0].n).toBe(0);
  });

  it('keeps the sprints the round trip laid out, read-only, "From when the project worked in sprints", and records both conversions for the managers', async () => {
    const kept = await api('layla').flow.keptSprints.query({ projectId: J });
    expect(kept.sprints.map((s) => [s.number, s.state, s.cancelReason])).toEqual([1, 2, 3].map((n) => [n, 'cancelled', 'The work changed to Step by step.']));
    expect((await api('omar').flow.keptSprints.query({ projectId: J })).sprints).toHaveLength(3);
    expect((await api('layla').projects.get.query({ projectId: J })).keptSprints).toBe(true);
    const db = createDb(pools.app);
    await expect(withContext(db, { userId: DEMO.users.layla.id, orgId: DEMO.org }, (tx) => tx.execute(sql`update sprint set goal = 'Ours' where project_id = ${J}`))).rejects.toSatisfy((e) =>
      /recordsReadOnly/.test(String((e as Error & { cause?: Error }).cause?.message)),
    );
    const history = (await api('layla').approach.get.query({ projectId: J })).history;
    expect(history.map((h) => [h.from, h.to, h.rowsChanged, h.sprintsAdded, h.sprintsEnded, h.on, h.by])).toEqual([
      ['mixed', 'step_by_step', 1, 0, 3, '2027-03-10', 'Layla Haddad'],
      ['step_by_step', 'mixed', 1, 3, 0, '2027-03-10', 'Layla Haddad'],
    ]);
    expect((await api('omar').approach.get.query({ projectId: J })).history).toEqual([]);
  });
});

describe('a spell in sprints on Jabal Sahr: its records kept read-only once the work is Step by step again', () => {
  let weekly = '';

  it('runs Sprint 4 with a story, records its review and retrospective, and keeps them read-only after converting back', async () => {
    const booking = await taskId(J, 'Open booking to patients');
    await convert(J, 'mixed', [booking]);
    const added = await api('layla').backlog.add.mutate({ projectId: J, kind: 'story', name: 'Book an evening slot', parentId: booking, criteria: [] });
    const sprint = (await owner.query("select id, number, version from sprint where project_id = $1 and state = 'planned' order by starts_on limit 1", [J])).rows[0];
    expect(sprint.number).toBe(4);
    const item = (await owner.query('select version from plan_task where id = $1', [added.id])).rows[0];
    await api('layla').backlog.plan.mutate({ projectId: J, taskId: added.id, version: item.version, sprintId: sprint.id });
    await api('layla').sprints.start.mutate({ projectId: J, sprintId: sprint.id, version: sprint.version });
    const done = (await owner.query("select id from board_column where project_id = $1 and category = 'done'", [J])).rows[0].id as string;
    await api('layla').sprints.moveItem.mutate({ projectId: J, taskId: added.id, version: (await owner.query('select version from plan_task where id = $1', [added.id])).rows[0].version, columnId: done });
    day('2027-03-25');
    const active = (await owner.query('select version from sprint where id = $1', [sprint.id])).rows[0];
    await api('layla').sprints.close.mutate({ projectId: J, sprintId: sprint.id, version: active.version, choices: {}, next: null });
    await api('layla').sprintReview.save.mutate({ projectId: J, sprintId: sprint.id, heldOn: '2027-03-25', people: [JABAL_SAHR.personLayla], nextLine: null, version: null });
    const retro = await api('layla').retrospective.save.mutate({ projectId: J, sprintId: sprint.id, heldOn: '2027-03-25', version: null });
    await api('layla').retrospective.addNote.mutate({ projectId: J, retrospectiveId: retro.id, list: 'helped', text: 'Short sprints kept the clinics close.' });
    // A weekly report drafted while the work ran in sprints, which holds the story.
    weekly = (await api('layla').reports.create.mutate({ projectId: J, kind: 'weekly_status', language: 'en' })).id;
    expect((await owner.query('select content from outgoing where id = $1', [weekly])).rows[0].content).toMatchObject({ items: [added.id] });

    const preview = await convert(J, 'step_by_step');
    expect(preview.groups.flatMap((g) => g.changes.map((c) => c.change))).toEqual(['phase', 'task']);
    expect(preview.groups.flatMap((g) => g.changes).find((c) => c.change === 'task')).toEqual({ change: 'task', id: added.id, name: 'Book an evening slot', duration: 10, startsNoEarlier: '2027-03-14', unscheduled: false, done: true });
    const story = (await owner.query('select kind, parent_id, duration, constraint_type, constraint_date::text, backlog_rank from plan_task where id = $1', [added.id])).rows[0];
    expect(story).toEqual({ kind: 'task', parent_id: booking, duration: 10, constraint_type: 'SNET', constraint_date: '2027-03-14', backlog_rank: null });

    const kept = (await api('layla').flow.keptSprints.query({ projectId: J })).sprints.find((s) => s.number === 4)!;
    expect(kept).toMatchObject({ state: 'closed', count: { unit: 'items', done: 1, total: 1, added: 0, planned: 1 }, review: { heldOn: '2027-03-25', feedback: [] }, retrospective: { heldOn: '2027-03-25', notes: [{ list: 'helped', text: 'Short sprints kept the clinics close.' }] } });
    // The sponsor reads the records but never the retrospective.
    expect((await api('omar').flow.keptSprints.query({ projectId: J })).sprints.find((s) => s.number === 4)!.retrospective).toBeNull();
    await expect(api('layla').retrospective.addNote.mutate({ projectId: J, retrospectiveId: retro.id, list: 'try', text: 'Another note.' })).rejects.toSatisfy((e) => /recordsReadOnly/.test(message(e) ?? ''));
  });

  it('lets a report drafted then be composed again and approved, holding no item or release of the sprints', async () => {
    const { version } = (await owner.query('select version from outgoing where id = $1', [weekly])).rows[0];
    const again = await api('layla').reports.composeAgain.mutate({ id: weekly, version });
    const { content } = (await owner.query('select content from outgoing where id = $1', [weekly])).rows[0];
    expect([content.items, content.releases, content.parts]).toEqual([undefined, undefined, undefined]);
    await expect(api('layla').reports.approve.mutate({ id: weekly, version: again.version, includeOnPurpose: false })).resolves.toMatchObject({ version: expect.any(Number) });
  });

  it('keeps of a sprint the items that stood in it between its start and its close, and the answers on what was done in it', async () => {
    const booking = await taskId(J, 'Open booking to patients');
    await convert(J, 'mixed', [booking]);
    const sprint = (await owner.query("select id, number, version, starts_on::text, ends_on::text from sprint where project_id = $1 and state = 'planned' order by starts_on limit 1", [J])).rows[0];
    const version = async (id: string) => (await owner.query('select version from plan_task where id = $1', [id])).rows[0].version as number;
    const plan = async (id: string, sprintId: string | null) => api('layla').backlog.plan.mutate({ projectId: J, taskId: id, version: await version(id), sprintId });
    const [done, movedOn, takenOut] = await Promise.all(['Remind patients by message', 'Cancel a booking', 'Pay a deposit'].map(async (name) => (await api('layla').backlog.add.mutate({ projectId: J, kind: 'story', name, parentId: booking, criteria: [] })).id));
    for (const id of [done!, movedOn!, takenOut!]) await plan(id, sprint.id);
    // Planned and taken out again before the sprint started: it was never in it.
    await plan(takenOut!, null);
    day(sprint.starts_on);
    await api('layla').sprints.start.mutate({ projectId: J, sprintId: sprint.id, version: (await owner.query('select version from sprint where id = $1', [sprint.id])).rows[0].version });
    const column = (await owner.query("select id from board_column where project_id = $1 and category = 'done'", [J])).rows[0].id as string;
    await api('layla').sprints.moveItem.mutate({ projectId: J, taskId: done!, version: await version(done!), columnId: column });
    day(sprint.ends_on);
    await api('layla').sprints.close.mutate({ projectId: J, sprintId: sprint.id, version: (await owner.query('select version from sprint where id = $1', [sprint.id])).rows[0].version, choices: { [movedOn!]: 'backlog' }, next: null });
    // The one that moved on is done and accepted later, which is no answer on this sprint.
    for (const id of [done!, movedOn!]) {
      await owner.query(
        "insert into item_acceptance (id, org_id, project_id, task_id, outcome, product_owner_id, recorded_by, evidence, on_day) values (gen_random_uuid(), $1, $2, $3, 'accepted', $4, $5, 'email', $6)",
        [DEMO.org, J, id, JABAL_SAHR.personLayla, DEMO.users.layla.id, sprint.ends_on],
      );
    }
    await convert(J, 'step_by_step');
    const kept = (await api('layla').flow.keptSprints.query({ projectId: J })).sprints.find((s) => s.number === sprint.number)!;
    day('2027-03-10');
    // The story of Sprint 4, done then, came with the conversion.
    expect(kept.items.map((i) => [i.name, i.done])).toEqual([['Book an evening slot', true], ['Remind patients by message', true], ['Cancel a booking', false]]);
    expect(kept).toMatchObject({ state: 'closed', count: { unit: 'items', done: 2, total: 3, added: 0, planned: 3 }, accepted: 1, returned: 0 });
  });
});

describe('every conversion of section 15, on the Qamar patient portal (this test’s own database)', () => {
  it('goes Step by step → Sprints → continuous flow → Sprints → Step by step → continuous flow → Step by step → Mixed → Sprints → Step by step, deleting nothing, and ends where it started', async () => {
    const start = await entered(Q);
    const count = async (text: string) => Number((await owner.query(text, [Q])).rows[0].n);

    // Step by step → Sprints: each phase an epic holding its tasks; each milestone in a phase moved out to follow it; sprints laid over the work's dates.
    let p = await convert(Q, 'sprints');
    const board = (await owner.query('select id, position, preset, category, item_limit from board_column where project_id = $1 order by position', [Q])).rows;
    expect(board.map((c) => [c.preset, c.item_limit])).toEqual([['to_do', null], ['in_progress', null], ['in_review', null], ['done', null]]);
    expect(await count("select count(*) as n from plan_task where project_id = $1 and kind = 'epic'")).toBe(6);
    expect(await count('select count(*) as n from plan_task where project_id = $1 and duration = 0 and parent_id is null')).toBe(6);
    expect(await count('select count(*) as n from plan_task where project_id = $1 and backlog_rank is not null')).toBe(start.tasks.filter((t) => t.parent_id !== null && t.duration > 0).length);
    expect(p.sprintsAdded.length).toBeGreaterThan(0);
    expect(await count('select count(*) as n from plan_task where project_id = $1 and backlog_rank is not null and sprint_id is null')).toBe(0);

    // Sprints → continuous flow: the planned sprints end and the items stay on the board.
    p = await convert(Q, 'flow');
    expect(p.sprintsEnded.every((s) => s.becomes === 'cancelled')).toBe(true);
    expect(await count("select count(*) as n from sprint where project_id = $1 and state in ('planned', 'active')")).toBe(0);
    expect(await count('select count(*) as n from plan_task where project_id = $1 and sprint_id is not null and status <> $$done$$')).toBe(0);

    // Continuous flow → Sprints: a sprint from today, Wednesday 10 March, never in days already past, holds the items in progress.
    p = await convert(Q, 'sprints');
    expect(p.sprintsAdded).toEqual([{ number: p.sprintsAdded[0]!.number, startsOn: '2027-03-10', endsOn: '2027-03-23', phaseId: null }]);
    expect(p.stayInBacklog).toBe(await count("select count(*) as n from plan_task where project_id = $1 and backlog_rank is not null and status <> 'in_progress'"));
    expect(await count("select count(*) as n from plan_task t join sprint x on x.id = t.sprint_id where t.project_id = $1 and x.state = 'planned'")).toBe(
      await count("select count(*) as n from plan_task where project_id = $1 and backlog_rank is not null and status = 'in_progress'"),
    );

    // Sprints → Step by step: each item a task again of its own duration, each epic a phase, each milestone back in its phase.
    await convert(Q, 'step_by_step');
    const back = await entered(Q);
    const shape = (t: Record<string, unknown>) => ({ id: t.id, parent_id: t.parent_id, position: t.position, name: t.name, duration: t.duration, kind: t.kind });
    expect(back.tasks.map(shape)).toEqual(start.tasks.map(shape));

    // Step by step → continuous flow → Step by step: how the work ran, kept with the conversion, comes back, the board's columns with their own ids.
    await convert(Q, 'flow');
    expect((await owner.query('select id, position, preset, category, item_limit from board_column where project_id = $1 order by position', [Q])).rows).toEqual(board);
    expect((await owner.query('select cadence from agile_setup where project_id = $1', [Q])).rows).toEqual([{ cadence: 'flow' }]);
    await convert(Q, 'step_by_step');

    // Step by step → Mixed, with Build and integrate in sprints → Sprints → Step by step.
    const build = await taskId(Q, 'Build and integrate');
    p = await convert(Q, 'mixed', [build]);
    expect(p.groups.find((g) => g.phaseId === build)!.changes.filter((c) => c.change === 'milestone_out').map((c) => c.name)).toEqual(['Integration complete']);
    await convert(Q, 'sprints');
    expect(await count("select count(*) as n from plan_task where project_id = $1 and kind = 'epic'")).toBe(5);
    expect(await count('select count(*) as n from plan_task where project_id = $1 and in_sprints')).toBe(1);
    await convert(Q, 'step_by_step');

    const end = await entered(Q);
    expect(end.tasks.map(shape)).toEqual(start.tasks.map(shape));
    expect([end.assignments, end.links, end.comments, end.checkins]).toEqual([start.assignments, start.links, start.comments, start.checkins]);
    expect(await count('select count(*) as n from approach_change where project_id = $1')).toBe(9);
    expect(await count('select sum(rows_changed) as n from approach_change where project_id = $1')).toBeGreaterThan(0);
  });

  it('refuses a conversion the table does not offer, and one whose preview no longer matches the plan', async () => {
    await expect(api('layla').approach.conversion.query({ projectId: Q, to: 'step_by_step' })).rejects.toSatisfy((e) => message(e) === 'conversionNotOffered');
    const preview = await api('layla').approach.conversion.query({ projectId: Q, to: 'flow' });
    await expect(api('layla').approach.convert.mutate({ projectId: Q, to: 'flow', version: preview.projectVersion, mark: '0'.repeat(64), language: 'en' })).rejects.toSatisfy((e) => message(e) === 'changedElsewhere');
    // Converting to Mixed, the preview lists the rows that may run in sprints before one is chosen, and converting waits for one.
    const choosing = await api('layla').approach.conversion.query({ projectId: Q, to: 'mixed', phases: [] });
    expect([choosing.groups, choosing.rowsChanged, choosing.candidates.map((c) => c.name)]).toEqual([[], 0, ['Start-up', 'Design', 'Build and integrate', 'Testing', 'Training and go-live', 'Warranty and handover']]);
    await expect(api('layla').approach.convert.mutate({ projectId: Q, to: 'mixed', phases: [], version: choosing.projectVersion, mark: choosing.mark, language: 'en' })).rejects.toSatisfy((e) => message(e) === 'noPhase');
  });
});
