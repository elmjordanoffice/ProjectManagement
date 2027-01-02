import { describe, expect, it } from 'vitest';
import { finishOf } from './finish';
import { calendarDaysBetween } from './workCalendar';
import { compareFacts, penaltyAt, scheduleEdits, WhatIfChange, WhatIfChanges, workOutPlanAsIs, workOutScenario, type WhatIfPlan, type WhatIfResult } from './whatIf';
import { createCalendar, SAUDI_WEEK } from '@almodeer/schedule';
import { finishForecast, type ScheduleEvidence, type ScheduleTaskEvidence } from './forecast';
import { finishChances, type ProgressHistory } from './replay';
import { projectStatus } from './status';
import { wadiGhaim, WG_TODAY } from './test/wadiGhaim';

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
  const schedule: ScheduleEvidence = {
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
    };
  return {
    today: '2027-01-03',
    schedule,
    pace: null,
    chances: null,
    agile: null,
    finish: finishOf(finishForecast(schedule, '2027-01-03')),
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

  it('says why each change that writes to the Schedule can no longer be applied, so applying is refused whole', () => {
    const p = plan();
    const under = plan({ schedule: { ...p.schedule, tasks: [...p.schedule.tasks, task(ID(40), 'Build, part one', 5, { parentId: T.build, position: 6 })] } });
    const unlinked = plan({ dependencies: [{ id: T.approval, title: 'Written approval', taskId: null, neededBy: '2027-02-01' }] });
    const edits = (pl: WhatIfPlan, changes: WhatIfChange[]) => scheduleEdits(pl, changes).unappliable;
    expect(edits(p, [{ kind: 'duration', taskId: T.design, days: 12 }, { kind: 'duration', taskId: ID(99), days: 3 }])).toEqual([{ index: 1, reason: 'gone', taskId: ID(99), entryId: null }]);
    expect(edits(under, [{ kind: 'start', taskId: T.build, on: '2027-02-01' }])).toEqual([{ index: 0, reason: 'summary', taskId: T.build, entryId: null }]);
    expect(edits(p, [{ kind: 'duration', taskId: T.golive, days: 3 }])).toEqual([{ index: 0, reason: 'kind', taskId: T.golive, entryId: null }]);
    expect(edits(p, [{ kind: 'overlap', linkId: ID(98), fromTaskId: T.design, percent: 50 }])).toEqual([{ index: 0, reason: 'link', taskId: null, entryId: null }]);
    expect(edits(unlinked, [{ kind: 'dependency', entryId: T.approval, on: '2027-02-15' }])).toEqual([{ index: 0, reason: 'entry', taskId: null, entryId: T.approval }]);
    // Moving work after go-live never writes to the Schedule: a task gone from it refuses nothing.
    expect(edits(p, [{ kind: 'defer', taskId: ID(99) }])).toEqual([]);
  });
});

/** How far a scenario moves the key date from the plan as it is, in calendar days. */
const movedBy = (r: WhatIfResult) => calendarDaysBetween(r.headline!.asIs, r.headline!.date);

describe('what of the money could not be compared', () => {
  const unread = { payments: null, instalments: [], penalties: null };

  it('is said with its reason, so an empty list of payments is never read as "no payment moves"', () => {
    const none = plan({ payments: [], penalties: [], unread: { payments: 'fee', instalments: [], penalties: 'fee' } });
    expect(workOutScenario(none, [], 'plan').money).toMatchObject({ payments: [], unread: { payments: 'fee', instalments: [], penalties: 'fee' } });
    expect(workOutScenario(plan({ unread }), [], 'plan').money).toMatchObject({ payments: [], unread });
  });
});

describe('the dates the contract sets', () => {
  it('says which are done, so a date met late is not counted with those still to come', () => {
    const p = plan();
    const done = plan({ schedule: { ...p.schedule, tasks: p.schedule.tasks.map((t) => (t.id === T.golive ? { ...t, status: 'done', percentComplete: 100, actualStart: '2027-01-02', actualFinish: '2027-01-02' } : t)) } });
    expect(workOutScenario(p, [], 'plan').milestones.map((m) => m.done)).toEqual([false]);
    expect(workOutScenario(done, [], 'plan').milestones.map((m) => m.done)).toEqual([true]);
  });
});

