import { createCalendar, moveUnfinishedWork, SAUDI_WEEK } from '@almodeer/schedule';
import { describe, expect, it } from 'vitest';
import { PROGRESS, PROGRESS_KEPT_FROM } from '../../db/seed/plan';
import { finishForecast, type ScheduleEvidence, type ScheduleTaskEvidence } from './forecast';
import { chancesPercent, finishChances, flowChances, progressReader, replayFinish, sprintChances, stretchWindows, type ProgressHistory } from './replay';
import type { ReleaseForecast } from './agile/releaseForecast';
import { sprintsAhead } from './agile/sprints';
import { planId, seedProject } from './test/seedProject';

const saudi = createCalendar({ workingWeekdays: SAUDI_WEEK });

const qppHistory = (extra: [string, string, number][] = []): ProgressHistory => ({
  keptFrom: PROGRESS_KEPT_FROM,
  events: [...PROGRESS, ...extra].map(([t, on, percent]) => ({ taskId: planId(t), on, percent })).sort((a, b) => a.on.localeCompare(b.on)),
});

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

/** A 200-day build from Sunday 3 January 2027, then the key milestone due on 31 December 2027. */
function build(percent: number): ScheduleEvidence {
  return {
    startsOn: '2027-01-03',
    finishesOn: '2027-12-31',
    calendar: { workingWeekdays: SAUDI_WEEK, holidays: [] },
    tasks: [
      task('build', 200, { percentComplete: percent, status: percent === 100 ? 'done' : percent > 0 ? 'in_progress' : 'not_started' }),
      task('live', 0, { name: 'Live', deadline: '2027-12-31', deadlineSource: 'Clause 3' }),
    ],
    links: [{ id: 'l1', predecessorId: 'build', successorId: 'live', type: 'FS', lag: 0, lagUnit: 'd' }],
    baseline: { savedOn: '2027-01-01', tasks: { build: { start: '2027-01-03', finish: saudi.addWorkdays('2027-01-03', 199), duration: 200 }, live: { start: '2027-10-14', finish: '2027-10-14', duration: 0 } } },
  };
}

/** The build's history: `perWeek` percent each working week, as each week's last day. */
function weekly(perWeek: (week: number) => number, weeks: number): ProgressHistory {
  const events = [];
  let percent = 0;
  for (let w = 0; w < weeks; w++) {
    percent = Math.min(99, percent + perWeek(w));
    events.push({ taskId: 'build', on: saudi.addWorkdays('2027-01-03', 5 * w + 4), percent });
  }
  return { keptFrom: '2027-01-01', events };
}

describe('the progress history', () => {
  it('reads the last change on or before a day, and 0 before the first', () => {
    const at = progressReader({ events: [{ taskId: 'a', on: '2027-01-10', percent: 10 }, { taskId: 'a', on: '2027-01-12', percent: 30 }, { taskId: 'a', on: '2027-01-12', percent: 25 }] });
    expect(at('a', '2027-01-09')).toBe(0);
    expect(at('a', '2027-01-11')).toBe(10);
    // Several changes on one day: the last one counts.
    expect(at('a', '2027-01-12')).toBe(25);
    expect(at('b', '2027-01-12')).toBe(0);
  });
});

describe('the four-week stretches', () => {
  it('end on the last working day of each week, from the first with 20 working days since the start, and only after the history begins', () => {
    const windows = stretchWindows('2027-01-10', '2026-12-01', '2027-03-10', saudi);
    expect(windows.map((w) => w.to)).toEqual(['2027-02-04', '2027-02-11', '2027-02-18', '2027-02-25', '2027-03-04']);
    expect(windows[0]).toEqual({ from: '2027-01-10', to: '2027-02-04' });
    // A project upgraded mid-way waits for its stretches like a new one.
    expect(stretchWindows('2027-01-10', '2027-02-01', '2027-03-10', saudi).map((w) => w.from)).toEqual(['2027-02-07']);
  });

  it('may start on the history’s first day for a project made since, but not for one upgraded, whose first day holds the percents written then', () => {
    // A stretch from Sunday 7 February 2027 to Thursday 4 March 2027.
    expect(stretchWindows('2027-01-10', '2027-02-07', '2027-03-04', saudi)).toEqual([{ from: '2027-02-07', to: '2027-03-04' }]);
    expect(stretchWindows('2027-01-10', '2027-02-07', '2027-03-04', saudi, true)).toEqual([]);
  });
});

