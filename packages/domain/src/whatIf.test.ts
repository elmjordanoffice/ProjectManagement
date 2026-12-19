import { describe, expect, it } from 'vitest';
import { compareFacts, penaltyAt, scheduleEdits, WhatIfChange, WhatIfChanges, workOutPlanAsIs, workOutScenario, type WhatIfPlan } from './whatIf';
import type { ScheduleTaskEvidence } from './forecast';

const ID = (n: number) => `01a230c0-0000-7000-8000-${n.toString(16).padStart(12, '0')}`;
const T = { design: ID(1), review: ID(2), build: ID(3), extra: ID(4), golive: ID(5), approval: ID(6), assumption: ID(7), line: ID(8), pay: ID(9), penalty: ID(10), duty: ID(11) };
const L = { designReview: ID(21), reviewBuild: ID(22), buildGolive: ID(23), extraGolive: ID(24), designExtra: ID(25) };

const task = (id: string, name: string, duration: number, more: Partial<ScheduleTaskEvidence> = {}): ScheduleTaskEvidence => ({
  id,
  parentId: null,
  position: 0,
  name,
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
  ...more,
});

/** A small step-by-step plan, Sunday to Thursday, starting on Sunday 3 January 2027, read on its first day. */
function plan(over: Partial<WhatIfPlan> = {}): WhatIfPlan {
  const tasks = [
    task(T.design, 'Design', 10, { position: 1 }),
    task(T.review, 'Client review', 10, { position: 2 }),
    task(T.build, 'Build', 20, { position: 3 }),
    task(T.extra, 'Messaging', 10, { position: 4 }),
    task(T.golive, 'Go-live', 0, { position: 5, deadline: '2027-03-25', deadlineSource: 'Clause 4.4', owedToParty: true }),
  ];
  return {
    today: '2027-01-03',
    schedule: {
      startsOn: '2027-01-03',
      finishesOn: '2027-03-25',
      calendar: { workingWeekdays: [0, 1, 2, 3, 4], holidays: [] },
      tasks,
      links: [
        { id: L.designReview, predecessorId: T.design, successorId: T.review, type: 'FS', lag: 0, lagUnit: 'd' },
        { id: L.reviewBuild, predecessorId: T.review, successorId: T.build, type: 'FS', lag: 0, lagUnit: 'd' },
        { id: L.buildGolive, predecessorId: T.build, successorId: T.golive, type: 'FS', lag: 0, lagUnit: 'd' },
        { id: L.designExtra, predecessorId: T.design, successorId: T.extra, type: 'FS', lag: 0, lagUnit: 'd' },
        { id: L.extraGolive, predecessorId: T.extra, successorId: T.golive, type: 'FS', lag: 0, lagUnit: 'd' },
      ],
      baseline: null,
    },
    pace: null,
    people: { [T.build]: { owners: ['Tariq Habib'], owedTo: null }, [T.review]: { owners: ['Salma Rahman'], owedTo: 'Qamar Health Cluster' } },
    dependencies: [{ id: T.approval, title: 'Written approval', taskId: T.build, neededBy: '2027-02-01' }],
    assumptions: [{ id: T.assumption, title: 'Test environments are ready', taskId: T.build, verifyBy: null }],
    clientDuties: [{ id: T.duty, label: 'Provide test data', clause: '5.3' }],
    payments: [{ id: T.pay, label: 'Go-live', clause: '8.2', amountMinor: '144000000', taskId: T.golive }],
    payPeriod: { days: 45, unit: 'calendar_days', clause: '8.3' },
    money: { currency: 'SAR', digits: 2, forecastMinor: '100000' },
    lines: [{ id: T.line, name: 'Hosting', plannedMinor: '50000' }],
    penalties: [
      { id: T.penalty, ratePercent: 0.5, baseMinor: '480000000', capMinor: '48000000', rateClause: '9.1', capClause: '9.2', milestoneIds: [T.golive], anchorTaskId: T.golive },
    ],
    duties: [],
    ...over,
  };
}

