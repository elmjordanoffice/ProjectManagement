import { createCalendar, plannedPercentAt, SAUDI_WEEK } from '@almodeer/schedule';
import { describe, expect, it } from 'vitest';
import { finishOf } from './finish';
import { finishForecast, withOwnDay, type ScheduleEvidence, type ScheduleTaskEvidence } from './forecast';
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
  it('knows go-live by the milestone it is, and not by a date that is the same', () => {
    const both = project(progress(40));
    const same = { ...both, tasks: [...both.tasks, task('papers', 0, { name: 'Papers', deadline: '2027-03-31', deadlineSource: 'Clause 9', constraintType: 'SNET', constraintDate: '2027-03-20' })] };
    expect(finishForecast(same, FEB_1).key?.taskId).toBe('papers');
    expect(finishForecast({ ...same, goLiveId: 'live' }, FEB_1)).toMatchObject({ key: { taskId: 'live' }, contract: { date: '2027-03-31', source: 'Clause 3' }, earliest: '2027-02-11' });
  });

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

  describe('work that was freed (E180)', () => {
    // The build was to be done by 11 February, and the test, 20 days, by 11 March. The build takes until Monday 8 March.
    const MAR_8 = '2027-03-08';
    const built = { ...progress(100), startedOn: '2027-01-03', finishedOn: MAR_8 };
    const at = (build: Partial<ScheduleTaskEvidence>, test: Partial<ScheduleTaskEvidence> = {}, type: 'FS' | 'SS' = 'FS') =>
      project(build, {
        tasks: [task('build', 30, build), task('test', 20, test), task('live', 0, { name: 'Live', deadline: '2027-03-31', deadlineSource: 'Clause 3' })],
        links: [
          { id: 'l1', predecessorId: 'build', successorId: 'test', type, lag: 0, lagUnit: 'd' },
          { id: 'l2', predecessorId: 'test', successorId: 'live', type: 'FS', lag: 0, lagUnit: 'd' },
        ],
        baseline: { savedOn: '2027-01-01', tasks: { build: { start: '2027-01-03', finish: '2027-02-11', duration: 30 }, test: { start: '2027-02-14', finish: '2027-03-11', duration: 20 } } },
      });

    it('owes only the days since what it waited for was done, so finishing that never makes the date later', () => {
      const before = finishForecast(at({ ...progress(90), startedOn: '2027-01-03' }), MAR_8);
      expect(before.pace).toEqual({ doneDays: 27, plannedDays: 30, value: 0.9 });
      // The baseline planned 16 of the test's days by 8 March; it could not have had one of them.
      const done = finishForecast(at(built), MAR_8);
      expect(done.pace).toEqual({ doneDays: 30, plannedDays: 30, value: 1 });
      expect(done.likely! <= before.likely!).toBe(true);
    });

    it('owes a day more for each day it is left alone, up to what the baseline planned, and the date moves later by more than the days that passed', () => {
      // From Tuesday 9 March, the first working day after the build. On Sunday 14 March three days are gone.
      expect(finishForecast(at(built), '2027-03-09').pace!.plannedDays).toBe(30);
      expect(finishForecast(at(built), '2027-03-10').pace!.plannedDays).toBe(31);
      const later = finishForecast(at(built), '2027-03-14');
      expect(later.pace).toEqual({ doneDays: 30, plannedDays: 33, value: 30 / 33 });
      const first = finishForecast(at(built), '2027-03-09');
      expect(first.likely).toBe(first.earliest);
      expect(saudi.workdaysBetween(first.earliest!, later.earliest!)).toBe(3);
      expect(saudi.workdaysBetween(first.likely!, later.likely!)).toBeGreaterThan(3);
      expect(finishForecast(at(built), '2027-06-01').pace!.plannedDays).toBe(50);
    });

    it('owes no more once it is begun or done than it did before, and what it got done counts', () => {
      const on = '2027-03-14';
      expect(finishForecast(at(built, { ...progress(10), startedOn: on }), on).pace).toEqual({ doneDays: 32, plannedDays: 33, value: 32 / 33 });
      expect(finishForecast(at(built, { ...progress(100), startedOn: on, finishedOn: on }), on).pace).toEqual({ doneDays: 50, plannedDays: 33, value: 1 });
    });

    it('counts from its own start where it was begun before what it waited for was done', () => {
      // Begun on Monday 1 March, a week before the build was done: five days gone by 8 March, 1 March not among them.
      expect(finishForecast(at({ ...progress(90), startedOn: '2027-01-03' }, { ...progress(20), startedOn: '2027-03-01' }), MAR_8).pace).toEqual({ doneDays: 31, plannedDays: 34, value: 31 / 34 });
      expect(finishForecast(at(built, { ...progress(20), startedOn: '2027-03-01' }), MAR_8).pace!.plannedDays).toBe(34);
    });

    it('is free from the day the work before began, across a start-to-start link', () => {
      expect(finishForecast(at({ ...progress(90), startedOn: '2027-03-01' }, {}, 'SS'), MAR_8).pace!.plannedDays).toBe(34);
      // Done with no day of its start recorded: it had begun by the day it was done.
      expect(finishForecast(at({ ...progress(100), finishedOn: '2027-03-01' }, {}, 'SS'), MAR_8).pace!.plannedDays).toBe(34);
    });

    it('is never blamed where no day is recorded for what it waited for', () => {
      expect(finishForecast(at({ ...progress(100), startedOn: null, finishedOn: null }), MAR_8).pace).toEqual({ doneDays: 30, plannedDays: 30, value: 1 });
      // Months later there is still nothing to say how long it has been free.
      expect(finishForecast(at(progress(100)), '2027-06-01').pace!.plannedDays).toBe(30);
      // Work that was under way before its record began counts as it was planned: 16 days by 8 March.
      expect(finishForecast(at(progress(100), progress(20)), MAR_8).pace!.plannedDays).toBe(46);
    });

    it('is free from the day a milestone was accepted, not from the day it was delivered (E164)', () => {
      const delivered = { ...progress(100), startedOn: '2027-01-03', finishedOn: '2027-02-28', countedDoneOn: MAR_8 };
      expect(finishForecast(at(delivered), MAR_8).pace!.plannedDays).toBe(30);
      // Accepted with no day on record, or marked done with none.
      expect(finishForecast(at({ ...delivered, countedDoneOn: null }), MAR_8).pace!.plannedDays).toBe(30);
    });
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

  it('is never likely to finish later for work done today: the design document, the prototype, the review, the acceptance (E180)', async () => {
    const seed = await seedProject();
    const today = seed.plan.today;
    const on = (done: string[], day = today) =>
      finishForecast({ ...seed.schedule, tasks: seed.schedule.tasks.map((t) => (done.some((k) => planId(k) === t.id) ? { ...t, ...progress(100), finishedOn: today } : t)) }, day);
    // Before, these gave 16 December, 29 November, 30 September, 9 November and, for the milestone alone, 22 February 2028: what each
    // freed brought in all the days the baseline had planned for it by today, though nobody could have begun it.
    expect(on([]).likely).toBe('2027-12-08');
    expect(on(['sdd']).likely).toBe('2027-11-01');
    expect(on(['sdd', 'ux']).likely).toBe('2027-09-14');
    expect(on(['sdd', 'ux', 'review']).likely).toBe('2027-09-01');
    // The acceptance stands on today, the day it was done, so the build is free from tomorrow, as it was while that was still to come.
    expect(on(['sdd', 'ux', 'review', 'm2']).likely).toBe('2027-09-01');
    // The acceptance alone frees the build too: what is still open before it no longer holds it back (E192).
    expect(on(['m2']).likely).toBe('2027-11-07');
    // The build is free from then on. Left alone for two weeks, it makes the date later: 29 November.
    expect(on(['sdd', 'ux', 'review', 'm2'], '2027-03-24')).toMatchObject({ earliest: '2027-09-14', likely: '2027-11-29' });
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

describe('a contract date on a day off', () => {
  const off = { on: '2027-05-15', by: '2027-05-13', holiday: false };
  const live = (on: string | null) => {
    const plan = project(progress(100), { finishesOn: off.by });
    return { ...plan, tasks: plan.tasks.map((t) => (t.id === 'live' ? { ...t, deadline: off.by, deadlineSource: 'Annex B, B.5', ...(on ? { ...progress(100), finishedOn: on } : {}) } : t)) };
  };
  const said = (on: string) => withOwnDay(finishForecast(live(on), '2027-06-01'), off);

  it('is what a finished project is counted to, in every sentence that names it', () => {
    // The Saturday the contract gives is on its date, and not two days after it.
    expect(said('2027-05-15')).toMatchObject({ case: 'finished', contract: { date: off.by, off }, done: { on: '2027-05-15', days: 0 }, against: { side: 'on', days: 0 } });
    expect(said('2027-05-20')).toMatchObject({ done: { days: 5 }, against: { side: 'after', days: 5 } });
    expect(said('2027-05-13')).toMatchObject({ done: { days: -2 }, against: { side: 'before', days: 2 } });
    expect(finishOf(said('2027-05-20')).finished).toEqual({ on: '2027-05-20', days: 5 });
  });

  it('is what the sentences of a forecast count to, while how late it lands counts from the working day before', () => {
    const f = finishForecast(live(null), '2027-05-16');
    expect(f).toMatchObject({ earliest: '2027-05-16', against: { side: 'after', days: 3 } });
    expect(withOwnDay(f, off).against).toMatchObject({ side: 'after', days: 1 });
    expect(finishOf(withOwnDay(f, off)).restToPlan).toEqual({ on: '2027-05-16', days: 3 });
  });

  it('changes nothing for whoever isn’t told it, or where there is no date', () => {
    const f = finishForecast(live('2027-05-20'), '2027-06-01');
    expect(withOwnDay(f, undefined)).toBe(f);
    expect(withOwnDay({ ...f, contract: null }, off).contract).toBeNull();
  });
});
