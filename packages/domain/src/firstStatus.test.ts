import { createCalendar, SAUDI_WEEK } from '@almodeer/schedule';
import { describe, expect, it } from 'vitest';
import type { ScheduleEvidence, ScheduleTaskEvidence } from './forecast';
import { firstStatusAhead, firstStatuses, foreseeStatus, projectStatus, STATUS_RULE, STATUS_RULE_SPRINTS, type ShownSnapshot, type StatusEvidence, type StatusResult } from './status';
import { wadiGhaim, WG_TODAY } from './test/wadiGhaim';

/** The working days of a project made on Sunday 3 January 2027. */
const saudi = createCalendar({ workingWeekdays: SAUDI_WEEK });
const FIRST = '2027-01-03';
const dayOf = (n: number) => saudi.dateAt(saudi.index(FIRST) + n - 1);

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

/** A plan as it is first made: the work, `days` long, then go-live, which the contract sets for 30 June 2027. */
function made(days: number, over: Partial<StatusEvidence> = {}): StatusEvidence {
  const schedule: ScheduleEvidence = {
    startsOn: FIRST,
    finishesOn: '2027-06-30',
    calendar: { workingWeekdays: SAUDI_WEEK, holidays: [] },
    tasks: [task('work', days, { name: 'Build the pages' }), task('live', 0, { name: 'Pages live', deadline: '2027-06-30', deadlineSource: 'Clause 2.1' })],
    links: [{ id: 'l', predecessorId: 'work', successorId: 'live', type: 'FS', lag: 0, lagUnit: 'd' }],
    baseline: null,
  };
  return { schedule, accepted: [], duties: [], payments: [], budget: null, confidence: [], ...over };
}
const LATE = made(200);
const SOON = made(40);

/** Reads the status on each of the project's working days, one plan for each. */
function readDays(plans: readonly StatusEvidence[]): StatusResult[] {
  const out: StatusResult[] = [];
  plans.forEach((evidence, i) => out.push(projectStatus({ day: dayOf(i + 1), evidence, previous: out.at(-1) ?? null })));
  return out;
}
const times = <T,>(n: number, of: T): T[] => Array.from({ length: n }, () => of);
const shown = (r: StatusResult) => r.noStatus ?? r.status;

describe('a project’s first status (section 9.3; decision E185)', () => {
  it('waits while go-live lands after its contract date, and is Off track once that has held its ten working days', () => {
    const days = readDays(times(11, LATE));
    expect(days.slice(0, 10).map(shown)).toEqual(times(10, 'building'));
    expect(days[0]!.building).toEqual([expect.objectContaining({ key: 'likely_after_contract', since: FIRST, countsFrom: dayOf(11) })]);
    expect(days[10]).toMatchObject({ status: 'off_track', noStatus: null, since: dayOf(11), building: [] });
  });

  it('is On track at once when that goes away before, from the day it does', () => {
    const [, fixed, later] = readDays([LATE, SOON, SOON]);
    expect(fixed).toMatchObject({ status: 'on_track', noStatus: null, since: dayOf(2), building: [] });
    expect(later).toMatchObject({ noStatus: null, since: dayOf(2) });
  });

  it('waits again when one edit brings it back, and the days are counted anew', () => {
    const days = readDays([LATE, SOON, ...times(11, LATE)]);
    expect(days.map(shown)).toEqual(['building', 'on_track', ...times(10, 'building'), 'off_track']);
    expect(days.at(-1)).toMatchObject({ since: dayOf(13), reasons: [{ firstOn: dayOf(3) }] });
    // The same within one day: what stands is what the last reading of it found.
    const first = projectStatus({ day: FIRST, evidence: SOON, previous: null });
    const worse = projectStatus({ day: FIRST, evidence: LATE, previous: first });
    const back = projectStatus({ day: FIRST, evidence: SOON, previous: worse });
    expect([first, worse, back].map(shown)).toEqual(['on_track', 'building', 'on_track']);
    expect(back.first).toEqual(first.first);
  });

  it('is there to stay once "On track" has stood for ten working days: a later reason changes it only when its days are over', () => {
    const at = (n: number) => readDays([...times(n, SOON), LATE]).at(-1)!;
    expect([9, 10].map((n) => shown(at(n)))).toEqual(['building', 'on_track']);
    expect(at(10)).toMatchObject({ since: FIRST, building: [{ key: 'likely_after_contract' }] });
    expect(readDays([...times(10, SOON), ...times(11, LATE)]).map(shown)).toEqual([...times(20, 'on_track'), 'off_track']);
  });

  it('is there from the day a reason counts at once, and no reason still building up takes it away', () => {
    const owed = (paid: boolean) => ({ payments: [{ id: 'p', label: 'Payment request 1', amountMinor: '100', dueOn: '2027-01-02', paid }] });
    const [late, paid, next] = readDays([made(200, owed(false)), made(200, owed(true)), LATE]);
    expect(late).toMatchObject({ status: 'at_risk', noStatus: null, since: FIRST, building: [{ key: 'likely_after_contract' }] });
    expect([paid, next].map((r) => shown(r!))).toEqual(['on_track', 'on_track']);
  });

  it('waits for the owners’ answers in the same way, for their five days', () => {
    const asked = made(40, { confidence: [{ from: FIRST, count: 1 }] });
    const days = readDays(times(6, asked));
    expect(days.map(shown)).toEqual([...times(5, 'building'), 'at_risk']);
    expect(days[0]!.building).toEqual([expect.objectContaining({ key: 'owed_work_at_risk', countsFrom: dayOf(6) })]);
    const eased = made(40, { confidence: [{ from: FIRST, count: 1 }, { from: dayOf(3), count: 0 }] });
    expect(readDays([asked, asked, eased]).map(shown)).toEqual(['building', 'building', 'on_track']);
  });

  it('says why it can’t be there where the plan itself can’t say when the project finishes', () => {
    const unlinked = made(200, { schedule: { ...LATE.schedule, links: [] }, confidence: [{ from: FIRST, count: 1 }] });
    expect(readDays([unlinked, LATE, SOON]).map(shown)).toEqual(['unlinked', 'building', 'on_track']);
    // Linked once it has a status, it has it from the day it had.
    const days = readDays([...times(11, SOON), { ...SOON, schedule: unlinked.schedule }, SOON, LATE]);
    expect(days.slice(-3).map((r) => [shown(r), r.since])).toEqual([['unlinked', FIRST], ['on_track', FIRST], ['on_track', FIRST]]);
  });

  it('is still there for a day before the latest reading, when the project’s clock is set back', () => {
    const back = projectStatus({ day: dayOf(11), evidence: LATE, previous: { stored: null, first: firstStatuses([{ day: FIRST, ruleVersion: STATUS_RULE.version, status: 'on_track', finish: { earliest: '2027-02-25', likely: null }, building: false }], saudi)[0]! } });
    expect(back).toMatchObject({ status: 'on_track', noStatus: null, building: [{ key: 'likely_after_contract' }] });
  });

  it('is foreseen like any change for the worse, and is never called a change for the better', () => {
    const days = readDays(times(8, LATE));
    const ahead = foreseeStatus({ day: dayOf(8), evidence: LATE, previous: days[6]! }, undefined, days[7]);
    expect(ahead).toMatchObject({ worse: { on: dayOf(11), status: 'off_track' }, better: null });
  });
});

