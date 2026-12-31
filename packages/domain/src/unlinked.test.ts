import { createCalendar, moveUnfinishedWork, SAUDI_WEEK } from '@almodeer/schedule';
import { describe, expect, it } from 'vitest';
import { likelySchedule, type AgileEvidence } from './agile/likelySchedule';
import { finishOf, milestoneDates } from './finish';
import { finishForecast, leadingPlanOf, moveInputOf, unlinkedAmong, type ScheduleEvidence, type ScheduleTaskEvidence } from './forecast';
import { contractDates, firstStatuses, foreseeStatus, projectStatus, type StatusEvidence, type StatusInput, type StoredStatus } from './status';
import { wadiGhaim, WG_FINISH, WG_TODAY } from './test/wadiGhaim';
import { compareFacts, workOutScenario, type WhatIfChange, type WhatIfPlan } from './whatIf';
import { brings, changeDates, whyStays } from './whatIfDates';

const TODAY = '2027-03-10';
const DUE = '2027-09-30';

const task = (id: string, duration: number, extra: Partial<ScheduleTaskEvidence> = {}): ScheduleTaskEvidence => ({
  id,
  parentId: null,
  position: 0,
  name: id,
  duration,
  mode: 'auto',
  manualStart: null,
  constraintType: 'ASAP',
  constraintDate: null,
  deadline: null,
  deadlineSource: null,
  altDeadline: null,
  altDeadlineSource: null,
  percentComplete: 0,
  status: 'not_started',
  owedToParty: false,
  ...extra,
});
const fs = (predecessorId: string, successorId: string) => ({ id: `${predecessorId}>${successorId}`, predecessorId, successorId, type: 'FS' as const, lag: 0, lagUnit: 'd' as const });

const SERVICE = task('service', 0, { name: 'Service in use', deadline: DUE, deadlineSource: 'Clause 4' });
const LONG = [60, 70, 60];

/** The design, the search and the training, one after another from 1 March, and the service in use, due in the contract on 30 September. */
function plan(long: readonly number[] = LONG, over: { more?: ScheduleTaskEvidence[]; links?: [string, string][]; done?: string[]; service?: Partial<ScheduleTaskEvidence> } = {}): ScheduleEvidence {
  const work = ['design', 'search', 'training'].slice(0, long.length).map((id, i) => task(id, long[i]!, over.done?.includes(id) ? { status: 'done', percentComplete: 100 } : {}));
  const links = long.length === 3 ? [fs('design', 'search'), fs('search', 'training')] : [];
  return {
    startsOn: '2027-03-01',
    finishesOn: DUE,
    calendar: { workingWeekdays: SAUDI_WEEK, holidays: [] },
    tasks: [{ ...SERVICE, ...over.service }, ...work, ...(over.more ?? [])],
    links: [...links, ...(over.links ?? []).map(([a, b]) => fs(a, b))],
    baseline: null,
  };
}

const evidence = (schedule: ScheduleEvidence, over: Partial<StatusEvidence> = {}): StatusEvidence => ({ schedule, accepted: [], duties: [], payments: [], budget: null, confidence: [], ...over });
const caseOf = (schedule: ScheduleEvidence) => finishForecast(schedule, TODAY).case;

