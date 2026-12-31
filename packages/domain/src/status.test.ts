import { createCalendar, moveUnfinishedWork, SAUDI_WEEK } from '@almodeer/schedule';
import { describe, expect, it } from 'vitest';
import { moveInputOf, type ScheduleEvidence, type ScheduleTaskEvidence } from './forecast';
import {
  contractDates,
  contractDatesOf,
  evidenceText,
  foreseeStatus,
  noStatusYet,
  projectStatus,
  shownStatus,
  snapshotChanged,
  STATUS_HOLDS,
  STATUS_REASON_KEYS,
  STATUS_REASON_RULES,
  STATUS_RULE,
  type StatusEvidence,
  type StatusInput,
  type StatusResult,
  type StoredStatus,
} from './status';
import { planId, SEED_IDS, seedEvidence, seedProject } from './test/seedProject';

const saudi = createCalendar({ workingWeekdays: SAUDI_WEEK });

function task(id: string, duration: number, extra: Partial<ScheduleTaskEvidence> = {}): ScheduleTaskEvidence {
  return {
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
  };
}

const fs = (predecessorId: string, successorId: string) => ({ id: `${predecessorId}>${successorId}`, predecessorId, successorId, type: 'FS' as const, lag: 0, lagUnit: 'd' as const });

/**
 * Jabal Sahr clinics booking (docs/reports-and-sponsor.md section 18.2): no baseline and no budget.
 * Loading the clinic list runs 10 days from Monday 1 March 2027 to Sunday 14 March, 70% done; Clinic
 * list loaded is due on 14 March (Clause 3.2), owed to no party; Booking live, 20 days of booking
 * work later, is due on the project's finish, 30 June 2027 (Clause 3.4).
 */
function jabalSahr(over: Partial<StatusEvidence> = {}, tasks?: ScheduleTaskEvidence[]): StatusEvidence {
  const schedule: ScheduleEvidence = {
    startsOn: '2027-02-01',
    finishesOn: '2027-06-30',
    calendar: { workingWeekdays: SAUDI_WEEK, holidays: [] },
    tasks: tasks ?? [
      task('load', 10, { name: 'Load the clinic list', constraintType: 'SNET', constraintDate: '2027-03-01', percentComplete: 70, status: 'in_progress' }),
      task('loaded', 0, { name: 'Clinic list loaded', deadline: '2027-03-14', deadlineSource: 'Clause 3.2' }),
      task('booking', 20, { name: 'Open booking to patients' }),
      task('live', 0, { name: 'Booking live', deadline: '2027-06-30', deadlineSource: 'Clause 3.4' }),
    ],
    links: [fs('load', 'loaded'), fs('loaded', 'booking'), fs('booking', 'live')],
    baseline: null,
  };
  return { schedule, accepted: [], duties: [], payments: [], budget: null, confidence: [], ...over };
}

/**
 * The cost fixture (section 18.2): no baseline and no client party. A 60-day build from Sunday
 * 7 February 2027, 20% done, then Pages live, due on the project's finish, 30 December 2027 (Clause
 * 2.1). One budget line of SAR 100,000.00 counts the build, so work done is SAR 20,000.00.
 */
function costHold(spent: string): StatusEvidence {
  return {
    schedule: {
      startsOn: '2027-02-07',
      finishesOn: '2027-12-30',
      calendar: { workingWeekdays: SAUDI_WEEK, holidays: [] },
      tasks: [
        task('build', 60, { name: 'Build the booking pages', percentComplete: 20, status: 'in_progress' }),
        task('pages', 0, { name: 'Pages live', deadline: '2027-12-30', deadlineSource: 'Clause 2.1' }),
      ],
      links: [fs('build', 'pages')],
      baseline: null,
    },
    accepted: [],
    duties: [],
    payments: [],
    budget: { currency: 'SAR', lines: 1, plannedMinor: '10000000', earnedMinor: '2000000', costs: [{ on: '2027-02-28', amountMinor: spent }] },
    confidence: [],
  };
}

/** Reads the status on each working day from `from` to `to`, recording a snapshot whenever it changes, as the server does. */
function readDaily(evidenceOn: (day: string) => StatusEvidence, from: string, to: string, previous: StoredStatus | null = null): { day: string; result: StatusResult }[] {
  const out: { day: string; result: StatusResult }[] = [];
  for (let day = from; day <= to; day = saudi.nextWorkday(day)) {
    const result = projectStatus({ day, evidence: evidenceOn(day), previous });
    if (snapshotChanged(previous, result.stored)) previous = result.stored;
    out.push({ day, result });
  }
  return out;
}

const keys = (r: StatusResult, list: 'reasons' | 'building' = 'reasons') => r[list].map((x) => x.key);