describe('a milestone delivered and waiting for its party (E168)', () => {
  it('is late in no scenario: its day stands in the penalty, and no commitment on it lands late', () => {
    const p = plan({ today: '2027-04-04', people: { [T.golive]: { owners: ['Layla Haddad'], owedTo: 'Qamar Health Cluster' } } });
    const delivered = (on: string) => ({ ...p, schedule: { ...p.schedule, tasks: p.schedule.tasks.map((t) => (t.id === T.golive ? { ...t, deliveredOn: on } : t)) } });
    const longer = [{ kind: 'duration', taskId: T.review, days: 15 }] as const;
    const waiting = workOutScenario(delivered('2027-03-28'), longer, 'plan');
    expect(workOutScenario(p, longer, 'plan').commitments.late.map((c) => c.taskId)).toContain(T.golive);
    expect(waiting.commitments).toMatchObject({ late: [], backOnDates: [], asIsLate: 0, dates: [] });
    expect(waiting.milestones).toMatchObject([{ taskId: T.golive, done: false, deliveredOn: '2027-03-28' }]);
    // Three days after the contract date, on both bases, with the change and without it.
    const reading = { at: '2027-03-28', daysLate: 3 };
    expect(waiting.money.penalties[0]).toMatchObject({ readings: { earliest: reading, likely: reading }, asIs: { earliest: reading, likely: reading } });
    expect(workOutScenario(delivered('2027-03-25'), longer, 'plan').money.penalties[0]).toMatchObject({ readings: { earliest: null, likely: null } });
  });

  it('counts the penalty from the contract’s own day where that is a day off, and never from the working day before it', () => {
    const p = plan({ today: '2027-04-04', off: { [T.golive]: { on: '2027-03-27', by: '2027-03-25', holiday: false } } });
    const at = (on: string) => workOutScenario({ ...p, schedule: { ...p.schedule, tasks: p.schedule.tasks.map((t) => (t.id === T.golive ? { ...t, deliveredOn: on } : t)) } }, [], 'plan').money.penalties[0]!;
    // On the Saturday the contract gives, no penalty; a week after the working day before it is no full week yet.
    expect(at('2027-03-27')).toMatchObject({ anchor: { deadline: '2027-03-27' }, readings: { earliest: null } });
    expect(at('2027-04-01').readings.earliest).toMatchObject({ daysLate: 5, fullWeeks: 0, fullMinor: '0' });
    expect(at('2027-04-03').readings.earliest).toMatchObject({ daysLate: 7, fullWeeks: 1, fullMinor: '2400000' });
  });
});

