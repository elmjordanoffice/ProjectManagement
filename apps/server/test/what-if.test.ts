/**
 * What if on the Qamar patient portal through the routes (docs/foresight.md sections 1, 6
 * and 14.4; gate items 8 to 13): the demo contract read with the hand-written answers and "About the
 * contract" confirmed, and the dependency on the client's written approval of the hosting company
 * confirmed in the dependency log, linked to Production environment ready. Every figure of the four
 * fixture scenarios of apps/e2e/fixtures/what-if.ts is worked out here with the code that ships; the
 * app's engine gives the same result as the server's on each; and no role but the managers reaches a route.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DEMO } from '@almodeer/db';
import { workOutScenario, type WhatIfChange, type WhatIfResult } from '@almodeer/domain';
import { planId } from '../../../packages/db/seed/plan';
import { whatIfScenarios, WHAT_IF_NAMES, type WhatIfKey } from '../../e2e/fixtures/what-if';
import { confirmContract, confirmProposed, fact, instalment, P, readAndConfirm, startLiving, stopLiving, WHO, type Living, type Who } from './living-setup';
import { message } from './helpers';

let l: Living;
const HOSTING_DEPENDENCY = '01a230c2-0000-7000-8000-000000000001';
const ids = {} as Record<WhatIfKey, string>;
let beforeTheFee: WhatIfResult;
let scenarios: ReturnType<typeof whatIfScenarios>;

/** The words a refused call was refused with, or null when it was not refused. */
async function refused(call: () => Promise<unknown>): Promise<string | null> {
  try {
    await call();
    return null;
  } catch (e) {
    return message(e) ?? 'error';
  }
}

const fingerprint = async () => (await l.owner.query<{ f: string }>('select app.plan_fingerprint($1) as f', [P])).rows[0]!.f;

beforeAll(async () => {
  l = await startLiving();
  await readAndConfirm(l);
  // The payment terms are confirmed and the fee is not yet: nothing of the money can be worked out.
  beforeTheFee = (await l.api('layla').whatIf.get.query({ projectId: P, id: null })).result;
  await confirmContract(l);
  // The dependency of the client's written approval of the hosting company, as journey R3 confirms it from step 3b's drafts.
  await l.owner.query(
    `insert into register_entry (id, org_id, project_id, kind, number, title, status, raised_on, fields, state, origin, confirmed_by, confirmed_at, created_by)
     values ($1, $2, $3, 'dependency', 1, 'The client’s written approval of the hosting company.', 'open', '2027-02-01', $4, 'confirmed', 'manager', $5, now(), $5)`,
    [HOSTING_DEPENDENCY, DEMO.org, P, { onPartyId: DEMO.partyClient, onPersonId: null, needed: 'The client’s written approval of the hosting company.', neededBy: '2027-03-15', direction: 'we_wait' }, DEMO.users.layla.id],
  );
  await l.owner.query(
    `insert into record_link (id, org_id, project_id, from_type, from_id, to_type, to_id, relation, created_by) values (app.uuidv7(), $1, $2, 'register_entry', $3, 'plan_task', $4, 'affects', $5)`,
    [DEMO.org, P, HOSTING_DEPENDENCY, planId('hosting'), DEMO.users.layla.id],
  );
  const links = (await l.owner.query<{ id: string; p: string; s: string }>('select l.id, p.name as p, s.name as s from task_link l join plan_task p on p.id = l.predecessor_id join plan_task s on s.id = l.successor_id where l.project_id = $1', [P])).rows;
  const tasks = (await l.owner.query<{ id: string; name: string }>('select id, name from plan_task where project_id = $1', [P])).rows;
  scenarios = whatIfScenarios({
    task: (name) => tasks.find((t) => t.name === name)!.id,
    link: (from, to) => links.find((x) => x.p === from && x.s === to)!.id,
    dependency: () => HOSTING_DEPENDENCY,
  });
}, 180_000);

afterAll(() => stopLiving(l));

const layla = () => l.api('layla');
/** The scenario's version, as its page holds it when the manager presses Apply. */
const versionOf = async (id: string) => (await layla().whatIf.get.query({ projectId: P, id })).scenario!.version;
const d = (r: WhatIfResult) => ({ earliest: r.key.dates.earliest, likely: r.key.dates.likely });

