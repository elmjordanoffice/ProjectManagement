import { createCalendar, plannedPercentAt, SAUDI_WEEK } from '@almodeer/schedule';
import { describe, expect, it } from 'vitest';
import { finishForecast, type ScheduleEvidence, type ScheduleTaskEvidence } from './forecast';
import { calendarDaysBetween } from './workCalendar';
import { planId, seedProject } from './test/seedProject';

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

const progress = (percentComplete: number): Partial<ScheduleTaskEvidence> => ({ percentComplete, status: percentComplete === 100 ? 'done' : percentComplete > 0 ? 'in_progress' : 'not_started' });

/**
 * A 30-day build from Sunday 3 January 2027, then the key milestone due on the project's finish
 * date. The baseline was saved as planned: the build from 3 January to 11 February.
 */
function project(build: Partial<ScheduleTaskEvidence> = {}, over: Partial<ScheduleEvidence> = {}): ScheduleEvidence {
  return {
    startsOn: '2027-01-03',
    finishesOn: '2027-03-31',
    calendar: { workingWeekdays: SAUDI_WEEK, holidays: [] },
    tasks: [task('build', 30, build), task('live', 0, { name: 'Live', deadline: '2027-03-31', deadlineSource: 'Clause 3' })],
    links: [{ id: 'l1', predecessorId: 'build', successorId: 'live', type: 'FS', lag: 0, lagUnit: 'd' }],
    baseline: { savedOn: '2027-01-01', tasks: { build: { start: '2027-01-03', finish: '2027-02-11', duration: 30 }, live: { start: '2027-02-11', finish: '2027-02-11', duration: 0 } } },
    ...over,
  };
}

// Monday 1 February 2027 is 21 working days after the build started: enough to measure a pace.
const FEB_1 = '2027-02-01';

describe('the finish forecast', () => {
  it('gives the earliest date from the moved Schedule and the likely date at the pace so far', () => {
    // 21 days planned by today; 12 of the 30 done, a pace of 12/21. The build still finishes on
    // 11 February in the plan, so nothing moves and 8 working days are left.
    const f = finishForecast(project(progress(40)), FEB_1);
    expect(f).toMatchObject({ case: 'range', key: { taskId: 'live', name: 'Live' }, contract: { date: '2027-03-31', source: 'Clause 3' }, baselineSavedOn: '2027-01-01' });
    expect(f.earliest).toBe('2027-02-11');
    expect(f.pace).toEqual({ doneDays: 12, plannedDays: 21, value: 12 / 21 });
    expect(f.remaining).toBe(8);
    // 8 / (12/21) is 14 exactly.
    expect(f.needed).toBe(14);
    expect(f.likely).toBe('2027-02-21');
    // At 33%, 9.9 days of the 21: the 8 days take 16.97, rounded up to 17.
    expect(finishForecast(project(progress(33)), FEB_1).needed).toBe(17);
    expect(f.latest).toBe(f.likely);
    expect(f.finish).toBe(f.likely);
    expect(f.against).toEqual({ side: 'before', days: calendarDaysBetween(f.likely!, '2027-03-31'), workingDays: saudi.workdaysBetween(f.likely!, '2027-03-31') });
    expect(f.oneDate).toBe(false);
  });

  it('gives one date when the pace is 1, and counts the working days to or past the contract date', () => {
    const ahead = finishForecast(project(progress(80)), FEB_1);
    expect(ahead.pace!.value).toBe(1);
    expect(ahead.oneDate).toBe(true);
    expect(ahead.likely).toBe(ahead.earliest);
    const onTime = finishForecast(project(progress(80), { finishesOn: ahead.earliest, tasks: [task('build', 30, progress(80)), task('live', 0, { name: 'Live', deadline: ahead.earliest, deadlineSource: 'Clause 3' })] }), FEB_1);
    expect(onTime.against).toEqual({ side: 'on', days: 0, workingDays: 0 });
    const late = finishForecast(project(progress(80), { finishesOn: '2027-02-08', tasks: [task('build', 30, progress(80)), task('live', 0, { name: 'Live', deadline: '2027-02-08', deadlineSource: 'Clause 3' })] }), FEB_1);
    expect(late.against).toEqual({ side: 'after', days: calendarDaysBetween('2027-02-08', late.likely!), workingDays: saudi.workdaysBetween('2027-02-08', late.likely!) });
  });

  it('leaves out work that waits for something unfinished, and tasks added after the baseline', () => {
    // The test task waits for the build; the extra task was added after the baseline was saved.
    const evidence = project(progress(40), {
      tasks: [task('build', 30, progress(40)), task('test', 10), task('extra', 5, progress(100)), task('live', 0, { name: 'Live', deadline: '2027-03-31', deadlineSource: 'Clause 3' })],
      links: [
        { id: 'l1', predecessorId: 'build', successorId: 'test', type: 'FS', lag: 0, lagUnit: 'd' },
        { id: 'l2', predecessorId: 'test', successorId: 'live', type: 'FS', lag: 0, lagUnit: 'd' },
      ],
      baseline: {
        savedOn: '2027-01-01',
        tasks: { build: { start: '2027-01-03', finish: '2027-02-11', duration: 30 }, test: { start: '2027-01-17', finish: '2027-01-28', duration: 10 } },
      },
    });
    expect(finishForecast(evidence, FEB_1).pace).toEqual({ doneDays: 12, plannedDays: 21, value: 12 / 21 });
  });

  it('measures the Schedule against the project finish date when no milestone carries it', () => {
    const evidence = project(progress(40), { tasks: [task('build', 30, progress(40)), task('live', 0, { name: 'Live' })] });
    const f = finishForecast(evidence, FEB_1);
    expect(f.key).toBeNull();
    expect(f.contract).toEqual({ date: '2027-03-31', source: null });
    const none = finishForecast({ ...evidence, finishesOn: null }, FEB_1);
    expect(none.contract).toBeNull();
    expect(none.against).toBeNull();
    expect(none.likely).toBe(f.likely);
  });

  describe('with too little data', () => {
    it('gives the earliest date alone with no baseline', () => {
      const f = finishForecast(project(progress(40), { baseline: null }), FEB_1);
      expect(f).toMatchObject({ case: 'no_baseline', likely: null, latest: null, pace: null, baselineSavedOn: null });
      expect(f.finish).toBe(f.earliest);
      expect(f.against!.side).toBe('before');
    });

    it('measures no pace before 20 working days since the baseline first task started', () => {
      // Thursday 28 January is the 19th working day.
      expect(finishForecast(project(progress(40)), '2027-01-28').case).toBe('too_early');
      expect(finishForecast(project(progress(40)), '2027-01-31').case).toBe('range');
    });

    it('measures no pace before the baseline has planned 5% of its work by today', () => {
      // A long second task makes the build's 21 planned days less than 5% of the baseline's work.
      const evidence = project(progress(40), {
        tasks: [task('build', 30, progress(40)), task('long', 400), task('live', 0, { name: 'Live', deadline: '2027-03-31', deadlineSource: 'Clause 3' })],
        baseline: { savedOn: '2027-01-01', tasks: { build: { start: '2027-01-03', finish: '2027-02-11', duration: 30 }, long: { start: '2027-03-01', finish: '2028-09-06', duration: 400 } } },
      });
      expect(finishForecast(evidence, FEB_1).case).toBe('too_early');
    });

    it('gives no likely date at a pace below 0.2, and counts it as after the contract date', () => {
      // 4 of 21 planned days done is a pace of 0.19.
      const f = finishForecast(project({ percentComplete: 13, status: 'in_progress' }), FEB_1);
      expect(f).toMatchObject({ case: 'too_slow', likely: null, finish: null, against: { side: 'after', days: null, workingDays: null } });
      expect(f.pace!.doneDays).toBe(3.9);
      expect(finishForecast(project({ percentComplete: 14, status: 'in_progress' }), FEB_1).case).toBe('range');
    });

    it('says so when there is no Schedule', () => {
      const f = finishForecast(project({}, { tasks: [], links: [], baseline: null }), FEB_1);
      expect(f).toMatchObject({ case: 'no_schedule', earliest: null, likely: null, finish: null, contract: null });
    });
  });
});