describe('a contract date', () => {
  const dated = { deadline: '2027-06-15', deadlineSource: 'Clause 4.3', summary: false };

  it('keeps both dates while the contract gives two, the earlier first, and one when they agree', () => {
    const two = { ...dated, deadline: '2027-06-22', deadlineSource: 'Annex B, M4', altDeadline: '2027-06-15', altDeadlineSource: 'Clause 4.3' };
    expect(contractDatesOf(two)).toEqual([
      { date: '2027-06-15', source: 'Clause 4.3' },
      { date: '2027-06-22', source: 'Annex B, M4' },
    ]);
    expect(contractDatesOf({ ...two, altDeadline: '2027-06-22' })).toHaveLength(1);
    // Entered without saying where, the second is still one of the contract's two days: every page gives both, so both count.
    expect(contractDatesOf({ ...two, altDeadlineSource: null })).toEqual([
      { date: '2027-06-15', source: null },
      { date: '2027-06-22', source: 'Annex B, M4' },
    ]);
    expect(contractDatesOf({ ...two, deadlineSource: null, altDeadlineSource: null })).toEqual([]);
  });

  it('is read with its second date, the earlier counting', () => {
    const evidence = jabalSahr({}, [
      task('phase', 0, { name: 'Phase', deadline: '2027-03-01', deadlineSource: 'Clause 3' }),
      task('load', 5, { parentId: 'phase', name: 'Load the clinic list', deadline: '2027-03-14', deadlineSource: 'Clause 3.2', altDeadline: '2027-03-10', altDeadlineSource: 'Annex A' }),
    ]);
    const moved = moveUnfinishedWork(moveInputOf(evidence.schedule, '2027-03-08'));
    expect(contractDates(evidence, { key: null, case: 'no_baseline' }, moved)).toEqual([
      expect.objectContaining({ taskId: 'load', due: '2027-03-10', source: 'Annex A', other: { date: '2027-03-14', source: 'Clause 3.2' } }),
    ]);
  });
});

describe('the rule as written', () => {
  it('has three statuses and eight reasons, each with what it counts and how long it must hold (section 9.2)', () => {
    expect(STATUS_RULE).toEqual({ version: 1, since: '2026-12-07' });
    expect(STATUS_REASON_KEYS).toEqual(['key_date_missed', 'spent_over_budget', 'likely_after_contract', 'contract_date_missed', 'duty_missed', 'payment_overdue', 'cost_forecast_over', 'owed_work_at_risk']);
    expect(STATUS_REASON_RULES).toEqual({
      key_date_missed: { status: 'off_track', counts: 'date', holdDays: 0 },
      spent_over_budget: { status: 'off_track', counts: 'date', holdDays: 0 },
      likely_after_contract: { status: 'off_track', counts: 'figure', holdDays: 10 },
      contract_date_missed: { status: 'at_risk', counts: 'date', holdDays: 0 },
      duty_missed: { status: 'at_risk', counts: 'date', holdDays: 0 },
      payment_overdue: { status: 'at_risk', counts: 'date', holdDays: 0 },
      cost_forecast_over: { status: 'at_risk', counts: 'figure', holdDays: 10 },
      owed_work_at_risk: { status: 'at_risk', counts: 'daily', holdDays: 5 },
    });
    expect(STATUS_HOLDS).toEqual({ confidence: 5, figures: 10, clearing: 5, lookAhead: 5 });
  });
});