describe('the plan as it is, and the four fixture scenarios (section 14.4)', () => {
  it('reads Go-live as step 3c does: 26 September 2027 if the rest goes to plan, 8 December 2027 at the pace so far', async () => {
    const { result } = await layla().whatIf.get.query({ projectId: P, id: null });
    expect(result.key).toMatchObject({ name: 'Go-live', contract: '2027-08-31', source: 'Clause 4.4', dates: { earliest: '2027-09-26', likely: '2027-12-08' } });
  });

  it('counts the same contract dates after their day as Health does, the missed and the expected together', async () => {
    const compared = await layla().whatIf.get.query({ projectId: P, id: null });
    const after = compared.result.milestones.filter((m) => !m.done && m.dates.earliest > m.deadline);
    const checks = (await layla().status.health.query({ projectId: P })).rings.find((r) => r.domain === 'schedule')!.checks;
    const count = (key: string) => checks.find((c) => c.key === key)!.count;
    expect([after.filter((m) => m.deadline < compared.result.today).length, after.filter((m) => m.deadline >= compared.result.today).length]).toEqual([1, 5]);
    expect([count('dates_missed'), count('dates_expected_missed')]).toEqual([1, 5]);
  });

  it('says why no payment could be worked out while the fee is not confirmed, and what could not be compared once it is', async () => {
    expect(beforeTheFee.money).toMatchObject({ payments: [], unread: { payments: 'fee', instalments: [], penalties: 'fee' } });
    const { result } = await layla().whatIf.get.query({ projectId: P, id: null });
    expect(result.money.unread).toEqual({ payments: null, instalments: ['Signature', 'Acceptance of the solution design document', 'End of the warranty period'], penalties: null });
  });

  it('changes nothing in the plan while scenarios are kept and worked out (gate item 8)', async () => {
    const before = await fingerprint();
    for (const key of Object.keys(scenarios) as WhatIfKey[]) {
      const s = scenarios[key];
      ids[key] = (await layla().whatIf.save.mutate({ projectId: P, id: null, version: null, name: s.name, changes: s.changes, base: 'plan' })).id;
      await layla().whatIf.get.query({ projectId: P, id: ids[key] });
    }
    await layla().whatIf.compare.query({ projectId: P, ids: [ids.hosting, ids.overlap, ids.holidays] });
    expect(await fingerprint()).toBe(before);
    expect((await layla().whatIf.list.query({ projectId: P })).scenarios.map((s) => [s.name, s.stale])).toEqual(Object.values(WHAT_IF_NAMES).map((n) => [n, false]));
  });

  it('works out "Hosting approved seven weeks late": Production environment ready waits for the approval, and Go-live does not move', async () => {
    const { result: r } = await layla().whatIf.get.query({ projectId: P, id: ids.hosting });
    expect(d(r)).toEqual({ earliest: '2027-09-26', likely: '2027-12-08' });
    expect(r.headline).toEqual({ date: '2027-09-26', asIs: '2027-09-26' });
    expect(r.milestones.map((m) => [m.name, m.deadline, m.source, m.dates.earliest, m.dates.likely])).toEqual([
      ['Solution design accepted', '2027-03-07', 'Annex B, M2', '2027-04-04', '2027-04-13'],
      ['Integration complete', '2027-04-30', 'Annex B, M3', '2027-05-30', '2027-06-29'],
      // A date the contract sets, though its work takes days: it was left out while only milestones were read.
      ['Production environment ready', '2027-05-13', 'Annex B, B.5', '2027-06-13', '2027-07-18'],
      ['Release for user acceptance testing', '2027-06-15', 'Clause 4.3', '2027-07-11', '2027-08-25'],
      ['User acceptance testing complete', '2027-08-03', 'Annex B, M5', '2027-08-29', '2027-11-01'],
      ['Go-live', '2027-08-31', 'Clause 4.4', '2027-09-26', '2027-12-08'],
    ]);
    const production = r.tasks.find((t) => t.name === 'Production environment ready')!;
    expect([production.start, production.asIsStart]).toEqual(['2027-05-03', '2027-04-19']);
    expect(r.moves.registers.map((x) => [x.title, x.start, x.asIsStart])).toEqual([['The client’s written approval of the hosting company.', '2027-05-03', '2027-04-19']]);
    expect(r.money.payments).toEqual([]);
    expect([r.commitments.late.length, r.commitments.asIsLate]).toEqual([24, 24]);
  });

  it('works out "Start the build while the design is reviewed": Go-live on the contract date, and two instalments earlier', async () => {
    const { result: r } = await layla().whatIf.get.query({ projectId: P, id: ids.overlap });
    expect(d(r)).toEqual({ earliest: '2027-08-31', likely: '2027-11-03' });
    expect(r.headline).toEqual({ date: '2027-08-31', asIs: '2027-09-26' });
    expect(r.commitments.backOnDates.map((c) => c.name)).toEqual(['Release for user acceptance testing', 'User acceptance testing complete', 'Go-live']);
    // Clause 8.3: within 45 days of the invoice's receipt.
    expect(r.money.payments.map((p) => [p.label, p.amountMinor, p.clause, p.on.earliest, p.dueOn!.earliest, p.asIs.earliest])).toEqual([
      ['Acceptance of the release for user acceptance testing', '144000000', '8.2', '2027-06-15', '2027-07-30', '2027-07-11'],
      ['Go-live', '144000000', '8.2', '2027-08-31', '2027-10-15', '2027-09-26'],
    ]);
  });

  it('works out "Holidays from 16 to 20 May 2027" and "Move Build secure messaging to after go-live"', async () => {
    const holidays = (await layla().whatIf.get.query({ projectId: P, id: ids.holidays })).result;
    expect(d(holidays)).toEqual({ earliest: '2027-10-03', likely: '2027-12-15' });
    expect(holidays.headline).toEqual({ date: '2027-10-03', asIs: '2027-09-26' });
    expect(holidays.money.payments.map((p) => [p.milestone, p.on.earliest, p.dueOn!.earliest])).toEqual([
      ['Release for user acceptance testing', '2027-07-18', '2027-09-01'],
      ['Go-live', '2027-10-03', '2027-11-17'],
    ]);
    const messaging = (await layla().whatIf.get.query({ projectId: P, id: ids.messaging })).result;
    expect(d(messaging)).toEqual({ earliest: '2027-09-26', likely: '2027-12-08' });
    expect(messaging.tasks.find((t) => t.name === 'Production environment ready')!.finish).toBe('2027-05-30');
  });

  it('gives the same result in the app as on the server for each, and for the live slider (section 6.5)', async () => {
    const { plan } = await layla().whatIf.get.query({ projectId: P, id: null });
    const slider: WhatIfChange[] = [{ kind: 'duration', taskId: planId('review'), days: 15 }];
    for (const changes of [...Object.values(scenarios).map((s) => s.changes as WhatIfChange[]), slider]) {
      for (const base of ['plan', 'pace'] as const) {
        expect(workOutScenario(plan, changes, base)).toEqual(await layla().whatIf.workOut.query({ projectId: P, changes, base }));
      }
    }
  });

  it('compares up to three, naming the first to finish and the one keeping most commitments; a fourth is refused', async () => {
    const c = await layla().whatIf.compare.query({ projectId: P, ids: [ids.hosting, ids.overlap, ids.holidays] });
    expect(c.scenarios.map((s) => s.scenario.name)).toEqual([WHAT_IF_NAMES.hosting, WHAT_IF_NAMES.overlap, WHAT_IF_NAMES.holidays]);
    expect(c.facts.first?.id).toBe(ids.overlap);
    expect(await refused(() => layla().whatIf.compare.query({ projectId: P, ids: [ids.hosting, ids.overlap, ids.holidays, ids.messaging] }))).toBe('compareThree');
  });
});