describe('a go-live that no work leads to', () => {
  it('has no day of its own, whether the work ends before the contract’s date or after it', () => {
    for (const [long, ends] of [
      [[10, 15, 20], '2027-05-11'],
      [LONG, '2027-11-30'],
    ] as const) {
      const f = finishForecast(plan(long), TODAY);
      expect(f).toMatchObject({ case: 'unlinked', key: { taskId: 'service' }, contract: { date: DUE }, earliest: null, likely: null, latest: null, finish: null, against: null, pace: null, remaining: null, needed: null, oneDate: false });
      expect(f.unlinked).toEqual({ workEnds: ends, work: true });
      const finish = finishOf(f);
      expect(finish).toMatchObject({ contract: { date: DUE }, restToPlan: null, atPace: null, noDate: 'unlinked', unlinked: { workEnds: ends, work: true } });
      const dates = milestoneDates({ done: false, doneOn: null, due: DUE, source: 'Clause 4', other: null, moved: DUE, release: null, finish }, TODAY);
      expect([dates.restToPlan, dates.atPace, dates.late, dates.after]).toEqual([null, null, false, false]);
    }
  });

  it('is forecast again once the last of the work leads to it', () => {
    expect(finishForecast(plan([10, 15, 20], { links: [['training', 'service']] }), TODAY)).toMatchObject({ case: 'no_baseline', earliest: '2027-05-11', against: { side: 'before' } });
    const late = finishForecast(plan(LONG, { links: [['training', 'service']] }), TODAY);
    expect(late).toMatchObject({ case: 'no_baseline', earliest: '2027-11-30', against: { side: 'after', days: 61 } });
    expect(late).not.toHaveProperty('unlinked');
  });

  it('is the same while the plan holds milestones alone, with no work to end', () => {
    const alone = finishForecast(plan([], { more: [task('kickoff', 0, { deadline: '2027-04-01', deadlineSource: 'Clause 2' })], links: [['kickoff', 'service']] }), TODAY);
    expect(alone).toMatchObject({ case: 'unlinked', earliest: null, unlinked: { workEnds: null, work: false } });
    expect(projectStatus({ day: TODAY, evidence: evidence(plan([], { more: [task('kickoff', 0)] })), previous: null }).noStatus).toBe('unlinked');
  });

  it('counts the work that comes through another milestone, and no chain of milestones alone', () => {
    const through = { more: [task('ready', 0)] };
    expect(caseOf(plan(LONG, { ...through, links: [['ready', 'service']] }))).toBe('unlinked');
    expect(caseOf(plan(LONG, { ...through, links: [['training', 'ready'], ['ready', 'service']] }))).toBe('no_baseline');
  });

  it('is not led to by a link to or from a phase, which the Schedule leaves out', () => {
    const phases = { more: [task('build', 0), task('page', 5, { parentId: 'build' }), task('launch', 0)], service: { parentId: 'launch' } };
    expect(caseOf(plan(LONG, { ...phases, links: [['build', 'service']] }))).toBe('unlinked');
    expect(caseOf(plan(LONG, { ...phases, links: [['training', 'launch']] }))).toBe('unlinked');
    expect(caseOf(plan(LONG, { ...phases, links: [['page', 'service']] }))).toBe('no_baseline');
  });

  it('is left alone where some work leads to it and other work ends later, as a warranty does', () => {
    const f = finishForecast(plan([10, 15, 20], { more: [task('warranty', 200)], links: [['search', 'service'], ['service', 'warranty']] }), TODAY);
    expect(f).toMatchObject({ case: 'no_baseline', key: { taskId: 'service' } });
    expect(f.earliest! < DUE).toBe(true);
  });

  it('says nothing once it is done or delivered, or once all the work there was is done', () => {
    const all = ['design', 'search', 'training'];
    expect(caseOf(plan(LONG, { service: { status: 'done', percentComplete: 100, finishedOn: '2027-03-08' } }))).toBe('finished');
    expect(finishForecast(plan(LONG, { service: { deliveredOn: '2027-03-08', deliveredTo: 'client' } }), TODAY).delivered).toMatchObject({ on: '2027-03-08' });
    expect(caseOf(plan([1, 1, 1], { done: all }))).not.toBe('unlinked');
    expect(caseOf(plan([1, 1, 1], { done: ['design', 'search'] }))).toBe('unlinked');
  });
});