describe('reasons from a dated record count at once, from the day after the date', () => {
  it('a date the contract sets, until its work is done', () => {
    const on14 = projectStatus({ day: '2027-03-14', evidence: jabalSahr(), previous: null });
    expect(on14.status).toBe('on_track');
    const on15 = projectStatus({ day: '2027-03-15', evidence: jabalSahr(), previous: on14.stored });
    expect(on15).toMatchObject({ status: 'at_risk', since: '2027-03-15' });
    expect(on15.reasons).toEqual([
      expect.objectContaining({ key: 'contract_date_missed', status: 'at_risk', since: '2027-03-15', counting: true, count: 1, items: [{ taskId: 'loaded', name: 'Clinic list loaded', due: '2027-03-14', source: 'Clause 3.2', other: null, owedToParty: false }] }),
    ]);
    // Done: clears at once, with no wait.
    const done = jabalSahr({}, [
      task('load', 10, { name: 'Load the clinic list', constraintType: 'SNET', constraintDate: '2027-03-01', percentComplete: 100, status: 'done' }),
      task('loaded', 0, { name: 'Clinic list loaded', deadline: '2027-03-14', deadlineSource: 'Clause 3.2', percentComplete: 100, status: 'done' }),
      task('booking', 20, { name: 'Open booking to patients' }),
      task('live', 0, { name: 'Booking live', deadline: '2027-06-30', deadlineSource: 'Clause 3.4' }),
    ]);
    expect(projectStatus({ day: '2027-03-16', evidence: done, previous: on15.stored })).toMatchObject({ status: 'on_track', since: '2027-03-16', reasons: [] });
  });

  it('a milestone owed to a party is met once its acceptance is recorded, even before it is marked done', () => {
    const owed = (accepted: string[]) =>
      jabalSahr({ accepted }, [
        task('load', 10, { name: 'Load the clinic list', constraintType: 'SNET', constraintDate: '2027-03-01', percentComplete: 70, status: 'in_progress' }),
        task('loaded', 0, { name: 'Clinic list loaded', deadline: '2027-03-14', deadlineSource: 'Clause 3.2', owedToParty: true }),
        task('booking', 20, { name: 'Open booking to patients' }),
        task('live', 0, { name: 'Booking live', deadline: '2027-06-30', deadlineSource: 'Clause 3.4' }),
      ]);
    expect(projectStatus({ day: '2027-03-15', evidence: owed([]), previous: null }).reasons[0]).toMatchObject({ key: 'contract_date_missed', items: [{ owedToParty: true }] });
    expect(projectStatus({ day: '2027-03-15', evidence: owed(['loaded']), previous: null }).status).toBe('on_track');
  });

  it('a deadline without a source is not a date the contract sets, and of two open dates the earlier counts', () => {
    const tasks = (loaded: Partial<ScheduleTaskEvidence>) => [
      task('load', 10, { name: 'Load the clinic list', constraintType: 'SNET', constraintDate: '2027-03-01', percentComplete: 70, status: 'in_progress' }),
      task('loaded', 0, { name: 'Clinic list loaded', ...loaded }),
      task('booking', 20, { name: 'Open booking to patients' }),
      task('live', 0, { name: 'Booking live', deadline: '2027-06-30', deadlineSource: 'Clause 3.4' }),
    ];
    expect(projectStatus({ day: '2027-03-15', evidence: jabalSahr({}, tasks({ deadline: '2027-03-14' })), previous: null }).status).toBe('on_track');
    const two = projectStatus({ day: '2027-03-12', evidence: jabalSahr({}, tasks({ deadline: '2027-03-14', deadlineSource: 'Clause 3.2', altDeadline: '2027-03-10', altDeadlineSource: 'Annex A' })), previous: null });
    expect(two.reasons[0]).toMatchObject({ key: 'contract_date_missed', since: '2027-03-11', items: [{ due: '2027-03-10', source: 'Annex A', other: { date: '2027-03-14', source: 'Clause 3.2' } }] });
  });

  it('the key date: off track from the day after the project finish date, until it is done', () => {
    const r = projectStatus({ day: '2027-07-01', evidence: jabalSahr(), previous: null });
    expect(r.status).toBe('off_track');
    expect(r.reasons[0]).toMatchObject({ key: 'key_date_missed', status: 'off_track', since: '2027-07-01', items: [{ taskId: 'live', name: 'Booking live', due: '2027-06-30', source: 'Clause 3.4' }] });
    // The key date has its own reason; the missed clinic list is the other one.
    expect(keys(r)).toEqual(['key_date_missed', 'contract_date_missed']);
    expect(r.since).toBe('2027-07-01');
    // The key date counts whether or not the milestone names its clause.
    const unsourced = jabalSahr().schedule.tasks.map((t) => (t.id === 'live' ? { ...t, deadlineSource: null } : t));
    const plain = projectStatus({ day: '2027-07-01', evidence: { ...jabalSahr(), schedule: { ...jabalSahr().schedule, tasks: unsourced } }, previous: null });
    expect(plain.reasons[0]).toMatchObject({ key: 'key_date_missed', items: [{ taskId: 'live', source: null }] });
  });

  it('a finished project: its key date done after the contract date reads its actual finish, never the planned day (decision of 20 December 2026)', () => {
    // Every task done, Booking live done on 4 August 2027, 35 days after its contract date; the Schedule still plans it for June.
    const done = jabalSahr().schedule.tasks.map((t) => ({ ...t, percentComplete: 100, status: 'done' as const, ...(t.id === 'live' ? { finishedOn: '2027-08-04' } : {}) }));
    const evidence = { ...jabalSahr(), schedule: { ...jabalSahr().schedule, tasks: done } };
    const r = projectStatus({ day: '2027-08-20', evidence, previous: null });
    expect(r.forecast).toMatchObject({ case: 'finished', earliest: '2027-08-04', likely: '2027-08-04', latest: '2027-08-04', finish: '2027-08-04', against: { side: 'after' }, done: { on: '2027-08-04', days: 35 } });
    expect(r.stored.finish).toEqual({ earliest: '2027-08-04', likely: '2027-08-04', latest: '2027-08-04' });
    // Accepted on a later day: said beside the day it was done, and it moves neither that day nor the distance. On the same day there is nothing to add.
    const accepted = (acceptedOn: string) => projectStatus({ day: '2027-08-20', evidence: { ...evidence, schedule: { ...evidence.schedule, tasks: done.map((t) => (t.id === 'live' ? { ...t, acceptedOn } : t)) } }, previous: null });
    expect(accepted('2027-08-12').forecast).toEqual({ ...r.forecast, done: { on: '2027-08-04', days: 35, accepted: '2027-08-12' } });
    expect(accepted('2027-08-12').stored).toEqual(r.stored);
    expect(accepted('2027-08-04').forecast).toEqual(r.forecast);
    // A finish is a fact, not a likely date: nothing builds up for it, and nothing else counts, so it reads Finished.
    expect([...keys(r), ...keys(r, 'building')]).toEqual([]);
    expect(r.status).toBe('on_track');
    expect(shownStatus(r.status, r.forecast.case === 'finished')).toBe('finished');
    // A reason that still counts keeps its status beside the finish.
    const owed = projectStatus({ day: '2027-08-20', evidence: { ...evidence, payments: [{ id: 'p1', label: 'Payment request 2', amountMinor: '100', dueOn: '2027-08-10', paid: false }] }, previous: null });
    expect(shownStatus(owed.status, owed.forecast.case === 'finished')).toBe('at_risk');
    // Done with no day recorded: finished, with no date given in place of the planned one.
    const unknown = projectStatus({ day: '2027-08-20', evidence: { ...evidence, schedule: { ...evidence.schedule, tasks: done.map((t) => ({ ...t, finishedOn: null })) } }, previous: null });
    expect(unknown.forecast).toMatchObject({ case: 'finished', likely: null, done: { on: null, days: null } });
  });

  it('a project with no plan has no status to give, until a reason counts: it is on no track', () => {
    const none = (over: Partial<StatusEvidence> = {}) => projectStatus({ day: '2027-09-22', evidence: jabalSahr(over, []), previous: null });
    const empty = none();
    expect([empty.status, empty.forecast.case, noStatusYet(empty.status, empty.forecast.case)]).toEqual(['on_track', 'no_schedule', 'no_schedule']);
    const owed = none({ payments: [{ id: 'p1', label: 'Payment request 1', amountMinor: '100', dueOn: '2027-08-10', paid: false }] });
    expect([owed.status, noStatusYet(owed.status, owed.forecast.case)]).toEqual(['at_risk', null]);
    expect(noStatusYet('on_track', projectStatus({ day: '2027-03-10', evidence: jabalSahr(), previous: null }).forecast.case)).toBeNull();
  });

  it('a duty of ours, until it is marked done', () => {
    const evidence = jabalSahr({ duties: [{ id: 'rule-1:2027-03-11', on: '2027-03-11', label: 'Written progress report', clause: '6.2' }] });
    expect(projectStatus({ day: '2027-03-11', evidence, previous: null }).status).toBe('on_track');
    const r = projectStatus({ day: '2027-03-12', evidence, previous: null });
    expect(r.reasons).toEqual([expect.objectContaining({ key: 'duty_missed', since: '2027-03-12', items: [{ id: 'rule-1:2027-03-11', label: 'Written progress report', due: '2027-03-11', clause: '6.2' }] })]);
    expect(r.stored.reasons).toEqual([{ key: 'duty_missed', counting: true, count: 1, since: '2027-03-12', ids: ['rule-1:2027-03-11'] }]);
    // Marked done, it leaves the evidence and the reason clears at once.
    expect(projectStatus({ day: '2027-03-13', evidence: jabalSahr(), previous: r.stored })).toMatchObject({ status: 'on_track', reasons: [] });
  });

  it('a payment the client owes, until it is marked paid', () => {
    const payment = (paid: boolean) => jabalSahr({ payments: [{ id: 'pay-1', label: 'Payment request 1', amountMinor: '96000000', dueOn: '2027-03-11', paid }] });
    expect(projectStatus({ day: '2027-03-12', evidence: payment(false), previous: null }).reasons[0]).toMatchObject({ key: 'payment_overdue', since: '2027-03-12', items: [{ id: 'pay-1', amountMinor: 96000000n }] });
    expect(projectStatus({ day: '2027-03-12', evidence: payment(true), previous: null }).status).toBe('on_track');
  });

  it('costs entered beyond the whole budget: off track from the day they pass it', () => {
    const evidence = { ...costHold('3000000'), budget: { currency: 'SAR', lines: 1, plannedMinor: '10000000', earnedMinor: '2000000', costs: [{ on: '2027-02-28', amountMinor: '6000000' }, { on: '2027-03-03', amountMinor: '5000000' }] } };
    const r = projectStatus({ day: '2027-03-10', evidence, previous: null });
    expect(r.status).toBe('off_track');
    expect(r.reasons[0]).toMatchObject({ key: 'spent_over_budget', since: '2027-03-03', spentMinor: 11000000n, plannedMinor: 10000000n, currency: 'SAR', digits: 2 });
    // A larger budget brings the costs back within it: the reason clears at once.
    const larger = { ...evidence, budget: { ...evidence.budget, plannedMinor: '12000000', earnedMinor: '2400000' } };
    expect(keys(projectStatus({ day: '2027-03-11', evidence: larger, previous: r.stored }))).not.toContain('spent_over_budget');
  });
});