describe('working out a scenario (section 6.3)', () => {
  it('reads the plan as it is with no change: nothing later, nothing moved', () => {
    const p = plan();
    const r = workOutScenario(p, [], 'plan');
    expect(r.key.name).toBe('Go-live');
    expect(r.headline).toEqual({ date: r.key.asIs.earliest, asIs: r.key.asIs.earliest });
    expect(r.money.payments).toEqual([]);
    expect(r.tasks.every((t) => t.start === t.asIsStart && t.finish === t.asIsFinish)).toBe(true);
  });

  it('moves the key date, the milestones, the payments and the penalty with a longer review', () => {
    const p = plan();
    const asIs = workOutPlanAsIs(p);
    const r = workOutScenario(p, [{ kind: 'duration', taskId: T.review, days: 15 }], 'plan', asIs);
    expect(movedBy(r)).toBe(7);
    expect(r.milestones[0]).toMatchObject({ name: 'Go-live', deadline: '2027-03-25', source: 'Clause 4.4' });
    expect(r.money.payments).toHaveLength(1);
    expect(r.money.payments[0]!.dueOn!.earliest).toBe(new Date(Date.parse(r.money.payments[0]!.on.earliest) + 45 * 86_400_000).toISOString().slice(0, 10));
    // Owed to a party first: the review itself, then the work that waits for it.
    expect(r.commitments.late.map((c) => c.name)).toEqual(['Client review', 'Build']);
  });

  it('holds every date the contract sets, whatever the length of its work, with both dates while the contract gives two', () => {
    const p = plan();
    const tasks = p.schedule.tasks.map((t) =>
      t.id === T.build ? { ...t, deadline: '2027-03-11', deadlineSource: 'Annex B', altDeadline: '2027-03-04', altDeadlineSource: 'Clause 4.2' } : t.id === T.extra ? { ...t, deadline: '2027-02-04' } : t,
    );
    const r = workOutScenario(plan({ schedule: { ...p.schedule, tasks } }), [], 'plan');
    // Build is 20 days long and dated by the contract; Messaging's date is the project's own.
    expect(r.milestones.map((x) => [x.name, x.deadline, x.source, x.other])).toEqual([
      ['Build', '2027-03-04', 'Clause 4.2', { date: '2027-03-11', source: 'Annex B' }],
      ['Go-live', '2027-03-25', 'Clause 4.4', null],
    ]);
    // A commitment's line has both too, so neither is given as the one agreed.
    const late = workOutScenario(plan({ schedule: { ...p.schedule, tasks } }), [{ kind: 'duration', taskId: T.review, days: 30 }], 'plan');
    expect(late.commitments.late.map((c) => [c.name, c.due, c.otherDue])).toEqual([
      ['Client review', expect.any(String), null],
      ['Build', '2027-03-04', '2027-03-11'],
    ]);
  });

  it('holds a task until a dependency arrives, and runs two tasks side by side', () => {
    const p = plan();
    const held = workOutScenario(p, [{ kind: 'dependency', entryId: T.approval, on: '2027-03-01' }], 'plan');
    expect(held.tasks.find((t) => t.taskId === T.build)!.start).toBe('2027-03-01');
    const side = workOutScenario(p, [{ kind: 'overlap', linkId: L.reviewBuild, fromTaskId: T.review, percent: 50 }], 'plan');
    expect(movedBy(side)).toBe(-7);
    // From work before the link: the build starts when the design is half done, not waiting for the review.
    const early = workOutScenario(p, [{ kind: 'overlap', linkId: L.reviewBuild, fromTaskId: T.design, percent: 50 }], 'plan');
    expect(movedBy(early)).toBe(-21);
    // Never from work after the task: that would loop.
    expect(scheduleEdits(p, [{ kind: 'overlap', linkId: L.designReview, fromTaskId: T.build, percent: 50 }]).skipped).toEqual([0]);
  });

  it('counts "once it is this share done" from today when the work is under way and late', () => {
    // The design is ten days long, started four weeks ago and is half done: what is left takes the five days from today, 31 January.
    const p = plan({ today: '2027-01-31' });
    const late = plan({ today: '2027-01-31', schedule: { ...p.schedule, tasks: p.schedule.tasks.map((t) => (t.id === T.design ? { ...t, status: 'in_progress', percentComplete: 50, actualStart: '2027-01-03' } : t)) } });
    const starts = (percent: number, under = late) => {
      const r = workOutScenario(under, [{ kind: 'overlap', linkId: L.reviewBuild, fromTaskId: T.design, percent }], 'plan');
      return r.tasks.find((t) => t.taskId === T.build)!.start;
    };
    // What is done already is done today; a fifth of the rest takes a day; all of it is the day after it finishes.
    expect([20, 50, 60, 80, 100].map((n) => starts(n))).toEqual(['2027-01-31', '2027-01-31', '2027-02-01', '2027-02-03', '2027-02-07']);
    expect(workOutScenario(late, [], 'plan').tasks.find((t) => t.taskId === T.design)!.finish).toBe('2027-02-04');
    // Work not begun is counted over its own length, as the Schedule's lag is.
    expect(starts(50, p)).toBe('2027-02-07');
    // What the Schedule is given is what was worked out, so applying it lands on the same day.
    const [link] = scheduleEdits(late, [{ kind: 'overlap', linkId: L.reviewBuild, fromTaskId: T.design, percent: 60 }]).links;
    expect(link).toMatchObject({ type: 'SS', lagUnit: '%' });
    expect(link!.lag).toBeGreaterThan(60);
  });

  it('adds days off to the calendar copy, and moves work after go-live out of the network', () => {
    const p = plan();
    const off = workOutScenario(p, [{ kind: 'daysOff', from: '2027-01-10', to: '2027-01-14' }], 'plan');
    expect(movedBy(off)).toBe(7);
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

describe('a scenario’s chances (section 6.3)', () => {
  const saudi = createCalendar({ workingWeekdays: SAUDI_WEEK });
  const B = { build: ID(31), live: ID(32), link: ID(33) };
  /** A 200-day build from Sunday 3 January 2027, then Live, due on 31 December 2027, with its baseline. */
  const build = (percent: number): ScheduleEvidence => ({
    startsOn: '2027-01-03',
    finishesOn: '2027-12-31',
    calendar: { workingWeekdays: SAUDI_WEEK, holidays: [] },
    tasks: [task(B.build, 'Build', 200, { position: 1, percentComplete: percent, status: 'in_progress' }), task(B.live, 'Live', 0, { position: 2, deadline: '2027-12-31', deadlineSource: 'Clause 3' })],
    links: [{ id: B.link, predecessorId: B.build, successorId: B.live, type: 'FS', lag: 0, lagUnit: 'd' }],
    baseline: { savedOn: '2027-01-01', tasks: { [B.build]: { start: '2027-01-03', finish: saudi.addWorkdays('2027-01-03', 199), duration: 200 }, [B.live]: { start: '2027-10-14', finish: '2027-10-14', duration: 0 } } },
  });
  /** Two or three percent a week, as each week's last working day. */
  const history = (weeks: number): ProgressHistory => {
    const events = [];
    let percent = 0;
    for (let w = 0; w < weeks; w++) {
      percent += w % 2 === 0 ? 3 : 2;
      events.push({ taskId: B.build, on: saudi.addWorkdays('2027-01-03', 5 * w + 4), percent });
    }
    return { keptFrom: '2027-01-01', events };
  };
  /** The build read on a day, with the chances its own stretches give, as the server reads it for What if. */
  const on = (today: string, weeks: number): WhatIfPlan => {
    const h = history(weeks);
    const schedule = build(h.events.at(-1)!.percent);
    return plan({ today, schedule, chances: finishChances(schedule, h, finishForecast(schedule, today)), people: {}, dependencies: [], assumptions: [], payments: [], penalties: [], clientDuties: [] });
  };

  it('replays the scenario’s Schedule at each of the project’s own stretches, beside the plan as it is', () => {
    const p = on('2027-04-08', 14);
    expect(p.chances!.case).toBe('chances');
    // No change: the scenario's chances are the plan's own, worked out by the same replay.
    const same = workOutScenario(p, [], 'plan').chances!;
    expect(same.asIs).toBe(p.chances);
    expect(same.now).toEqual(p.chances);
    // A shorter build lands every stretch no later and keeps at least as many by the contract date; a longer one the reverse.
    const shorter = workOutScenario(p, [{ kind: 'duration', taskId: B.build, days: 150 }], 'plan').chances!.now;
    const longer = workOutScenario(p, [{ kind: 'duration', taskId: B.build, days: 260 }], 'plan').chances!.now;
    expect(shorter.k).toBe(p.chances!.k);
    expect(shorter.stretches.map((x) => x.pace)).toEqual(p.chances!.stretches.map((x) => x.pace));
    p.chances!.stretches.forEach((x, i) => {
      expect(shorter.stretches[i]!.finish <= x.finish).toBe(true);
      expect(longer.stretches[i]!.finish >= x.finish).toBe(true);
    });
    expect(shorter.slowest! < p.chances!.slowest!).toBe(true);
    expect(shorter.m!).toBeGreaterThanOrEqual(p.chances!.m!);
    expect(longer.m!).toBeLessThanOrEqual(p.chances!.m!);
    expect(shorter.m).toBe(shorter.stretches.filter((x) => x.byContract).length);
  });

  it('says too early while the project has too few stretches, and gives none without chances', () => {
    const early = on('2027-02-18', 7);
    expect(early.chances!.case).toBe('too_early');
    const r = workOutScenario(early, [{ kind: 'duration', taskId: B.build, days: 150 }], 'plan').chances!;
    expect(r.now).toEqual(early.chances);
    expect(workOutScenario(plan(), [], 'plan').chances).toBeNull();
  });

  it('leaves the chances out where they are not shown, and is otherwise the same result', () => {
    const p = on('2027-04-08', 14);
    const changes: WhatIfChange[] = [{ kind: 'duration', taskId: B.build, days: 150 }];
    const full = workOutScenario(p, changes, 'plan');
    const quick = workOutScenario(p, changes, 'plan', workOutPlanAsIs(p), { chances: false });
    expect(quick.chances).toBeNull();
    expect({ ...quick, chances: full.chances }).toEqual(full);
  });
});


describe('a project that runs in sprints', () => {
  const e = wadiGhaim('demo').evidenceOn(WG_TODAY);
  const { forecast } = projectStatus({ day: WG_TODAY, evidence: e, previous: null });
  const pace = forecast.pace && { doneHundredths: Math.round(forecast.pace.doneDays * 100), plannedDays: forecast.pace.plannedDays };
  const wgr = plan({ today: WG_TODAY, schedule: e.schedule, agile: e.agile!, finish: finishOf(forecast), pace, people: {}, dependencies: [], assumptions: [], clientDuties: [], payments: [], penalties: [], duties: [] });

  it('finishes, as it is, on the dates its own forecast gives, its releases among them', () => {
    const { key, headline } = workOutScenario(wgr, [], 'plan');
    expect(key).toMatchObject({ name: 'Rollout complete', dates: { earliest: '2027-07-15', likely: '2027-07-15' }, asIs: { earliest: forecast.earliest, likely: forecast.likely } });
    expect(headline).toEqual({ date: '2027-07-15', asIs: '2027-07-15' });
  });

  it('moves the work after the sprints with a change, and keeps the pace it was measured at', () => {
    const uat = e.schedule.tasks.find((t) => t.duration > 5 && !e.agile!.items.some((i) => i.id === t.id) && !e.agile!.phases.some((p) => p.id === t.id) && t.status === 'not_started')!;
    const { key } = workOutScenario(wgr, [{ kind: 'duration', taskId: uat.id, days: uat.duration + 5 }], 'plan');
    expect(key.dates.earliest > key.asIs.earliest).toBe(true);
    expect(calendarDaysBetween(key.asIs.earliest, key.dates.earliest)).toBe(7);
    expect(key.asIs.earliest).toBe('2027-07-15');
  });

  it('lets work moved after go-live out of its release, which then needs fewer points', () => {
    const open = e.agile!.items.filter((i) => i.releaseId === e.agile!.releases[1]!.id && !i.done && i.estimateTenths);
    expect(open.length).toBeGreaterThan(2);
    const release = (changes: WhatIfChange[]) => workOutScenario({ ...wgr, schedule: { ...wgr.schedule, finishesOn: null } }, changes, 'pace').milestones.find((m) => m.taskId === e.agile!.releases[1]!.milestoneId)?.dates.likely;
    const all = open.map((i) => ({ kind: 'defer' as const, taskId: i.id }));
    expect(release([])).toBe('2027-06-03');
    expect(release(all)! < '2027-06-03').toBe(true);
  });
});

describe('when a commitment is due with nothing saved', () => {
  it('is the day the plan gives it, never the day unfinished work would move to, so work past its day still lands late', () => {
    // Three weeks in with nothing started and no baseline: every page says the client's review, planned to end on 28 January, is late.
    const late = plan({ today: '2027-02-07' });
    const { commitments } = workOutScenario(late, [], 'plan');
    expect(commitments.late.map((c) => [c.name, c.due])).toEqual([['Client review', '2027-01-28'], ['Build', '2027-02-25']]);
    expect(commitments.late.every((c) => c.finish > c.due)).toBe(true);
    expect(commitments.asIsLate).toBe(2);
  });

  it('is the earlier of the contract’s two dates, whichever was entered second', () => {
    const p = plan();
    const two = plan({ schedule: { ...p.schedule, tasks: p.schedule.tasks.map((t) => (t.id === T.build ? { ...t, deadline: '2027-04-30', altDeadline: '2027-02-10' } : t)) } });
    expect(workOutScenario(two, [], 'plan').commitments.late.map((c) => [c.name, c.due, c.otherDue])).toEqual([['Build', '2027-02-10', '2027-04-30']]);
  });
});