describe('a milestone of the contract that no work leads to, go-live or not', () => {
  const MIDDLE = task('ready', 0, { name: 'Ready to test', deadline: '2027-06-30', deadlineSource: 'Clause 3' });
  /** Go-live waits for the training here, and the milestone before it for what each case gives it. */
  const middle = (links: [string, string][] = [], over: Partial<ScheduleTaskEvidence> = {}, done: string[] = []) => plan(LONG, { more: [{ ...MIDDLE, ...over }], links: [['training', 'service'], ...links], done });
  const expected = (schedule: ScheduleEvidence, agile?: AgileEvidence) => {
    const forecast = finishForecast(schedule, TODAY);
    return Object.fromEntries(contractDates({ schedule, accepted: [], ...(agile ? { agile } : {}) }, forecast, moveUnfinishedWork(moveInputOf(schedule, TODAY))).map((d) => [d.taskId, d.expected]));
  };

  it('is expected on no day, whatever go-live has', () => {
    expect(expected(middle())).toEqual({ ready: null, service: '2027-11-30' });
    expect(expected(middle([['search', 'ready']]))).toEqual({ ready: expect.stringMatching(/^2027-/), service: '2027-11-30' });
    // A link from the phase it stands under, or from another milestone alone, brings it nothing.
    expect(expected(plan(LONG, { more: [MIDDLE, task('kickoff', 0)], links: [['kickoff', 'ready']] }))).toEqual({ ready: null, service: null });
  });

  it('keeps its own day while it waits for nothing and the contract sets no date for it', () => {
    expect(unlinkedAmong(['ready', 'service'], middle(), middle())).toEqual(new Set(['ready']));
    expect(expected(middle([], { deadline: null, deadlineSource: null }))).toEqual({ service: '2027-11-30' });
  });

  it('is left alone once it is met or delivered, and once all the work there was is done', () => {
    const on = expected(middle([], { status: 'done', percentComplete: 100, finishedOn: '2027-03-08' }));
    expect(on.ready).not.toBeNull();
    expect(expected(middle([], { deliveredOn: '2027-03-08', deliveredTo: 'client' })).ready).not.toBeNull();
    expect(expected(middle([], {}, ['design', 'search', 'training'])).ready).not.toBeNull();
  });

  it('is led to by the work of a sprint, and by no row that the Schedule leaves out', () => {
    const agile = { phases: [{ id: 'build' }], items: [{ id: 'form' }], releases: [{ milestoneId: 'shown' }] } as unknown as AgileEvidence;
    const rows = [task('build', 20), task('inside', 3, { parentId: 'build' }), task('form', 0), task('shown', 0, { deadline: '2027-05-31', deadlineSource: 'Clause 5' })];
    const of = (from: string) => plan(LONG, { more: [MIDDLE, ...rows], links: [[from, 'ready']] });
    const among = (from: string) => unlinkedAmong(['ready', 'shown'], of(from), leadingPlanOf(of(from), agile));
    expect(among('build')).toEqual(new Set());
    expect(among('inside')).toEqual(new Set(['ready']));
    expect(among('form')).toEqual(new Set(['ready']));
    expect(among('shown')).toEqual(new Set());
  });

  it('is no reason for the status, and has no day and no word of being on time', () => {
    const alone = projectStatus({ day: TODAY, evidence: evidence(middle()), previous: null });
    const led = projectStatus({ day: TODAY, evidence: evidence(middle([['design', 'ready']])), previous: null });
    expect([alone.status, alone.noStatus, alone.reasons]).toEqual([led.status, led.noStatus, led.reasons]);
    const dates = milestoneDates({ done: false, doneOn: null, due: '2027-06-30', source: 'Clause 3', other: null, moved: '2027-06-30', unlinked: true, release: null, finish: null }, TODAY);
    expect(dates).toMatchObject({ unlinked: true, restToPlan: null, atPace: null, late: false, after: false });
    // Its own date still counts once it has passed.
    expect(milestoneDates({ done: false, doneOn: null, due: '2027-03-09', source: 'Clause 3', other: null, moved: '2027-03-09', unlinked: true, release: null, finish: null }, TODAY)).toMatchObject({ late: true, unlinked: true });
  });
});