describe('the seeded patient portal on 10 March 2027 (section 6.4)', () => {
  it('is likely to finish on 8 December 2027; 26 September 2027 if the rest goes to plan', async () => {
    const seed = await seedProject();
    const f = finishForecast(seed.schedule, seed.plan.today);
    expect(f).toMatchObject({
      case: 'range',
      key: { taskId: planId('m6'), name: 'Go-live' },
      contract: { date: '2027-08-31', source: 'Clause 4.4' },
      earliest: '2027-09-26',
      likely: '2027-12-08',
      latest: '2027-12-08',
      pace: { doneDays: 36.5, plannedDays: 50, value: 0.73 },
      remaining: 142,
      needed: 195,
      baselineSavedOn: '2026-12-01',
      // How late is said in calendar days; the working days between are an amount of work.
      against: { side: 'after', days: 99, workingDays: saudi.workdaysBetween('2027-08-31', '2027-12-08') },
    });
  });

  it('would double count the build delay with earned schedule over the whole baseline: a pace of 0.424, 335 days and 21 June 2028', async () => {
    const seed = await seedProject();
    const { plan } = seed;
    const leaves = plan.tasks.filter((t) => !plan.tasks.some((c) => c.parentId === t.id));
    const done = leaves.reduce((a, t) => a + (t.percentComplete * t.duration) / 100, 0);
    const plannedBy = (day: string) => leaves.reduce((a, t) => a + (plannedPercentAt(plan.baseline.tasks[t.id]!, day, saudi) * plan.baseline.tasks[t.id]!.duration) / 100, 0);
    const elapsed = saudi.workdaysBetween('2027-01-10', plan.today);
    // How far along the baseline the work done would sit, between whole days.
    let whole = 0;
    while (plannedBy(saudi.addWorkdays('2027-01-10', whole + 1)) <= done) whole++;
    const at = plannedBy(saudi.addWorkdays('2027-01-10', whole));
    const next = plannedBy(saudi.addWorkdays('2027-01-10', whole + 1));
    const pace = (whole + (done - at) / (next - at)) / elapsed;
    expect(pace.toFixed(3)).toBe('0.424');
    const needed = Math.ceil(142 / pace);
    expect(needed).toBe(335);
    expect(saudi.addWorkdays(plan.today, needed)).toBe('2028-06-21');
  });
});