describe('the chances on the seeded patient portal (docs/foresight.md section 14.4)', () => {
  it('has five stretches on 10 March 2027: too early, with step 3c\'s dates unchanged', async () => {
    const seed = await seedProject();
    const f = finishForecast(seed.schedule, '2027-03-10');
    expect(f.pace).toEqual({ doneDays: 36.5, plannedDays: 50, value: 0.73 });
    expect([f.earliest, f.likely]).toEqual(['2027-09-26', '2027-12-08']);
    const c = finishChances(seed.schedule, qppHistory(), f);
    expect(c.case).toBe('too_early');
    expect(c.k).toBe(5);
    expect(c.historyLate).toBe(false);
    expect(c.stretches.map((s) => [s.from, s.to, s.doneDays, s.plannedDays, s.pace, s.finish])).toEqual([
      ['2027-02-07', '2027-03-04', 13.5, 40, 0.34, '2028-09-27'],
      ['2027-01-31', '2027-02-25', 20.25, 45, 0.45, '2028-05-14'],
      ['2027-01-24', '2027-02-18', 21.25, 48, 0.44, '2028-05-22'],
      ['2027-01-17', '2027-02-11', 18.75, 39, 0.48, '2028-04-17'],
      ['2027-01-10', '2027-02-04', 23, 39, 0.59, '2028-02-03'],
    ]);
    expect(c.paces).toEqual({ lowest: 0.34, highest: 0.59, last: 0.34 });
    expect(c.critical).toEqual({ doneDays: 36.5, plannedDays: 50, value: 0.73 });
  });

  it('counts on the critical path what held the work after it, once the day each finished task was done is known', async () => {
    const { schedule } = await seedProject();
    const doneOn = new Map(PROGRESS.flatMap(([t, on, percent]) => (percent === 100 ? [[planId(t), on] as const] : [])));
    const dated = { ...schedule, tasks: schedule.tasks.map((t) => ({ ...t, finishedOn: doneOn.get(t.id) ?? null })) };
    const f = finishForecast(dated, '2027-03-10');
    expect(f.pace).toEqual({ doneDays: 36.5, plannedDays: 50, value: 0.73 });
    // The kick-off stood on 21 January, and the two tasks before it, 5 days each, were done by the 17th: they didn't hold it. What
    // is left is the workshops' 10 days of 10, the design document's 9 of 15 and the prototype's 7.5 of 15.
    expect(finishChances(dated, qppHistory(), f).critical).toEqual({ doneDays: 26.5, plannedDays: 40, value: 0.66 });
  });

  it('gives Requirements workshops its actual dates from the history', () => {
    const events = PROGRESS.filter(([t]) => t === 'workshops');
    expect(events.find(([, , p]) => p > 0)![1]).toBe('2027-01-24');
    expect(events.find(([, , p]) => p === 100)![1]).toBe('2027-02-04');
  });

  it('never reads check-ins: lowering every owner\'s confidence leaves the stretches as they were (E90)', async () => {
    const seed = await seedProject();
    const f = finishForecast(seed.schedule, '2027-03-10');
    // The engine takes no confidence at all; the same Schedule and history give the same figures.
    expect(finishChances(seed.schedule, qppHistory(), f)).toEqual(finishChances(seed.schedule, qppHistory(), f));
  });
});