describe('the status while no work leads to go-live', () => {
  const read = (schedule: ScheduleEvidence, previous: StatusInput['previous'] = null, over: Partial<StatusEvidence> = {}, day = TODAY) => projectStatus({ day, evidence: evidence(schedule, over), previous });
  /** A snapshot as the server reads it again, recorded on a day before. */
  const recorded = (stored: StoredStatus, day = '2027-03-08'): StatusInput['previous'] => ({
    stored,
    first: firstStatuses([{ day, ...stored, building: stored.reasons.some((r) => !r.counting) }], createCalendar({ workingWeekdays: SAUDI_WEEK }))[0]!,
  });

  it('is none yet, and "On track" or worse once the work leads to it', () => {
    expect(read(plan())).toMatchObject({ status: 'on_track', noStatus: 'unlinked', reasons: [], building: [] });
    expect(read(plan([10, 15, 20], { links: [['training', 'service']] }))).toMatchObject({ status: 'on_track', noStatus: null });
    // Linked, the likely finish after the contract date begins to hold, and counts after ten working days.
    expect(read(plan(LONG, { links: [['training', 'service']] })).building).toEqual([expect.objectContaining({ key: 'likely_after_contract', likely: '2027-11-30' })]);
  });

  it('keeps a reason that stands without go-live’s date, and its word', () => {
    const owed = { payments: [{ id: 'p1', label: 'Payment request 1', amountMinor: '100', dueOn: '2027-03-02', paid: false }] };
    expect(read(plan(), null, owed)).toMatchObject({ status: 'at_risk', noStatus: null, reasons: [{ key: 'payment_overdue' }] });
    expect(read(plan(), null, {}, '2027-10-03')).toMatchObject({ status: 'off_track', noStatus: null, reasons: [{ key: 'key_date_missed' }] });
  });

  it('leaves the contract’s date without a day it is expected on', () => {
    const r = projectStatus({ day: TODAY, evidence: evidence(plan()), previous: null });
    expect(contractDates(evidence(plan()), r.forecast, moveUnfinishedWork(moveInputOf(plan(), TODAY)))).toEqual([expect.objectContaining({ taskId: 'service', due: DUE, expected: null })]);
  });

  /** A snapshot stored before a go-live that no work leads to was told apart: on track, with the date the plan put it on. */
  const stored: StoredStatus = { ruleVersion: 1, status: 'on_track', since: '2027-03-01', finish: { earliest: DUE, likely: null, latest: null }, reasons: [] };

  it('is read on a snapshot from before as no status yet, and no day of the past changes', () => {
    const [before, next] = [recorded(stored)!, read(plan(), recorded(stored))];
    expect(next).toMatchObject({ status: 'on_track', since: '2027-03-01', noStatus: 'unlinked' });
    expect(next.stored).toEqual({ ...stored, ruleVersion: next.ruleVersion, finish: { earliest: null, likely: null, latest: null } });
    expect([before.first.none, next.first.none]).toEqual([false, true]);
  });

  it('keeps a likely finish after the contract that was counting, without a date, until it clears in its own time', () => {
    const counting: StoredStatus = { ...stored, status: 'off_track', since: '2027-03-08', finish: { earliest: '2027-11-30', likely: null, latest: null }, reasons: [{ key: 'likely_after_contract', counting: true, count: 1, since: '2027-03-08', firstOn: '2027-02-22', absentSince: null }] };
    const first = read(plan(), recorded(counting));
    expect(first).toMatchObject({ status: 'off_track', noStatus: null, reasons: [{ key: 'likely_after_contract', likely: null, unlinked: true, back: { since: TODAY } }] });
    const clears = first.reasons[0]!.key === 'likely_after_contract' ? first.reasons[0]!.back!.clearsOn : '';
    expect(read(plan(), first, {}, clears)).toMatchObject({ status: 'on_track', noStatus: 'unlinked' });
    // The warning of the days ahead calls no status none "better".
    expect(foreseeStatus({ day: TODAY, evidence: evidence(plan()), previous: recorded(counting) }).better).toBeNull();
  });
});

describe('in Sprints', () => {
  const e = wadiGhaim('demo').evidenceOn(WG_TODAY);
  const backlog = (delivers: string | null) => {
    const schedule: ScheduleEvidence = {
      ...e.schedule,
      tasks: e.schedule.tasks
        .filter((t) => ['m1', 'm2'].includes(t.id) || e.agile!.items.some((i) => i.id === t.id))
        .map((t) => (t.id === 'm2' ? { ...t, deadline: WG_FINISH, deadlineSource: 'Clause 3.4' } : t.parentId === 'build' ? { ...t, parentId: null } : t)),
      links: [],
      baseline: null,
    };
    const agile: AgileEvidence = { ...e.agile!, approach: 'agile', phases: [], sprints: e.agile!.sprints.map((s) => ({ ...s, phaseId: null })), releases: e.agile!.releases.map((r) => (r.milestoneId === 'm2' ? { ...r, milestoneId: delivers } : r)) };
    return likelySchedule(schedule, agile, WG_TODAY).forecast;
  };

  it('is led to by the release that delivers it', () => {
    expect(backlog('m2')).toMatchObject({ case: 'range', key: { taskId: 'm2' } });
  });

  it('has no day while no release delivers it, and the work ends with the last release', () => {
    const f = backlog(null);
    expect(f).toMatchObject({ case: 'unlinked', earliest: null, likely: null, unlinked: { work: true } });
    expect(f.unlinked!.workEnds! >= WG_TODAY).toBe(true);
  });
});