describe('every kept change’s dates, on both bases, in one answer', () => {
  it('gives the plan as it is and each change its dates, counts and moved tasks, the same as its own page does', async () => {
    const all = await layla().whatIf.dates.query({ projectId: P });
    expect([all.paced, all.planAsIs.key.dates, all.planAsIs.missed, all.planAsIs.late, all.planAsIs.moved]).toEqual([true, { earliest: '2027-09-26', likely: '2027-12-08' }, { plan: 6, pace: 6 }, { plan: 24, pace: 24 }, []]);
    const of = (key: WhatIfKey) => all.kept.find((k) => k.id === ids[key])!;
    const read = (key: WhatIfKey) => [of(key).dates.key.dates.earliest, of(key).dates.key.dates.likely, of(key).dates.missed.plan, of(key).dates.late.plan, of(key).dates.moved.length, of(key).dates.deferred.length];
    expect(read('overlap')).toEqual(['2027-08-31', '2027-11-03', 3, 21, 14, 0]);
    expect(read('holidays')).toEqual(['2027-10-03', '2027-12-15', 6, 24, 17, 0]);
    expect(read('hosting')).toEqual(['2027-09-26', '2027-12-08', 6, 24, 1, 0]);
    expect(read('messaging')).toEqual(['2027-09-26', '2027-12-08', 6, 23, 0, 1]);
    expect([all.applied, all.limit, all.finished]).toEqual([[], 10, false]);
    // Back on their dates only if the rest goes to plan: at the pace so far each still lands late.
    expect([of('overlap').dates.backOnDates.plan.map((c) => c.name).sort(), of('overlap').dates.backOnDates.pace]).toEqual([['Go-live', 'Release for user acceptance testing', 'User acceptance testing complete'], []]);
    for (const key of Object.keys(scenarios) as WhatIfKey[]) {
      const { result } = await layla().whatIf.get.query({ projectId: P, id: ids[key] });
      expect(of(key).dates.milestones).toEqual(result.milestones);
      expect(of(key).dates.late.plan).toBe(result.commitments.late.length);
    }
  });

  it('starts the build once the design is this share done, counted from today: half of it is done, and the rest is due by 21 March', async () => {
    const start = async (percent: number) => {
      const r = await layla().whatIf.workOut.query({ projectId: P, base: 'plan', changes: [{ ...(scenarios.overlap.changes[0] as Extract<WhatIfChange, { kind: 'overlap' }>), percent }] });
      return [r.tasks.find((t) => t.name === 'Build appointment booking')!.start, r.key.dates.earliest, r.key.dates.likely];
    };
    expect(await start(50)).toEqual(['2027-03-10', '2027-08-31', '2027-11-03']);
    expect(await start(60)).toEqual(['2027-03-14', '2027-09-02', '2027-11-08']);
    expect(await start(90)).toEqual(['2027-03-21', '2027-09-09', '2027-11-17']);
    expect(await start(100)).toEqual(['2027-03-22', '2027-09-12', '2027-11-18']);
  });
});