describe('the cost forecast holds 10 working days in a row (section 1, item 15)', () => {
  it('left uncorrected: On track through Tuesday 23 March 2027, At risk from Wednesday 24 March', () => {
    const days = readDaily(() => costHold('3000000'), '2027-03-10', '2027-03-31');
    for (const { day, result } of days) {
      expect([day, result.status]).toEqual([day, day < '2027-03-24' ? 'on_track' : 'at_risk']);
    }
    const first = days[0]!.result;
    expect(first.building).toEqual([expect.objectContaining({ key: 'cost_forecast_over', since: '2027-03-10', countsFrom: '2027-03-24', held: { days: 1, of: 10 }, forecastMinor: 15000000n, plannedMinor: 10000000n })]);
    // Friday and Saturday are no days of it.
    const held = (day: string) => projectStatus({ day, evidence: costHold('3000000'), previous: first.stored }).building[0]!.held;
    expect(['2027-03-11', '2027-03-12', '2027-03-13', '2027-03-14', '2027-03-23'].map(held)).toEqual([2, 2, 2, 3, 10].map((n) => ({ days: n, of: 10 })));
    expect(days.find((d) => d.day === '2027-03-24')!.result).toMatchObject({ since: '2027-03-24', reasons: [expect.objectContaining({ key: 'cost_forecast_over', counting: true, since: '2027-03-24', firstOn: '2027-03-10' })] });
  });

  it('corrected on Tuesday 23 March 2027, after 9 working days: the status never changes', () => {
    const days = readDaily((day) => costHold(day < '2027-03-23' ? '3000000' : '2000000'), '2027-03-10', '2027-04-30');
    expect(new Set(days.map((d) => d.result.status))).toEqual(new Set(['on_track']));
    expect(days.find((d) => d.day === '2027-03-22')!.result.building.map((b) => b.key)).toEqual(['cost_forecast_over']);
    expect(days.find((d) => d.day === '2027-03-23')!.result.building).toEqual([]);
  });

  it('is taken to have held on the days between two reads, so a status read late is dated correctly', () => {
    const first = projectStatus({ day: '2027-03-10', evidence: costHold('3000000'), previous: null });
    const late = projectStatus({ day: '2027-03-29', evidence: costHold('3000000'), previous: first.stored });
    expect(late).toMatchObject({ status: 'at_risk', since: '2027-03-24' });
  });

  it('stops counting once it has not held for 5 working days in a row, and not before', () => {
    // Counting from 24 March; corrected on 29 March: still counting through 4 April, gone from 5 April.
    const days = readDaily((day) => costHold(day < '2027-03-29' ? '3000000' : '2000000'), '2027-03-10', '2027-04-08');
    const status = (day: string) => days.find((d) => d.day === day)!.result;
    expect(status('2027-03-29').reasons[0]).toMatchObject({ key: 'cost_forecast_over', counting: true, back: { since: '2027-03-29', clearsOn: '2027-04-05' } });
    expect(status('2027-04-04').status).toBe('at_risk');
    expect(status('2027-04-05')).toMatchObject({ status: 'on_track', since: '2027-04-05', reasons: [] });
  });

  it('keeps counting through fewer than 5 days without it', () => {
    const days = readDaily((day) => costHold(day >= '2027-03-29' && day <= '2027-03-31' ? '2000000' : '3000000'), '2027-03-10', '2027-04-12');
    for (const { day, result } of days.filter((d) => d.day >= '2027-03-24')) expect([day, result.status]).toEqual([day, 'at_risk']);
    expect(days.at(-1)!.result.reasons[0]).toMatchObject({ since: '2027-03-24', back: null });
  });
});