describe('What if while no work leads to go-live', () => {
  const ID = (n: number) => `01a230c0-0000-7000-8000-${n.toString(16).padStart(12, '0')}`;
  /** The plan as What if reads it: go-live is owned, a payment is due on it and the delay penalty is counted from it. */
  const whatIf = (schedule: ScheduleEvidence): WhatIfPlan => ({
    today: TODAY,
    schedule,
    pace: null,
    chances: null,
    agile: null,
    finish: finishOf(finishForecast(schedule, TODAY)),
    people: { service: { owners: ['Tariq Habib'], owedTo: 'Qamar Health Cluster' } },
    dependencies: [],
    assumptions: [],
    clientDuties: [],
    payments: [{ id: ID(1), label: 'Service in use', clause: '8.2', amountMinor: '144000000', taskId: 'service' }],
    unread: { payments: null, instalments: [], penalties: null },
    payPeriod: null,
    money: null,
    lines: [],
    penalties: [{ id: ID(2), ratePercent: 0.5, baseMinor: '480000000', capMinor: null, rateClause: '9.1', capClause: null, milestoneIds: ['service'], anchorTaskId: 'service' }],
    duties: [],
  });
  const longer: WhatIfChange[] = [{ kind: 'duration', taskId: 'training', days: 80 }];
  const read = (schedule: ScheduleEvidence, changes: WhatIfChange[]) => {
    const of = whatIf(schedule);
    const result = workOutScenario(of, changes, 'plan');
    return { of, result, dates: changeDates(of, changes, result) };
  };

  it('reads the end of the work, and says nothing of when go-live will be', () => {
    const { of, result, dates } = read(plan(), longer);
    expect(result.key).toMatchObject({ taskId: null, name: null, contract: null, unlinked: { taskId: 'service', name: 'Service in use', contract: DUE, source: 'Clause 4', workEnds: result.key.dates.earliest, work: true } });
    expect(result.key.asIs.earliest).toBe('2027-11-30');
    expect(result.key.dates.earliest > '2027-11-30').toBe(true);
    expect([result.milestones, result.commitments.dates, dates.milestones, dates.missed.plan, dates.late.plan, result.chances]).toEqual([[], [], [], 0, 0, null]);
    expect([whyStays(of, result), brings(dates, 'plan')]).toEqual([null, false]);
  });

  it('counts no penalty from it, and says its payment could not be compared', () => {
    const { money } = read(plan(), longer).result;
    expect([money.penalties, money.payments, money.unread?.instalments]).toEqual([[], [], ['Service in use']]);
  });

  it('reads go-live again once the work leads to it', () => {
    const { result } = read(plan(LONG, { links: [['training', 'service']] }), longer);
    expect(result.key).toMatchObject({ taskId: 'service', contract: DUE, asIs: { earliest: '2027-11-30' } });
    expect(result.key).not.toHaveProperty('unlinked');
    expect(result.money.penalties[0]!.readings.earliest).toMatchObject({ at: result.key.dates.earliest });
  });

  it('is the same with a change that moves the only work leading to it out of its way', () => {
    const linked = plan(LONG, { links: [['training', 'service']] });
    const { result } = read(linked, [{ kind: 'defer', taskId: 'training' }]);
    expect(result.key).toMatchObject({ taskId: null, contract: null, asIs: { earliest: '2027-11-30' }, unlinked: { name: 'Service in use' } });
    expect(result.key.dates.earliest < DUE).toBe(true);
    // Nor is any work said to hold go-live now, or no longer to.
    expect(result.moves.critical).toEqual({ added: [], removed: [] });
    // It isn't the first to go live of those compared.
    const stays = read(linked, []).result;
    expect(compareFacts([{ id: 'deferred', result }, { id: 'as it is', result: stays }]).first).toEqual({ id: 'as it is', date: '2027-11-30' });
  });
});