describe('penalties, read both ways (gate item 12)', () => {
  it('asks once which date the penalty counts from, then reads both figures at the likely and earliest dates', async () => {
    // Holding the approval moves no milestone owed to Qamar Health Cluster, so nothing is asked; the days off move Go-live.
    expect((await layla().whatIf.get.query({ projectId: P, id: ids.hosting })).result.money.penalties[0]!.ask).toBe(false);
    const { result } = await layla().whatIf.get.query({ projectId: P, id: ids.holidays });
    const [penalty] = result.money.penalties;
    expect(penalty).toMatchObject({ ask: true, anchor: null, rateMinor: '2400000', capMinor: '48000000', rateClause: '9.1', capClause: '9.2' });
    await layla().whatIf.setPenaltyAnchor.mutate({ projectId: P, penaltyId: penalty!.penaltyId, taskId: planId('m6') });
    const { result: plan } = await layla().whatIf.get.query({ projectId: P, id: null });
    expect(plan.money.penalties[0]).toMatchObject({
      ask: false,
      anchor: { name: 'Go-live', deadline: '2027-08-31' },
      readings: {
        likely: { at: '2027-12-08', daysLate: 99, fullWeeks: 14, fullMinor: '33600000', partMinor: '36000000' },
        earliest: { at: '2027-09-26', daysLate: 26, fullMinor: '7200000', partMinor: '9600000' },
      },
    });
  });
});

