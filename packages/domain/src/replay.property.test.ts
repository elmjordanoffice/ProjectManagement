/**
 * Property tests of the chances on generated plans and histories (docs/foresight.md section 1, item 3,
 * and section 14.3, U2), and the calibration test: on 200 generated project histories, forecast at every
 * week from the eighth stretch, the real finish falls on or before the slowest stretch's date in at
 * least 80% of forecasts, and "m of k by the contract date" is right at a rate within 20 points of m/k.
 */
import { createCalendar, moveUnfinishedWork, SAUDI_WEEK, type LinkType } from '@almodeer/schedule';
import { describe, expect, it } from 'vitest';
import { finishForecast, moveInputOf, type ScheduleEvidence, type ScheduleTaskEvidence } from './forecast';
import { finishChances, REPLAY, type ProgressHistory } from './replay';

const calendar = createCalendar({ workingWeekdays: SAUDI_WEEK });
const START = '2027-01-03';

// mulberry32: small, seeded, and the same on every machine, so a failure can be replayed.
function random(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

function task(id: string, duration: number, percent: number, extra: Partial<ScheduleTaskEvidence> = {}): ScheduleTaskEvidence {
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
    percentComplete: percent,
    status: percent === 100 ? 'done' : percent > 0 ? 'in_progress' : 'not_started',
    owedToParty: false,
    ...extra,
  };
}

/** A random plan of 3 to 7 tasks, each linked from an earlier one, all ending in a key milestone due on the contract date. */
function randomPlan(rand: () => number, contract: string): { evidence: (percents: Record<string, number>) => ScheduleEvidence; ids: string[] } {
  const n = 3 + Math.floor(rand() * 5);
  const ids = Array.from({ length: n }, (_, i) => `t${i}`);
  const durations = ids.map(() => 5 + Math.floor(rand() * 40));
  const types: LinkType[] = ['FS', 'SS', 'FF'];
  const links = ids.slice(1).map((id, i) => ({ id: `l${i}`, predecessorId: ids[Math.floor(rand() * (i + 1))]!, successorId: id, type: types[Math.floor(rand() * types.length)]!, lag: Math.floor(rand() * 3), lagUnit: 'd' as const }));
  links.push(...ids.map((id, i) => ({ id: `k${i}`, predecessorId: id, successorId: 'key', type: 'FS' as LinkType, lag: 0, lagUnit: 'd' as const })));
  const evidence = (percents: Record<string, number>): ScheduleEvidence => ({
    startsOn: START,
    finishesOn: contract,
    calendar: { workingWeekdays: SAUDI_WEEK, holidays: [] },
    tasks: [...ids.map((id, i) => task(id, durations[i]!, percents[id] ?? 0)), task('key', 0, 0, { name: 'Key', deadline: contract, deadlineSource: 'Clause 1' })],
    links,
    baseline: null,
  });
  return { evidence, ids };
}

/** The baseline of a plan: its tasks as scheduled from the start with nothing done. */
function baselineOf(evidence: ScheduleEvidence): NonNullable<ScheduleEvidence['baseline']> {
  const moved = moveUnfinishedWork(moveInputOf(evidence, START));
  return { savedOn: START, tasks: Object.fromEntries(moved.before.tasks.map((t) => [t.id, { start: t.start, finish: t.finish, duration: t.duration }])) };
}

describe('the chances on generated plans', () => {
  it('never give a slowest date before the earliest, never m above k, count "Beyond" after the contract date, and give every reader the same figures', () => {
    const rand = random(4);
    let checked = 0;
    for (let run = 0; run < 40; run++) {
      const contract = calendar.addWorkdays(START, 80 + Math.floor(rand() * 120));
      const plan = randomPlan(rand, contract);
      // Weekly progress on every task at a random pace each week, some weeks with none.
      const percents: Record<string, number> = {};
      const events: ProgressHistory['events'][number][] = [];
      const weeks = 14 + Math.floor(rand() * 10);
      for (let w = 0; w < weeks; w++) {
        const day = calendar.addWorkdays(START, 5 * w + 4);
        for (const id of plan.ids) {
          const step = rand() < 0.15 ? 0 : Math.floor(rand() * 12);
          const next = Math.min(99, (percents[id] ?? 0) + step);
          if (next !== percents[id]) {
            percents[id] = next;
            events.push({ taskId: id, on: day, percent: next });
          }
        }
      }
      const today = calendar.addWorkdays(START, 5 * weeks);
      const evidence: ScheduleEvidence = { ...plan.evidence(percents), baseline: baselineOf(plan.evidence({})) };
      const history: ProgressHistory = { keptFrom: '2027-01-01', events };
      const f = finishForecast(evidence, today);
      if (f.case !== 'range') continue;
      const c = finishChances(evidence, history, f);
      expect(c).toEqual(finishChances(evidence, history, f));
      if (c.case !== 'chances') continue;
      checked++;
      expect(c.m!).toBeLessThanOrEqual(c.k);
      expect(c.slowest! >= c.fastest! || c.slowestBeyond).toBe(true);
      expect(c.slowest! >= f.earliest!).toBe(true);
      for (const s of c.stretches) {
        expect(s.finish >= f.earliest!).toBe(true);
        if (s.doneDays * REPLAY.minPace.planned < s.plannedDays * REPLAY.minPace.done) expect(s).toMatchObject({ beyond: true, byContract: false });
      }
    }
    expect(checked).toBeGreaterThan(10);
  });
});