describe('the delay penalty, read both ways (section 6.4)', () => {
  const p = { ratePercent: 0.5, baseMinor: '480000000', capMinor: '48000000' };
  it('reads the demo figures: 14 weeks and 1 day, and 26 days, after 31 August 2027', () => {
    expect(penaltyAt(p, '2027-08-31', '2027-12-08')).toMatchObject({ daysLate: 99, fullWeeks: 14, fullMinor: '33600000', partMinor: '36000000', capped: false });
    expect(penaltyAt(p, '2027-08-31', '2027-09-26')).toMatchObject({ daysLate: 26, fullWeeks: 3, fullMinor: '7200000', partMinor: '9600000' });
  });
  it('is capped, and reads nothing on or before the contract date', () => {
    expect(penaltyAt(p, '2027-08-31', '2028-08-31')).toMatchObject({ fullMinor: '48000000', partMinor: '48000000', capped: true });
    expect(penaltyAt(p, '2027-08-31', '2027-08-31')).toBeNull();
    expect(penaltyAt(p, '2027-08-31', null)).toBeNull();
  });
});

describe('the changes (section 6.2)', () => {
  it('validates the fixed set, at most 20', () => {
    expect(WhatIfChange.safeParse({ kind: 'duration', taskId: T.review, days: 15 }).success).toBe(true);
    expect(WhatIfChange.safeParse({ kind: 'rate', taskId: T.review }).success).toBe(false);
    expect(WhatIfChange.safeParse({ kind: 'daysOff', from: '2027-05-20', to: '2027-05-16' }).success).toBe(false);
    expect(WhatIfChanges.safeParse(Array.from({ length: 21 }, () => ({ kind: 'defer', taskId: T.extra }))).success).toBe(false);
  });

  it('turns holds into start-no-earlier-than dates, keeping the later', () => {
    const edits = scheduleEdits(plan(), [
      { kind: 'dependency', entryId: T.approval, on: '2027-03-01' },
      { kind: 'start', taskId: T.build, on: '2027-02-01' },
    ]);
    expect(edits.tasks).toEqual([{ taskId: T.build, constraint: { type: 'SNET', date: '2027-02-01' } }]);
    const held = scheduleEdits(plan(), [
      { kind: 'start', taskId: T.build, on: '2027-02-01' },
      { kind: 'dependency', entryId: T.approval, on: '2027-03-01' },
    ]);
    expect(held.tasks).toEqual([{ taskId: T.build, constraint: { type: 'SNET', date: '2027-03-01' } }]);
  });

  it('skips a change naming a record the plan no longer holds', () => {
    expect(scheduleEdits(plan(), [{ kind: 'start', taskId: ID(99), on: '2027-02-01' }]).skipped).toEqual([0]);
  });
});