describe('on the day the rule comes in', () => {
  /** A project as version 1 recorded it: "On track", with go-live's lateness building up since its day. */
  const recorded = (day: string, building: boolean): ShownSnapshot => ({ day, ruleVersion: 1, status: 'on_track', finish: { earliest: '2027-10-10', likely: null }, building });
  const before = (rows: ShownSnapshot[], since: string) => {
    const old = projectStatus({ day: since, evidence: rows.at(-1)!.building ? LATE : SOON, previous: null });
    return { stored: { ...old.stored, ruleVersion: 1 }, first: firstStatuses(rows, saudi).at(-1)! };
  };

  it('has no status yet in its first days, while the days recorded before keep the word they had', () => {
    const rows = [recorded(FIRST, true)];
    expect(firstStatuses(rows, saudi)).toEqual([{ from: null, none: false }]);
    const now = projectStatus({ day: dayOf(5), evidence: LATE, previous: before(rows, FIRST) });
    expect(now).toMatchObject({ ruleVersion: STATUS_RULE.version, noStatus: 'building', building: [{ since: FIRST, countsFrom: dayOf(11) }] });
    expect(firstStatuses([...rows, { ...recorded(dayOf(5), true), ruleVersion: now.ruleVersion }], saudi)).toEqual([{ from: null, none: false }, now.first]);
  });

  it('keeps its status where "On track" had stood for ten working days, and where a reason had counted', () => {
    const stood = projectStatus({ day: dayOf(12), evidence: LATE, previous: before([recorded(FIRST, false)], FIRST) });
    expect(stood).toMatchObject({ status: 'on_track', noStatus: null, since: FIRST, building: [{ key: 'likely_after_contract' }] });
    const counted = firstStatuses([{ ...recorded(FIRST, true), status: 'at_risk' }, recorded(dayOf(2), true)], saudi);
    expect(counted).toEqual(times(2, { from: FIRST, none: false }));
  });

  it('is read by the version of its last day where the project was archived before', () => {
    const early = projectStatus({ day: '2026-12-30', evidence: LATE, previous: null });
    expect(early).toMatchObject({ ruleVersion: 1, status: 'on_track', noStatus: null, building: [{ key: 'likely_after_contract' }] });
    const sprints = wadiGhaim('demo').evidenceOn(WG_TODAY);
    expect(['2026-12-30', FIRST].map((day) => projectStatus({ day, evidence: sprints, previous: null }).ruleVersion)).toEqual([2, STATUS_RULE_SPRINTS.version]);
  });
});

describe('what a project without a status yet will be told', () => {
  it('names each reason by the day it counts from, with the status that day brings', () => {
    const budget = { currency: 'SAR', lines: 1, plannedMinor: '10000000', earnedMinor: '2000000', costs: [{ on: '2026-12-31', amountMinor: '3000000' }] };
    const [, r] = readDays([made(200, { budget }), made(200, { budget, confidence: [{ from: dayOf(2), count: 1 }] })]);
    expect(firstStatusAhead(r!.building).map(({ on, status, reasons }) => [on, status, reasons.map(({ key }) => key)])).toEqual([
      [dayOf(7), 'at_risk', ['owed_work_at_risk']],
      [dayOf(11), 'off_track', ['likely_after_contract', 'cost_forecast_over']],
    ]);
    expect(firstStatusAhead([])).toEqual([]);
  });
});