describe('the likely finish holds 10 working days in a row', () => {
  // Jabal Sahr with Booking live due on 31 March 2027: with no baseline the earliest date, mid April, stands in for the likely finish.
  const due = (finishesOn: string): StatusEvidence => {
    const evidence = jabalSahr();
    const tasks = evidence.schedule.tasks.map((t) => (t.id === 'live' ? { ...t, deadline: finishesOn } : t));
    return { ...evidence, schedule: { ...evidence.schedule, finishesOn, tasks } };
  };

  it('builds up from the first read, counts from the eleventh working day, and clears after 5 working days back within the date', () => {
    // On 28 March the client agrees to move the date to 31 May 2027: the likely finish is back before it.
    const days = readDaily((day) => due(day < '2027-03-28' ? '2027-03-31' : '2027-05-31'), '2027-03-01', '2027-04-08');
    const at = (day: string) => days.find((d) => d.day === day)!.result;
    expect(at('2027-03-01').building).toEqual([expect.objectContaining({ key: 'likely_after_contract', since: '2027-03-01', countsFrom: '2027-03-15', contract: '2027-03-31' })]);
    expect(at('2027-03-14').status).toBe('on_track');
    // Clinic list loaded is missed from 15 March too; the likely finish makes it Off track.
    expect(at('2027-03-15')).toMatchObject({ status: 'off_track', since: '2027-03-15' });
    expect(at('2027-03-15').reasons[0]).toMatchObject({ key: 'likely_after_contract', counting: true, firstOn: '2027-03-01' });
    // Still counting through Thursday 1 April, gone from Sunday 4 April.
    expect(at('2027-03-28').reasons[0]).toMatchObject({ key: 'likely_after_contract', back: { since: '2027-03-28', clearsOn: '2027-04-04' } });
    expect(at('2027-04-01').status).toBe('off_track');
    expect(at('2027-04-04')).toMatchObject({ status: 'at_risk', since: '2027-04-04' });
    expect(keys(at('2027-04-04'))).toEqual(['contract_date_missed']);
  });
});