describe('applying, and undo (gate item 11)', () => {
  it('applies the overlap as one change, and undo puts every task back', async () => {
    const before = await fingerprint();
    expect(await layla().whatIf.applyToSchedule.mutate({ projectId: P, id: ids.overlap, version: await versionOf(ids.overlap) })).toEqual({ ok: true, tasks: 0 });
    const link = (await l.owner.query('select p.name as p, l.type, l.lag, l.lag_unit from task_link l join plan_task p on p.id = l.predecessor_id where l.successor_id = $1', [planId('booking')])).rows;
    expect(link).toEqual([{ p: 'UX design and clickable prototype', type: 'SS', lag: 50, lag_unit: '%' }]);
    // Applied, it reads as it was applied: the result worked out on the plan just before, never again against the plan it changed.
    const applied = await layla().whatIf.get.query({ projectId: P, id: ids.overlap });
    expect(applied.applied?.result.headline).toEqual({ date: '2027-08-31', asIs: '2027-09-26' });
    expect(applied.result.headline?.date).toBe(applied.result.headline?.asIs);
    expect(applied.applied?.names.schedule.links).toEqual([{ id: (scenarios.overlap.changes[0] as { linkId: string }).linkId, predecessorId: planId('m2'), successorId: planId('booking') }]);
    expect(applied.applied?.names.schedule.tasks.map((t) => t.name).sort()).toEqual(['Build appointment booking', 'Solution design accepted', 'UX design and clickable prototype']);
    expect((await layla().whatIf.list.query({ projectId: P })).scenarios.find((x) => x.id === ids.overlap)?.headline).toEqual({ date: '2027-08-31', asIs: '2027-09-26' });
    expect(await refused(() => layla().whatIf.compare.query({ projectId: P, ids: [ids.overlap] }))).toBeNull();
    expect((await layla().whatIf.compare.query({ projectId: P, ids: [ids.overlap] })).scenarios[0]!.result.headline).toEqual({ date: '2027-08-31', asIs: '2027-09-26' });
    expect(await layla().whatIf.undo.mutate({ projectId: P, id: ids.overlap })).toEqual({ ok: true });
    expect((await layla().whatIf.get.query({ projectId: P, id: ids.overlap })).applied).toBeNull();
    const back = (await l.owner.query('select p.name as p, l.type from task_link l join plan_task p on p.id = l.predecessor_id where l.successor_id = $1', [planId('booking')])).rows;
    expect(back).toEqual([{ p: 'Solution design accepted', type: 'FS' }]);
    // The versions moved, so the fingerprint is a new one; every scheduling field is as it was.
    expect(await fingerprint()).toBe(before);
  });

  it('is refused whole when Hana Aziz changed Build appointment booking since it was worked out', async () => {
    const id = (await layla().whatIf.save.mutate({ projectId: P, id: ids.overlap, version: (await layla().whatIf.get.query({ projectId: P, id: ids.overlap })).scenario!.version, name: WHAT_IF_NAMES.overlap, changes: scenarios.overlap.changes, base: 'plan' })).id;
    const booking = (await l.api('hana').plan.get.query({ projectId: P })).tasks.find((t) => t.name === 'Build appointment booking')!;
    await l.api('hana').plan.updateTask.mutate({ taskId: booking.id, version: booking.version, duration: 32 });
    expect(await layla().whatIf.applyToSchedule.mutate({ projectId: P, id, version: await versionOf(id) })).toEqual({
      ok: false,
      changed: [{ taskId: booking.id, name: 'Build appointment booking', by: 'Hana Aziz' }],
    });
  });

  it('never applies a change of scope: moving work after go-live has nothing for the Schedule', async () => {
    expect(await refused(async () => layla().whatIf.applyToSchedule.mutate({ projectId: P, id: ids.messaging, version: await versionOf(ids.messaging) }))).toBe('nothingToApply');
  });

  it('is refused whole, naming what changed, when a change can no longer be applied: a task it lengthens is deleted', async () => {
    const tasks = (await l.api('layla').plan.get.query({ projectId: P })).tasks;
    const handbook = tasks.find((t) => t.name === 'Write the operations handbook')!;
    const envs = tasks.find((t) => t.name === 'Set up development and test environments')!;
    const changes: WhatIfChange[] = [
      { kind: 'duration', taskId: envs.id, days: 25 },
      { kind: 'duration', taskId: handbook.id, days: 12 },
    ];
    const made = await layla().whatIf.save.mutate({ projectId: P, id: null, version: null, name: 'Two tasks longer', changes, base: 'plan' });
    await l.api('hana').plan.deleteTasks.mutate({ projectId: P, tasks: [{ taskId: handbook.id, version: handbook.version }] });
    const before = (await l.owner.query<{ duration: number }>('select duration from plan_task where id = $1', [envs.id])).rows[0]!.duration;
    expect(await layla().whatIf.applyToSchedule.mutate({ projectId: P, id: made.id, version: made.version })).toEqual({
      ok: false,
      changed: [{ taskId: handbook.id, name: null, by: null, reason: 'gone' }],
    });
    // Nothing was written: the task that is still there keeps its duration.
    expect((await l.owner.query<{ duration: number }>('select duration from plan_task where id = $1', [envs.id])).rows[0]!.duration).toBe(before);
    await layla().whatIf.remove.mutate({ projectId: P, id: made.id });
  });

  it('applies only the version the manager previewed: a save since refuses it', async () => {
    const made = await layla().whatIf.save.mutate({ projectId: P, id: null, version: null, name: 'Saved over', changes: scenarios.hosting.changes, base: 'plan' });
    const again = await layla().whatIf.save.mutate({ projectId: P, id: made.id, version: made.version, name: 'Saved over', changes: scenarios.overlap.changes, base: 'plan' });
    expect(await refused(() => layla().whatIf.applyToSchedule.mutate({ projectId: P, id: made.id, version: made.version }))).toBe('changedElsewhere');
    expect(again.version).toBe(made.version + 1);
    await layla().whatIf.remove.mutate({ projectId: P, id: made.id });
  });
});

