import { describe, expect, it } from 'vitest';
import { workOutScenario, type WhatIfChange, type WhatIfPlan } from './whatIf';
import { brings, changeDates, changeFacts, whyStays } from './whatIfDates';
import { finishOf } from './finish';
import { finishForecast, type ScheduleEvidence, type ScheduleTaskEvidence } from './forecast';

const ID = (n: number) => `01a230c0-0000-7000-8000-${n.toString(16).padStart(12, '0')}`;
const T = { build: ID(1), test: ID(2), extra: ID(3), golive: ID(4) };
const L = { buildTest: ID(11), testGolive: ID(12), extraGolive: ID(13) };
const APPROVAL = ID(21);
const HELD = ID(22);

const task = (id: string, name: string, duration: number, position: number, more: Partial<ScheduleTaskEvidence> = {}): ScheduleTaskEvidence => ({
  id,
  parentId: null,
  position,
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

/** Four tasks from Sunday 3 January 2027, Sunday to Thursday: five days of work done in every ten planned. */
const schedule: ScheduleEvidence = {
  startsOn: '2027-01-03',
  finishesOn: '2027-02-10',
  calendar: { workingWeekdays: [0, 1, 2, 3, 4], holidays: [] },
  tasks: [
    task(T.build, 'Build', 10, 1, { deadline: '2027-01-14', deadlineSource: 'Annex B' }),
    task(T.test, 'Test', 10, 2),
    task(T.extra, 'Messaging', 5, 3, { deadline: '2027-01-07' }),
    task(T.golive, 'Go-live', 0, 4, { deadline: '2027-01-27', deadlineSource: 'Clause 4.4', owedToParty: true }),
  ],
  links: [
    { id: L.buildTest, predecessorId: T.build, successorId: T.test, type: 'FS', lag: 0, lagUnit: 'd' },
    { id: L.testGolive, predecessorId: T.test, successorId: T.golive, type: 'FS', lag: 0, lagUnit: 'd' },
    { id: L.extraGolive, predecessorId: T.extra, successorId: T.golive, type: 'FS', lag: 0, lagUnit: 'd' },
  ],
  baseline: null,
};

const plan = (over: Partial<WhatIfPlan> = {}): WhatIfPlan => ({
  today: '2027-01-03',
  schedule,
  agile: null,
  finish: finishOf(finishForecast(schedule, '2027-01-03')),
  pace: { doneHundredths: 5000, plannedDays: 100 },
  chances: null,
  people: { [T.build]: { owners: ['Yousef Haddad'], owedTo: null }, [T.extra]: { owners: ['Lina Kassab'], owedTo: null }, [T.golive]: { owners: ['Layla Al Harbi'], owedTo: 'Qamar Health Cluster' } },
  dependencies: [{ id: APPROVAL, title: 'Written approval', taskId: T.test, neededBy: '2027-01-17' }],
  assumptions: [{ id: HELD, title: 'Test environments are ready', taskId: T.test, verifyBy: null }],
  clientDuties: [],
  payments: [],
  payPeriod: null,
  money: null,
  lines: [],
  penalties: [],
  duties: [],
  ...over,
});
const datesOf = (p: WhatIfPlan, changes: WhatIfChange[]) => changeDates(p, changes, workOutScenario(p, changes, 'plan'));

describe('why the key date stays', () => {
  const why = (p: WhatIfPlan, changes: WhatIfChange[]) => whyStays(p, workOutScenario(p, changes, 'plan'));

  it('says what moves within the room it has, and what comes sooner while other work holds the date', () => {
    expect(why(plan(), [])).toEqual({ why: 'still', tasks: 0 });
    expect(why(plan(), [{ kind: 'duration', taskId: T.extra, days: 8 }])).toEqual({ why: 'room', tasks: 1 });
    expect(why(plan(), [{ kind: 'duration', taskId: T.extra, days: 2 }])).toEqual({ why: 'others', tasks: 1 });
  });

  it('says nothing where the date moves, where a date somebody set holds it, or where some go later and some sooner', () => {
    expect(why(plan(), [{ kind: 'duration', taskId: T.build, days: 15 }])).toBeNull();
    const held = plan({ schedule: { ...schedule, tasks: schedule.tasks.map((t) => (t.id === T.golive ? { ...t, constraintType: 'SNET' as const, constraintDate: '2027-02-07' } : t)) } });
    expect(why(held, [{ kind: 'duration', taskId: T.build, days: 5 }])).toBeNull();
    expect(why(held, [{ kind: 'duration', taskId: T.build, days: 11 }])).toMatchObject({ why: 'room' });
    expect(why(held, [{ kind: 'duration', taskId: T.build, days: 9 }, { kind: 'duration', taskId: T.extra, days: 8 }])).toBeNull();
  });
});

describe('whether a change brings anything nearer to its day', () => {
  it('is so where the key date comes sooner or something is back on its day, and not where all stays or slips', () => {
    expect(brings(datesOf(plan(), []), 'plan')).toBe(false);
    expect(brings(datesOf(plan(), [{ kind: 'duration', taskId: T.extra, days: 6 }]), 'plan')).toBe(false);
    expect(brings(datesOf(plan(), [{ kind: 'duration', taskId: T.build, days: 15 }]), 'plan')).toBe(false);
    expect(brings(datesOf(plan(), [{ kind: 'duration', taskId: T.build, days: 5 }]), 'plan')).toBe(true);
  });
});

describe('every date of a change, on both bases', () => {
  it('counts what is missed and late if the rest goes to plan, and at the pace so far', () => {
    const d = datesOf(plan(), []);
    // Build lands on its day and Go-live on 28 January; at half the pace, Build runs past its date too.
    expect(d.milestones.map((m) => [m.name, m.deadline, m.dates.earliest])).toEqual([
      ['Build', '2027-01-14', '2027-01-14'],
      ['Go-live', '2027-01-27', '2027-01-28'],
    ]);
    expect(d.milestones.every((m) => m.dates.likely! > m.dates.earliest)).toBe(true);
    expect([d.missed, d.late]).toEqual([{ plan: 1, pace: 2 }, { plan: 1, pace: 3 }]);
    expect([d.moved, d.deferred, d.backOnDates]).toEqual([[], [], { plan: [], pace: [] }]);
  });

  it('leaves out a milestone delivered and waiting for its party, whose date is met or was missed already (E168)', () => {
    const d = datesOf(plan({ schedule: { ...schedule, tasks: schedule.tasks.map((t) => (t.name === 'Go-live' ? { ...t, deliveredOn: '2027-01-27' } : t)) } }), []);
    expect(d.milestones.map((m) => m.name)).toEqual(['Build']);
    expect(d.missed).toEqual({ plan: 0, pace: 1 });
  });

  it('says which commitments come back on their dates on each basis: a change can save a day if all goes to plan and not at the pace so far', () => {
    const d = datesOf(plan(), [{ kind: 'overlap', linkId: L.buildTest, fromTaskId: T.build, percent: 80 }]);
    expect(d.key.dates.earliest <= '2027-01-27').toBe(true);
    expect(d.key.dates.likely! > '2027-01-27').toBe(true);
    expect([d.backOnDates.plan.map((c) => c.name), d.backOnDates.pace.map((c) => c.name)]).toEqual([['Go-live'], []]);
    expect(d.moved.map((t) => t.name)).toEqual(['Test', 'Go-live']);
  });

  it('names the work moved after go-live, which gets no other date and is counted late no more', () => {
    const p = plan({ schedule: { ...schedule, tasks: schedule.tasks.map((t) => (t.id === T.extra ? { ...t, deadline: '2027-01-05' } : t)) } });
    expect(datesOf(p, []).late.plan).toBe(2);
    const d = datesOf(p, [{ kind: 'defer', taskId: T.extra }]);
    expect([d.deferred.map((t) => t.name), d.moved, d.late.plan]).toEqual([['Messaging'], [], 1]);
  });

  it('has a commitment due on the earlier of the contract’s two dates, whichever was entered second', () => {
    const p = plan({ schedule: { ...schedule, tasks: schedule.tasks.map((t) => (t.id === T.build ? { ...t, altDeadline: '2027-01-12', altDeadlineSource: 'Clause 3.2' } : t)) } });
    expect(datesOf(p, []).late.plan).toBe(2);
    expect(datesOf(p, [{ kind: 'duration', taskId: T.build, days: 8 }]).backOnDates.plan.map((c) => [c.name, c.due])).toEqual([['Build', '2027-01-12'], ['Go-live', '2027-01-27']]);
  });

  it('counts nothing at a pace the project does not have', () => {
    const d = datesOf(plan({ pace: null }), []);
    expect([d.key.dates.likely, d.missed, d.late, d.backOnDates.pace]).toEqual([null, { plan: 1, pace: null }, { plan: 1, pace: null }, []]);
  });

  it('leaves out a date already met, and work already done', () => {
    const done = plan({ schedule: { ...schedule, tasks: schedule.tasks.map((t) => (t.id === T.build ? { ...t, status: 'done', percentComplete: 100, actualStart: '2027-01-03', actualFinish: '2027-01-20' } : t)) } });
    const d = datesOf(done, []);
    expect(d.milestones.map((m) => m.name)).toEqual(['Go-live']);
    expect(d.late.pace).toBeLessThan(3);
  });
});

describe('what a change is, for its short name', () => {
  const facts = (...changes: WhatIfChange[]) => changeFacts(plan(), changes);

  it('names the kind and the record it is about', () => {
    expect(facts({ kind: 'overlap', linkId: L.buildTest, fromTaskId: T.build, percent: 50 })).toEqual({ facts: { kind: 'overlap', name: 'Test', from: 'Build', percent: 50 }, more: 0 });
    expect(facts({ kind: 'dependency', entryId: APPROVAL, on: '2027-02-01' })?.facts).toEqual({ kind: 'arrivesLate', name: 'Written approval' });
    expect(facts({ kind: 'dependency', entryId: APPROVAL, on: '2027-01-10' })?.facts.kind).toBe('arrivesEarly');
    expect(facts({ kind: 'assumption', entryId: HELD, days: 5 })?.facts).toEqual({ kind: 'assumption', name: 'Test environments are ready' });
    expect([facts({ kind: 'duration', taskId: T.test, days: 12 })?.facts.kind, facts({ kind: 'duration', taskId: T.test, days: 8 })?.facts.kind]).toEqual(['longer', 'shorter']);
    expect(facts({ kind: 'weekdays', workingWeekdays: [0, 1, 2, 3, 4, 6] })?.facts).toEqual({ kind: 'weekdays', days: 6 });
  });

  it('says how many changes stand behind the first, and nothing of a record that has gone', () => {
    expect(facts({ kind: 'daysOff', from: '2027-05-16', to: '2027-05-20' }, { kind: 'defer', taskId: T.extra })).toEqual({ facts: { kind: 'daysOff', from: '2027-05-16', to: '2027-05-20' }, more: 1 });
    expect([facts(), facts({ kind: 'defer', taskId: ID(99) })]).toEqual([null, null]);
  });
});