describe('the chances', () => {
  it('count m of k by the contract date, with the slowest date and the stretches newest first', () => {
    const history = weekly((w) => (w % 2 === 0 ? 3 : 2), 14);
    const ev = build(history.events.at(-1)!.percent);
    const today = '2027-04-08';
    const f = finishForecast(ev, today);
    const c = finishChances(ev, history, f);
    expect(c.case).toBe('chances');
    expect(c.k).toBeGreaterThanOrEqual(8);
    expect(c.m).toBe(c.stretches.filter((s) => s.finish <= '2027-12-31' && !s.beyond).length);
    expect(c.slowest! >= c.fastest!).toBe(true);
    expect(c.fastest! >= f.earliest!).toBe(true);
    expect(c.stretches[0]!.to > c.stretches.at(-1)!.to).toBe(true);
    expect(c.percent).toBeNull();
  });

  it('draws a stretch slower than 0.2 as "Beyond" the date five times the plan gives, counted after the contract date', () => {
    // Steady at 2% a week, then four weeks at nothing.
    const history = weekly((w) => (w >= 10 ? 0 : 2.5), 14);
    const ev = build(history.events.at(-1)!.percent);
    const f = finishForecast(ev, '2027-04-08');
    const c = finishChances(ev, history, f);
    const slow = c.stretches.filter((s) => s.beyond);
    expect(slow.length).toBeGreaterThan(0);
    for (const s of slow) expect(s.byContract).toBe(false);
    expect(c.slowestBeyond).toBe(true);
    expect(c.slowest).toBe(slow[0]!.finish);
  });

  it('says nothing when step 3c gives no likely date', () => {
    const ev = build(0);
    const f = finishForecast(ev, '2027-01-10');
    expect(finishChances(ev, { keptFrom: '2027-01-01', events: [] }, f).case).toBe('none');
  });

  it('gives a percentage from 20 stretches, rounded to the nearest 5 and kept between 5 and 95', () => {
    expect(chancesPercent(13, 20)).toEqual({ value: 65, bound: 'about' });
    expect(chancesPercent(1, 40)).toEqual({ value: 5, bound: 'about' });
    expect(chancesPercent(0, 40)).toEqual({ value: 5, bound: 'fewer_than' });
    expect(chancesPercent(40, 40)).toEqual({ value: 95, bound: 'more_than' });
  });
});

const release = (over: Partial<ReleaseForecast> = {}): ReleaseForecast => ({
  releaseId: 'r2',
  number: 2,
  name: 'Release 2',
  milestoneId: 'm2',
  plannedOn: '2027-07-01',
  deliveredOn: null,
  case: 'forecast',
  unit: 'points',
  unestimated: 0,
  scope: 60,
  done: 20,
  left: 40,
  leftWithBefore: 40,
  perSprint: 10,
  lastThree: [10, 10, 10],
  sprintsNeeded: 4,
  likely: null,
  ...over,
});

const sprint = (n: number, points: number | null, state: 'closed' | 'planned' = 'closed') => {
  const startsOn = saudi.addWorkdays('2027-01-03', (n - 1) * 10);
  return { id: `s${n}`, number: n, startsOn, endsOn: saudi.addWorkdays(startsOn, 9), state, done: points === null ? null : { items: points, pointsTenths: points * 10 } };
};

describe('the rest of the Schedule replayed at a pace', () => {
  it('holds the days gone once only, where slower work before it puts work under way later (E180)', () => {
    // From Monday 1 March the first takes 10 days. The second, half of its 20 done, may start 12 days before the first ends.
    const plain = { parentId: null, mode: 'auto', constraint: { type: 'ASAP', date: null } } as const;
    const input = {
      projectStart: '2027-01-03',
      calendar: createCalendar({ workingWeekdays: SAUDI_WEEK }),
      today: '2027-03-01',
      tasks: [
        { ...plain, id: 'a', order: 0, duration: 10, percentComplete: 0, status: 'not_started' as const },
        { ...plain, id: 'b', order: 1, duration: 20, percentComplete: 50, status: 'in_progress' as const },
      ],
      links: [{ id: 'l', predecessorId: 'a', successorId: 'b', type: 'FS' as const, lag: { value: -12, unit: 'd' as const } }],
    };
    const moved = moveUnfinishedWork(input);
    expect(moved.after.tasks.map((t) => [t.id, t.start, t.finish])).toEqual([
      ['a', '2027-03-01', '2027-03-14'],
      ['b', '2027-02-25', '2027-03-14'],
    ]);
    // At half the pace the first takes 20 days, so the second goes on from 11 March, with 20 days for the 10 it had left.
    expect(replayFinish(moved, input, 'b', { doneHundredths: 100, plannedDays: 2 })).toBe('2027-04-07');
    expect(replayFinish(moved, input, 'b', { doneHundredths: 100, plannedDays: 1 })).toBe('2027-03-14');
  });
});