describe('the confidence reason holds 5 working days, counted per day, and names no one', () => {
  const atRisk = (confidence: StatusEvidence['confidence']) => jabalSahr({ confidence });

  it('counts from the working day after the fifth day', () => {
    // At risk from Sunday 7 March: 7, 8, 9, 10 and 11 March, then counting from Sunday 14 March.
    const evidence = atRisk([{ from: '2027-03-07', count: 2 }]);
    const before = projectStatus({ day: '2027-03-11', evidence, previous: null });
    expect(before.status).toBe('on_track');
    expect(before.building).toEqual([expect.objectContaining({ key: 'owed_work_at_risk', since: '2027-03-07', countsFrom: '2027-03-14', count: 2 })]);
    const after = projectStatus({ day: '2027-03-14', evidence, previous: before.stored });
    expect(after).toMatchObject({ status: 'at_risk', since: '2027-03-14' });
    expect(after.reasons[0]).toMatchObject({ key: 'owed_work_at_risk', counting: true, since: '2027-03-14', count: 2 });
  });

  it('holds its key, count and day only in the snapshot: never a task, entry or person id', () => {
    const r = projectStatus({ day: '2027-03-14', evidence: atRisk([{ from: '2027-03-07', count: 2 }]), previous: null });
    expect(r.stored.reasons).toEqual([{ key: 'owed_work_at_risk', counting: true, count: 2, since: '2027-03-14' }]);
    const building = projectStatus({ day: '2027-03-09', evidence: atRisk([{ from: '2027-03-07', count: 1 }]), previous: null });
    expect(building.stored.reasons).toEqual([{ key: 'owed_work_at_risk', counting: false, count: 1, since: '2027-03-07' }]);
  });

  it('starts again after a day without it while building up, and clears after 5 days without it once counting', () => {
    const broken = atRisk([{ from: '2027-03-07', count: 1 }, { from: '2027-03-09', count: 0 }, { from: '2027-03-10', count: 1 }]);
    expect(projectStatus({ day: '2027-03-14', evidence: broken, previous: null }).building[0]).toMatchObject({ since: '2027-03-10', countsFrom: '2027-03-17' });
    const answered = atRisk([{ from: '2027-03-07', count: 1 }, { from: '2027-03-15', count: 0 }]);
    const confidence = (day: string) => projectStatus({ day, evidence: answered, previous: null }).reasons.find((r) => r.key === 'owed_work_at_risk');
    expect(confidence('2027-03-21')).toMatchObject({ count: 1, back: { since: '2027-03-15', clearsOn: '2027-03-22' } });
    expect(confidence('2027-03-22')).toBeUndefined();
  });
});

describe('the status and its "since"', () => {
  it('is the worst that applies, dated from when it took that level', () => {
    const evidence = jabalSahr({ payments: [{ id: 'pay-1', label: 'Payment request 1', amountMinor: '1000', dueOn: '2027-03-01', paid: false }] });
    const atRisk = projectStatus({ day: '2027-03-10', evidence, previous: null });
    expect(atRisk).toMatchObject({ status: 'at_risk', since: '2027-03-02' });
    // A later reason at the same level keeps the day the level began.
    expect(projectStatus({ day: '2027-03-16', evidence, previous: atRisk.stored }).since).toBe('2027-03-02');
    // Off track from 1 July; once the key date is done the status is back at risk, from that day.
    const offTrack = projectStatus({ day: '2027-07-04', evidence, previous: atRisk.stored });
    expect(offTrack).toMatchObject({ status: 'off_track', since: '2027-07-01' });
    const doneTasks = evidence.schedule.tasks.map((t) => (t.id === 'live' ? { ...t, percentComplete: 100, status: 'done' as const } : t));
    const back = projectStatus({ day: '2027-07-06', evidence: { ...evidence, schedule: { ...evidence.schedule, tasks: doneTasks } }, previous: offTrack.stored });
    expect(back).toMatchObject({ status: 'at_risk', since: '2027-07-06' });
  });

  it('records the finish and the reasons, and a new snapshot only when they change', () => {
    const a = projectStatus({ day: '2027-03-10', evidence: jabalSahr(), previous: null });
    expect(a.stored).toMatchObject({ ruleVersion: 1, status: 'on_track', since: '2027-03-10', finish: { earliest: a.forecast.earliest, likely: null, latest: null }, reasons: [] });
    expect(snapshotChanged(null, a.stored)).toBe(true);
    expect(snapshotChanged(a.stored, projectStatus({ day: '2027-03-11', evidence: jabalSahr(), previous: a.stored }).stored)).toBe(false);
    expect(snapshotChanged(a.stored, projectStatus({ day: '2027-03-15', evidence: jabalSahr(), previous: a.stored }).stored)).toBe(true);
  });
});

describe('the evidence the server fingerprints', () => {
  it('is written as Postgres writes jsonb as text, so its SHA-256 matches the database', () => {
    expect(evidenceText({ b: 1, a: [1, 'x', null, true], cc: { z: false, yy: {} }, d: [] })).toBe('{"a": [1, "x", null, true], "b": 1, "d": [], "cc": {"z": false, "yy": {}}}');
    expect(evidenceText({ é: 1, e: 2, ab: 3 })).toBe('{"e": 2, "ab": 3, "é": 1}');
    expect(evidenceText('quote " back \\ tab \t line \n')).toBe('"quote \\" back \\\\ tab \\t line \\n"');
    expect(() => evidenceText({ amount: 1.5 })).toThrow(RangeError);
  });

  it('holds no person: the seed evidence names tasks, dates and counts only', async () => {
    const seed = await seedProject();
    const text = evidenceText(seedEvidence(seed));
    for (const id of Object.values(SEED_IDS.people)) expect(text).not.toContain(id);
  });
});