describe('What if while no work leads to another milestone of the contract', () => {
  const ID = (n: number) => `01a230c0-0000-7000-8000-${n.toString(16).padStart(12, '0')}`;
  const ACCEPTED = task('accepted', 0, { name: 'Design accepted', deadline: '2027-05-31', deadlineSource: 'Clause 5', owedToParty: true });
  /** Go-live waits for the training. The design's own milestone is owned, paid on, and what the delay penalty is counted from. */
  const schedule = (links: [string, string][]): ScheduleEvidence => plan(LONG, { more: [ACCEPTED], links: [['training', 'service'], ...links] });
  const read = (evidence: ScheduleEvidence, changes: WhatIfChange[]) => {
    const of: WhatIfPlan = {
      today: TODAY,
      schedule: evidence,
      pace: null,
      chances: null,
      agile: null,
      finish: finishOf(finishForecast(evidence, TODAY)),
      people: { accepted: { owners: ['Tariq Habib'], owedTo: 'Qamar Health Cluster' } },
      dependencies: [],
      assumptions: [],
      clientDuties: [],
      payments: [{ id: ID(1), label: 'Design', clause: '8.2', amountMinor: '144000000', taskId: 'accepted' }],
      unread: { payments: null, instalments: [], penalties: null },
      payPeriod: null,
      money: null,
      lines: [],
      penalties: [{ id: ID(2), ratePercent: 0.5, baseMinor: '480000000', capMinor: null, rateClause: '9.1', capClause: null, milestoneIds: ['accepted'], anchorTaskId: 'accepted' }],
      duties: [{ id: ID(3), label: 'Notice', clause: '5.2', taskId: 'accepted', from: 'finish', days: 5, unit: 'calendar_days', direction: 'after' }],
    };
    const result = workOutScenario(of, changes, 'plan');
    return { result, dates: changeDates(of, changes, result) };
  };
  const longer: WhatIfChange[] = [{ kind: 'duration', taskId: 'design', days: 80 }];

  it('tells it from those the plan can say: it is neither missed nor kept, and go-live still reads', () => {
    const { result, dates } = read(schedule([]), longer);
    expect(result.key).toMatchObject({ taskId: 'service', asIs: { earliest: '2027-11-30' } });
    expect(result.key).not.toHaveProperty('unlinked');
    expect(result.milestones.map(({ taskId, unlinked }) => [taskId, unlinked])).toEqual([['accepted', true], ['service', undefined]]);
    expect([dates.milestones, dates.unlinked].map((rows) => rows.map(({ taskId }) => taskId))).toEqual([['service'], ['accepted']]);
    expect([dates.missed.plan, result.commitments.dates]).toEqual([1, []]);
  });

  it('compares no payment, penalty or duty that hangs on it, and says why', () => {
    const { money, moves } = read(schedule([]), longer).result;
    expect([money.payments, money.penalties, moves.duties]).toEqual([[], [], []]);
    expect(money.unread).toEqual({ payments: null, instalments: ['Design'], penalties: 'unlinked' });
  });

  it('is the same where only the change leaves it with no work before it', () => {
    const linked = schedule([['design', 'accepted']]);
    const { result, dates } = read(linked, [{ kind: 'defer', taskId: 'design' }]);
    expect(dates.unlinked.map(({ taskId }) => taskId)).toEqual(['accepted']);
    expect([result.moves.duties, result.money.unread?.penalties]).toEqual([[], 'unlinked']);
  });

  it('reads it once work leads to it', () => {
    const { result, dates } = read(schedule([['design', 'accepted']]), longer);
    expect(dates.unlinked).toEqual([]);
    expect(dates.missed.plan).toBe(2);
    expect(result.money.unread).toEqual({ payments: null, instalments: [], penalties: null });
    expect([result.money.payments.length, result.money.penalties.length, result.moves.duties.length]).toEqual([1, 1, 1]);
  });
});