describe('at most 10 scenarios not applied (section 6.1)', () => {
  it('counts no applied scenario, refuses an eleventh, and removes an applied one with its change kept in the Schedule', async () => {
    const tasks = (await l.api('layla').plan.get.query({ projectId: P })).tasks;
    const envs = tasks.find((t) => t.name === 'Set up development and test environments')!;
    const listed = async () => (await layla().whatIf.list.query({ projectId: P })).scenarios.filter((s) => s.state !== 'applied').length;
    const made: string[] = [];
    while ((await listed()) < 10) made.push((await layla().whatIf.save.mutate({ projectId: P, id: null, version: null, name: `Option ${made.length + 1}`, changes: [], base: 'plan' })).id);
    expect(await refused(() => layla().whatIf.save.mutate({ projectId: P, id: null, version: null, name: 'Eleventh', changes: [], base: 'plan' }))).toBe('tooMany');
    // Applying one makes room: an applied scenario does not count.
    const longer = (await layla().whatIf.list.query({ projectId: P })).scenarios.find((s) => s.state === 'draft' && s.name.startsWith('Option'))!;
    await layla().whatIf.save.mutate({ projectId: P, id: longer.id, version: longer.version, name: 'Longer environments', changes: [{ kind: 'duration', taskId: envs.id, days: envs.duration + 2 }], base: 'plan' });
    expect(await layla().whatIf.applyToSchedule.mutate({ projectId: P, id: longer.id, version: longer.version + 1 })).toEqual({ ok: true, tasks: 1 });
    const list = await layla().whatIf.list.query({ projectId: P });
    expect([list.kept, list.limit]).toEqual([9, 10]);
    const eleventh = await layla().whatIf.save.mutate({ projectId: P, id: null, version: null, name: 'Eleventh', changes: [], base: 'plan' });
    // The applied one is removed from the list; what it wrote stays in the Schedule.
    await layla().whatIf.remove.mutate({ projectId: P, id: longer.id });
    expect((await layla().whatIf.list.query({ projectId: P })).scenarios.some((s) => s.id === longer.id)).toBe(false);
    expect((await l.owner.query<{ duration: number }>('select duration from plan_task where id = $1', [envs.id])).rows[0]!.duration).toBe(envs.duration + 2);
    for (const id of [...made.filter((x) => x !== longer.id), eleventh.id]) await layla().whatIf.remove.mutate({ projectId: P, id });
  });
});