describe("Today's warning looks five working days ahead (section 10)", () => {
  it('on Jabal Sahr: from Monday 15 March 2027 the sponsor will see At risk unless Clinic list loaded is done', () => {
    const input: StatusInput = { day: '2027-03-10', evidence: jabalSahr(), previous: null };
    const ahead = foreseeStatus(input);
    expect(ahead.today.status).toBe('on_track');
    expect(ahead.worse).toMatchObject({ on: '2027-03-15', status: 'at_risk' });
    expect(ahead.worse!.reasons.map((r) => r.key)).toEqual(['contract_date_missed']);
    expect(ahead.better).toBeNull();
    // On 15 March the status is At risk since that day, and the warning is gone.
    const on15 = foreseeStatus({ day: '2027-03-15', evidence: jabalSahr(), previous: ahead.today.stored });
    expect(on15.today).toMatchObject({ status: 'at_risk', since: '2027-03-15' });
    expect(on15.worse).toBeNull();
  });

  it('shows a change for the better as a plain line', () => {
    // Counting from 24 March and corrected on 29 March: back on track from 5 April.
    const days = readDaily((day) => costHold(day < '2027-03-29' ? '3000000' : '2000000'), '2027-03-10', '2027-03-31');
    const ahead = foreseeStatus({ day: '2027-03-31', evidence: costHold('2000000'), previous: days.at(-1)!.result.stored });
    expect(ahead.today.status).toBe('at_risk');
    expect(ahead.better).toEqual({ on: '2027-04-05', status: 'on_track', reasons: [] });
    expect(ahead.worse).toBeNull();
  });

  it('cannot foresee costs beyond the budget: they follow a cost being entered', () => {
    expect(foreseeStatus({ day: '2027-03-10', evidence: costHold('3000000'), previous: null }).worse).toBeNull();
  });
});