describe('working out a scenario (section 6.3)', () => {
  it('reads the plan as it is with no change: nothing later, nothing moved', () => {
    const p = plan();
    const r = workOutScenario(p, [], 'plan');
    expect(r.key.name).toBe('Go-live');
    expect(r.headline).toEqual({ date: r.key.asIs.earliest, asIs: r.key.asIs.earliest, workingDays: 0 });
    expect(r.money.payments).toEqual([]);
    expect(r.tasks.every((t) => t.start === t.asIsStart && t.finish === t.asIsFinish)).toBe(true);
  });

  it('moves the key date, the milestones, the payments and the penalty with a longer review', () => {
    const p = plan();
    const asIs = workOutPlanAsIs(p);
    const r = workOutScenario(p, [{ kind: 'duration', taskId: T.review, days: 15 }], 'plan', asIs);
    expect(r.headline?.workingDays).toBe(5);
    expect(r.milestones[0]).toMatchObject({ name: 'Go-live', deadline: '2027-03-25', source: 'Clause 4.4' });
    expect(r.money.payments).toHaveLength(1);
    expect(r.money.payments[0]!.dueOn!.earliest).toBe(new Date(Date.parse(r.money.payments[0]!.on.earliest) + 45 * 86_400_000).toISOString().slice(0, 10));
    // Owed to a party first: the review itself, then the work that waits for it.
    expect(r.commitments.late.map((c) => c.name)).toEqual(['Client review', 'Build']);
  });

  it('holds a task until a dependency arrives, and runs two tasks side by side', () => {
    const p = plan();
    const held = workOutScenario(p, [{ kind: 'dependency', entryId: T.approval, on: '2027-03-01' }], 'plan');
    expect(held.tasks.find((t) => t.taskId === T.build)!.start).toBe('2027-03-01');
    const side = workOutScenario(p, [{ kind: 'overlap', linkId: L.reviewBuild, fromTaskId: T.review, percent: 50 }], 'plan');
    expect(side.headline!.workingDays).toBe(-5);
    // From work before the link: the build starts when the design is half done, not waiting for the review.
    const early = workOutScenario(p, [{ kind: 'overlap', linkId: L.reviewBuild, fromTaskId: T.design, percent: 50 }], 'plan');
    expect(early.headline!.workingDays).toBe(-15);
    // Never from work after the task: that would loop.
    expect(scheduleEdits(p, [{ kind: 'overlap', linkId: L.designReview, fromTaskId: T.build, percent: 50 }]).skipped).toEqual([0]);
  });

  it('adds days off to the calendar copy, and moves work after go-live out of the network', () => {
    const p = plan();
    const off = workOutScenario(p, [{ kind: 'daysOff', from: '2027-01-10', to: '2027-01-14' }], 'plan');
    expect(off.headline!.workingDays).toBe(5);
    const deferred = workOutScenario(p, [{ kind: 'defer', taskId: T.extra }], 'plan');
    expect(deferred.tasks.find((t) => t.taskId === T.extra)).toMatchObject({ start: deferred.tasks.find((t) => t.taskId === T.extra)!.asIsStart });
  });

  it('adds a typed cost to the forecast to completion, by line', () => {
    const r = workOutScenario(plan(), [{ kind: 'cost', lineId: T.line, amountMinor: '2500' }], 'plan');
    expect(r.money.costs).toEqual([{ lineId: T.line, name: 'Hosting', amountMinor: '2500' }]);
    expect(r.money.withCostsMinor).toBe('102500');
  });

  it('asks which date the penalty counts from only when a milestone moves and none is named', () => {
    const p = plan({ penalties: [{ ...plan().penalties[0]!, anchorTaskId: null }] });
    expect(workOutScenario(p, [], 'plan').money.penalties[0]!.ask).toBe(false);
    expect(workOutScenario(p, [{ kind: 'duration', taskId: T.review, days: 40 }], 'plan').money.penalties[0]!.ask).toBe(true);
    const named = workOutScenario(plan(), [{ kind: 'duration', taskId: T.review, days: 40 }], 'plan').money.penalties[0]!;
    expect(named.ask).toBe(false);
    expect(named.readings.earliest).not.toBeNull();
  });

  it('gives the likely date at the pace so far, as step 3c does', () => {
    const p = plan({ pace: { doneHundredths: 50 * 100, plannedDays: 100 } });
    const r = workOutScenario(p, [], 'pace');
    expect(r.key.dates.likely).not.toBeNull();
    expect(r.key.dates.likely! > r.key.dates.earliest).toBe(true);
    expect(r.headline!.date).toBe(r.key.dates.likely);
  });

  it('is the same on every run for the same inputs', () => {
    const changes: WhatIfChange[] = [{ kind: 'duration', taskId: T.review, days: 15 }];
    expect(JSON.stringify(workOutScenario(plan(), changes, 'plan'))).toBe(JSON.stringify(workOutScenario(plan(), changes, 'plan')));
  });
});

describe('comparing (section 6.6)', () => {
  it('names the first to finish and the one keeping most commitments, in facts', () => {
    const p = plan();
    const longer = workOutScenario(p, [{ kind: 'duration', taskId: T.review, days: 15 }], 'plan');
    const side = workOutScenario(p, [{ kind: 'overlap', linkId: L.reviewBuild, fromTaskId: T.review, percent: 50 }], 'plan');
    expect(compareFacts([{ id: 'a', result: longer }, { id: 'b', result: side }])).toEqual({ first: { id: 'b', date: side.headline!.date }, keepsMost: { id: 'b', late: side.commitments.late.length } });
  });
});