describe('the contract as its newest reading has it', () => {
  const said = async () => {
    const { money, moves } = (await layla().whatIf.get.query({ projectId: P, id: ids.holidays })).result;
    return {
      payments: money.payments.map((p) => [p.label, p.amountMinor, p.dueOn?.earliest]),
      unread: money.unread,
      penalties: money.penalties.map((p) => [p.anchor?.name, p.rateMinor]),
      duties: moves.duties.map((x) => [x.label, x.clause, x.on]),
    };
  };
  let before: Awaited<ReturnType<typeof said>>;
  let release: Awaited<ReturnType<typeof confirmProposed>>;

  it('counts every payment, penalty and duty once after a second reading, and still knows what the penalty counts from', async () => {
    // Two duties dated from the plan: test data before testing starts, and the production release with the work that ends in it.
    await confirmProposed(l, 'hana', (await fact(l, 'obligation', 'anonymised test data')).id, { anchor: { kind: 'task_start', taskId: planId('uat') } });
    const dated = { mode: 'once', every: null, firstOn: null, event: null, anchor: { kind: 'task_finish', taskId: planId('cutover') }, offset: { n: 0, unit: 'calendar_days', direction: 'after' } } as const;
    release = await confirmProposed(l, 'layla', (await fact(l, 'deliverable', 'Production release')).id, { label: 'Production release', ...dated });
    before = await said();
    expect(before.payments.length).toBeGreaterThan(0);
    expect(before.payments.every(([, , due]) => due)).toBe(true);
    expect(before.penalties).toEqual([['Go-live', '2400000']]);
    expect(before.duties.map(([, clause]) => clause)).toContain('5.3');
    expect(before.duties.map(([label]) => label)).toContain('Production release');
    await layla().reading.start.mutate({ projectId: P });
    await l.built.worker.drain();
    expect(await said()).toEqual(before);
  });

  it('leaves out a payment and a duty that the newest reading no longer has, and a rule that was stopped', async () => {
    const label = before.payments[0]![0] as string;
    const [payment, duty] = [await instalment(l, label), await fact(l, 'obligation', 'anonymised test data')];
    for (const f of [payment, duty]) await layla().reading.review.mutate({ action: 'reject', itemId: f.id, version: f.version, reason: 'not_relevant' });
    const now = await said();
    expect(now.payments.map(([l]) => l)).not.toContain(label);
    expect(now.payments).toHaveLength(before.payments.length - 1);
    expect(now.duties.map(([, clause]) => clause)).not.toContain('5.3');
    expect(now.duties.map(([label]) => label)).toContain('Production release');
    await layla().dates.stop.mutate({ id: release.id, version: release.version });
    expect((await said()).duties.map(([label]) => label)).not.toContain('Production release');
  });
});

describe('who may use it (gate item 13)', () => {
  const others = WHO.filter((w): w is Exclude<Who, 'layla' | 'hana'> => w !== 'layla' && w !== 'hana');
  it.each(others)('%s is refused every route', async (who) => {
    const api = l.api(who);
    const id = ids.hosting;
    const calls: (() => Promise<unknown>)[] = [
      () => api.whatIf.list.query({ projectId: P }),
      () => api.whatIf.dates.query({ projectId: P }),
      () => api.whatIf.get.query({ projectId: P, id: null }),
      () => api.whatIf.get.query({ projectId: P, id }),
      () => api.whatIf.workOut.query({ projectId: P, changes: [], base: 'plan' }),
      () => api.whatIf.save.mutate({ projectId: P, id: null, version: null, name: 'Mine', changes: [], base: 'plan' }),
      () => api.whatIf.compare.query({ projectId: P, ids: [id] }),
      () => api.whatIf.applyToSchedule.mutate({ projectId: P, id, version: 1 }),
      () => api.whatIf.undo.mutate({ projectId: P, id }),
      () => api.whatIf.remove.mutate({ projectId: P, id }),
      () => api.whatIf.setPenaltyAnchor.mutate({ projectId: P, penaltyId: id, taskId: planId('m6') }),
    ];
    for (const call of calls) expect(await refused(call)).toBe('notAllowed');
  });

  it('Hana Aziz, the co-manager, reads and works out scenarios as Layla does', async () => {
    expect((await l.api('hana').whatIf.list.query({ projectId: P })).scenarios).toHaveLength(4);
  });
});