describe('the seeded patient portal (sections 9.8 and 10; section 1, items 11 and 15)', () => {
  it('is At risk since Monday 8 March 2027 on 10 March, with the likely finish and the cost forecast not counting yet', async () => {
    const seed = await seedProject();
    const r = projectStatus({ day: '2027-03-10', evidence: seedEvidence(seed), previous: null });
    expect(r).toMatchObject({ status: 'at_risk', since: '2027-03-08' });
    expect(r.reasons).toEqual([
      expect.objectContaining({ key: 'contract_date_missed', since: '2027-03-08', items: [{ taskId: planId('m2'), name: 'Solution design accepted', due: '2027-03-07', source: 'Annex B, M2', other: null, owedToParty: true }] }),
    ]);
    expect(r.building).toEqual([
      expect.objectContaining({ key: 'likely_after_contract', since: '2027-03-10', countsFrom: '2027-03-24', likely: '2027-12-08', contract: '2027-08-31' }),
      expect.objectContaining({ key: 'cost_forecast_over', since: '2027-03-10', countsFrom: '2027-03-24', forecastMinor: 390865385n, plannedMinor: 360000000n }),
    ]);
    // Dana's "at risk" is on internal work: the confidence reason does not apply. Of the work owed or
    // dated, only Production environment ready has a check-in: Rami Aoun's "sure" on 3 March.
    expect(seedEvidence(seed).confidence).toEqual([{ from: '2027-03-03', count: 0 }]);
    expect(r.stored).toEqual({
      ruleVersion: 1,
      status: 'at_risk',
      since: '2027-03-08',
      finish: { earliest: '2027-09-26', likely: '2027-12-08', latest: '2027-12-08' },
      reasons: [
        { key: 'likely_after_contract', counting: false, count: 1, since: '2027-03-10', firstOn: '2027-03-10', absentSince: null },
        { key: 'contract_date_missed', counting: true, count: 1, since: '2027-03-08', ids: [planId('m2')] },
        { key: 'cost_forecast_over', counting: false, count: 1, since: '2027-03-10', firstOn: '2027-03-10', absentSince: null },
      ],
    });
  });

  it('reads At risk through Tuesday 23 March 2027 and Off track from Wednesday 24 March, with the cost reason counting the same day', async () => {
    const seed = await seedProject();
    const evidence = seedEvidence(seed);
    const days = readDaily(() => evidence, '2027-03-10', '2027-03-25');
    for (const { day, result } of days) {
      expect([day, result.status, keys(result, 'building')]).toEqual(
        day < '2027-03-24' ? [day, 'at_risk', ['likely_after_contract', 'cost_forecast_over']] : [day, 'off_track', []],
      );
    }
    const on24 = days.find((d) => d.day === '2027-03-24')!.result;
    expect(on24).toMatchObject({ status: 'off_track', since: '2027-03-24' });
    expect(keys(on24)).toEqual(['likely_after_contract', 'contract_date_missed', 'cost_forecast_over']);
    // Read once on 10 March and again on 24 March, with nobody opening the project in between: the same.
    const late = projectStatus({ day: '2027-03-24', evidence, previous: days[0]!.result.stored });
    expect(late).toMatchObject({ status: 'off_track', since: '2027-03-24' });
  });

  it('warns the managers from 17 March of Off track on 24 March, naming the likely finish only', async () => {
    const seed = await seedProject();
    const evidence = seedEvidence(seed);
    const days = readDaily(() => evidence, '2027-03-10', '2027-03-17');
    const warningOn = (day: string) => foreseeStatus({ day, evidence, previous: days.find((d) => d.day < day)?.result.stored ?? null }).worse;
    for (const day of ['2027-03-10', '2027-03-11', '2027-03-14', '2027-03-15', '2027-03-16']) expect([day, warningOn(day)]).toEqual([day, null]);
    const warning = warningOn('2027-03-17')!;
    expect(warning).toMatchObject({ on: '2027-03-24', status: 'off_track' });
    // The cost reason starts to count the same day, but it adds only an At risk reason.
    expect(warning.reasons.map((r) => r.key)).toEqual(['likely_after_contract']);
  });

  describe('a milestone delivered and waiting for its party (E168)', () => {
    const withDelivery = (seed: Awaited<ReturnType<typeof seedProject>>, id: string, deliveredOn: string | null) => {
      const evidence = seedEvidence(seed);
      return { ...evidence, schedule: { ...evidence.schedule, tasks: evidence.schedule.tasks.map((t) => (t.id === id ? { ...t, deliveredOn } : t)) } };
    };

    it('misses no contract date, on time or late, while the client has not answered, and misses it again once they send it back', async () => {
      const seed = await seedProject();
      const m2 = planId('m2');
      const first = projectStatus({ day: '2027-03-10', evidence: seedEvidence(seed), previous: null });
      expect(keys(first)).toEqual(['contract_date_missed']);
      for (const [on, daysAfter] of [['2027-03-07', 0], ['2027-03-09', 2]] as const) {
        const evidence = withDelivery(seed, m2, on);
        const waiting = projectStatus({ day: '2027-03-10', evidence, previous: first.stored });
        expect(waiting).toMatchObject({ status: 'on_track', since: '2027-03-10', reasons: [] });
        expect(contractDates(evidence, waiting.forecast, moveUnfinishedWork(moveInputOf(evidence.schedule, '2027-03-10'))).find((d) => d.taskId === m2)).toMatchObject({ met: false, done: false, delivered: { on, daysAfter } });
        // Sent back a month later: its delivery does not stand, and the reason is there again from the day after its date.
        const back = projectStatus({ day: '2027-04-11', evidence: withDelivery(seed, m2, null), previous: waiting.stored });
        expect(back.reasons.find((r) => r.key === 'contract_date_missed')).toMatchObject({ since: '2027-03-08', items: [{ taskId: m2, due: '2027-03-07' }] });
      }
    });

    it('the key date itself: past its contract date it is not Off track, and the likely date no longer counts against it', () => {
      const live = (deliveredOn: string | null) =>
        jabalSahr({}, [
          task('load', 10, { name: 'Load the clinic list', constraintType: 'SNET', constraintDate: '2027-03-01', percentComplete: 100, status: 'done' }),
          task('live', 0, { name: 'Booking live', deadline: '2027-06-30', deadlineSource: 'Clause 3.4', owedToParty: true, deliveredOn }),
        ]);
      const evidence = (deliveredOn: string | null) => ({ ...live(deliveredOn), schedule: { ...live(deliveredOn).schedule, links: [fs('load', 'live')] } });
      const missed = projectStatus({ day: '2027-07-04', evidence: evidence(null), previous: null });
      expect(missed).toMatchObject({ status: 'off_track' });
      expect(keys(missed)).toContain('key_date_missed');
      const waiting = projectStatus({ day: '2027-07-04', evidence: evidence('2027-06-29'), previous: null });
      expect(waiting).toMatchObject({ status: 'on_track', reasons: [], building: [] });
      expect(waiting.forecast).toMatchObject({ delivered: { on: '2027-06-29', daysAfter: 0 }, done: null });
      expect(waiting.forecast.case).not.toBe('finished');
    });
  });

  it("clears Solution design accepted's reason at once when Salma Rahman's acceptance is recorded", async () => {
    const seed = await seedProject();
    const first = projectStatus({ day: '2027-03-10', evidence: seedEvidence(seed), previous: null });
    const accepted = projectStatus({ day: '2027-03-10', evidence: { ...seedEvidence(seed), accepted: [planId('m2')] }, previous: first.stored });
    expect(accepted).toMatchObject({ status: 'on_track', since: '2027-03-10', reasons: [] });
    expect(keys(accepted, 'building')).toEqual(['likely_after_contract', 'cost_forecast_over']);
  });

  it("counts the confidence reason once an owner of work owed to the client says at risk, with no one's name in the snapshot", async () => {
    const seed = await seedProject();
    const rami = { taskId: planId('hosting'), personId: SEED_IDS.people.rami, confidence: 'at_risk' as const, percent: null, checkedOn: '2027-03-10' };
    const evidence = seedEvidence(seed, [rami]);
    expect(evidence.confidence).toEqual([{ from: '2027-03-03', count: 0 }, { from: '2027-03-10', count: 1 }]);
    const r = projectStatus({ day: '2027-03-17', evidence, previous: null });
    expect(r.reasons.map((x) => x.key)).toEqual(['contract_date_missed', 'owed_work_at_risk']);
    expect(r.reasons[1]).toMatchObject({ since: '2027-03-17', count: 1 });
    expect(JSON.stringify(r.stored)).not.toContain(planId('hosting'));
    expect(saudi.workdaysBetween('2027-03-10', '2027-03-17')).toBe(STATUS_HOLDS.confidence);
  });
});