/** A 100-day build: at pace 1 it gains 5% a week. Each pattern gives the pace of each week. */
const PATTERNS: Record<string, (rand: () => number) => (week: number) => number> = {
  steady: (rand) => {
    const p = 0.5 + rand() * 0.5;
    return () => p;
  },
  slowing: (rand) => {
    const p = 0.7 + rand() * 0.3;
    return (w) => Math.max(0.3, p - 0.01 * w);
  },
  speeding: (rand) => {
    const p = 0.4 + rand() * 0.3;
    return (w) => Math.min(1, p + 0.01 * w);
  },
  badMonth: (rand) => {
    const p = 0.6 + rand() * 0.4;
    const bad = 4 + Math.floor(rand() * 8);
    return (w) => (w >= bad && w < bad + 4 ? 0.25 : p);
  },
};

describe('the calibration of the chances on generated histories', () => {
  it('keeps the real finish on or before the slowest date in 80% of forecasts, and m/k within 20 points of how often the contract date was met', () => {
    const rand = random(7);
    let forecasts = 0;
    let withinSlowest = 0;
    let predicted = 0;
    let met = 0;
    const names = Object.keys(PATTERNS);
    for (let run = 0; run < 200; run++) {
      const pace = PATTERNS[names[run % names.length]!]!(rand);
      // The real history: each week's percent, to the week the build reaches 100%.
      const percents: number[] = [];
      let exact = 0;
      for (let w = 0; percents.at(-1) !== 100 && w < 200; w++) {
        exact = Math.min(100, exact + 5 * pace(w));
        percents.push(Math.round(exact));
      }
      const finishWeek = percents.indexOf(100);
      // Progress is recorded at each week's end, so the real finish is known to its week: its first day.
      const realFinish = calendar.addWorkdays(START, 5 * finishWeek);
      const contract = calendar.addWorkdays(START, 100 + Math.floor(rand() * 80));
      const plan = (percent: number): ScheduleEvidence => ({
        startsOn: START,
        finishesOn: contract,
        calendar: { workingWeekdays: SAUDI_WEEK, holidays: [] },
        tasks: [task('build', 100, percent), task('key', 0, 0, { name: 'Key', deadline: contract, deadlineSource: 'Clause 1' })],
        links: [{ id: 'l', predecessorId: 'build', successorId: 'key', type: 'FS', lag: 0, lagUnit: 'd' }],
        baseline: { savedOn: START, tasks: { build: { start: START, finish: calendar.addWorkdays(START, 99), duration: 100 }, key: { start: calendar.addWorkdays(START, 99), finish: calendar.addWorkdays(START, 99), duration: 0 } } },
      });
      for (let w = REPLAY.minStretches + 3; w < finishWeek; w++) {
        const today = calendar.addWorkdays(START, 5 * w + 4);
        const history: ProgressHistory = { keptFrom: '2027-01-01', events: percents.slice(0, w + 1).map((p, i) => ({ taskId: 'build', on: calendar.addWorkdays(START, 5 * i + 4), percent: p })) };
        const f = finishForecast(plan(percents[w]!), today);
        if (f.case !== 'range') continue;
        const c = finishChances(plan(percents[w]!), history, f);
        if (c.case !== 'chances') continue;
        forecasts++;
        if (c.slowestBeyond || realFinish <= c.slowest!) withinSlowest++;
        predicted += c.m! / c.k;
        if (realFinish <= contract) met++;
      }
    }
    expect(forecasts).toBeGreaterThan(500);
    expect(withinSlowest / forecasts).toBeGreaterThanOrEqual(0.8);
    expect(Math.abs(predicted / forecasts - met / forecasts)).toBeLessThanOrEqual(0.2);
    // Some 2,000 forecasts, each replaying the Schedule once per stretch pace: longer than a unit test's default.
  }, 60_000);
});