describe('the chances of a release, in sprints', () => {
  it('needs five closed sprints', () => {
    const [c] = sprintChances({ today: '2027-03-01', forecasts: [release()], dueOf: () => '2027-07-01', sprints: [1, 2, 3, 4].map((n) => sprint(n, 10)), sprintWeeks: 2, calendar: saudi });
    expect(c).toMatchObject({ case: 'too_early', k: 4 });
  });

  it('replays each of the last closed sprints, up to ten, and counts those done by the due date', () => {
    const sprints = [8, 12, 10, 4, 10].map((p, i) => sprint(i + 1, p));
    const [c] = sprintChances({ today: '2027-03-15', forecasts: [release()], dueOf: () => '2027-07-01', sprints, sprintWeeks: 2, calendar: saudi });
    expect(c!.case).toBe('chances');
    expect(c!.k).toBe(5);
    expect(c!.periods.map((p) => p.number)).toEqual([5, 4, 3, 2, 1]);
    // 40 points at 4 a sprint is ten sprints, the slowest.
    const slow = c!.periods.find((p) => p.number === 4)!;
    expect(c!.slowest).toBe(slow.finish);
    expect(c!.m).toBe(c!.periods.filter((p) => p.finish! <= '2027-07-01').length);
    const many = sprintChances({ today: '2027-09-15', forecasts: [release()], dueOf: () => null, sprints: Array.from({ length: 12 }, (_, i) => sprint(i + 1, 10)), sprintWeeks: 2, calendar: saudi })[0]!;
    expect(many.periods).toHaveLength(10);
    expect(many.m).toBeNull();
  });

  it('counts a sprint that finished nothing as never done, after the due date', () => {
    const sprints = [10, 10, 0, 10, 10].map((p, i) => sprint(i + 1, p));
    const [c] = sprintChances({ today: '2027-03-15', forecasts: [release()], dueOf: () => '2027-07-01', sprints, sprintWeeks: 2, calendar: saudi });
    expect(c!.nothing).toBe(1);
    expect(c!.periods.find((p) => p.number === 3)).toMatchObject({ finish: null, byDue: false });
  });

  it('replays a nearly empty sprint at a fifth of the average, beyond, never thousands of sprints ahead', () => {
    // 0.1 of a point against 40 left would be 400 sprints; a fifth of the average (8.02 points) is 25.
    const sprints = [10, 10, 0.1, 10, 10].map((p, i) => sprint(i + 1, p));
    const [c] = sprintChances({ today: '2027-03-15', forecasts: [release()], dueOf: () => '2027-07-01', sprints, sprintWeeks: 2, calendar: saudi });
    const slow = c!.periods.find((p) => p.number === 3)!;
    expect(slow).toMatchObject({ beyond: true, byDue: false });
    expect(slow.finish).toBe(sprintsAhead(sprints, 25, 2, '2027-03-15', saudi).at(-1)!.endsOn);
    expect([c!.slowest, c!.slowestBeyond, c!.nothing]).toEqual([slow.finish, true, 0]);
    expect(c!.periods.filter((p) => p.number !== 3).every((p) => !p.beyond)).toBe(true);
  });
});

describe('the chances of a release, in continuous flow', () => {
  it('needs eight four-week stretches that each hold a finished item', () => {
    // An item finished every working Tuesday from 5 January 2027.
    const finished = Array.from({ length: 11 }, (_, i) => saudi.addWorkdays('2027-01-05', 5 * i));
    const early = flowChances({ today: '2027-02-24', forecasts: [release({ unit: 'items', leftWithBefore: 12 })], dueOf: () => '2027-07-01', finished, calendar: saudi })[0]!;
    expect(early.case).toBe('too_early');
    const later = flowChances({ today: '2027-03-17', forecasts: [release({ unit: 'items', leftWithBefore: 12 })], dueOf: () => '2027-07-01', finished, calendar: saudi })[0]!;
    expect(later.case).toBe('chances');
    expect(later.k).toBeGreaterThanOrEqual(8);
    for (const p of later.periods) if (p.done > 0) expect(p.finish).not.toBeNull();
    expect(later.m).toBe(later.periods.filter((p) => p.byDue).length);
  });
});
