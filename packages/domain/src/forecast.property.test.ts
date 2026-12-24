/**
 * Property tests of the finish forecast on generated plans (E180, docs/reports-and-sponsor.md section 6.1): progress, a start or a
 * finish recorded today, with nothing else changed, never makes a date later and never lowers the pace so far, and work left alone
 * lowers it as the days pass. The plans hold every kind of link with lags and leads, manual tasks, tasks that start no earlier than a day, milestones,
 * work begun out of its order, and work whose days nobody recorded.
 */
import { createCalendar, moveUnfinishedWork, SAUDI_WEEK, type LinkType } from '@almodeer/schedule';
import { describe, expect, it } from 'vitest';
import { finishForecast, moveInputOf, type FinishForecast, type ScheduleEvidence, type ScheduleTaskEvidence } from './forecast';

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

type Dice = { int: (from: number, to: number) => number; often: (share: number) => boolean; of: <T>(from: readonly T[]) => T };
const dice = (rand: () => number): Dice => {
  const int = (from: number, to: number) => from + Math.floor(rand() * (to - from + 1));
  return { int, often: (share) => rand() < share, of: (from) => from[int(0, from.length - 1)]! };
};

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

/** A plan of 3 to 9 tasks ending in a key milestone, saved as its own baseline, with the work of a random day recorded on it. */
function planAt(d: Dice): { evidence: ScheduleEvidence; today: string } {
  const ids = Array.from({ length: d.int(3, 9) }, (_, i) => `t${i}`);
  const contract = calendar.addWorkdays(START, 100);
  const planned = ids.map((id) =>
    task(
      id,
      d.often(0.2) ? 0 : d.int(1, 30),
      d.often(0.15)
        ? { mode: 'manual', manualStart: calendar.addWorkdays(START, d.int(0, 60)) }
        : d.often(0.2)
          ? { constraintType: 'SNET', constraintDate: calendar.addWorkdays(START, d.int(0, 80)) }
          : {},
    ),
  );
  const links: ScheduleEvidence['links'][number][] = [];
  ids.slice(1).forEach((id, i) => {
    for (let k = d.int(0, 2); k > 0; k--) {
      const before = ids[d.int(0, i)]!;
      if (links.some((l) => l.predecessorId === before && l.successorId === id)) continue;
      links.push({ id: `l${links.length}`, predecessorId: before, successorId: id, type: d.of<LinkType>(['FS', 'FS', 'FS', 'SS', 'FF', 'SF']), lag: d.of([0, 0, 0, 3, 5, -2]), lagUnit: 'd' });
    }
  });
  // A milestone that starts with other work sits at the start of its day, and one moved to today at the end of today: a day apart on
  // the engine's clock, whatever is recorded. Milestones here come after work, as they do in plans.
  for (const l of links) if (planned.find((t) => t.id === l.successorId)!.duration === 0 && (l.type === 'SS' || l.type === 'SF')) l.type = 'FS';
  ids.forEach((id, i) => links.push({ id: `k${i}`, predecessorId: id, successorId: 'key', type: 'FS', lag: 0, lagUnit: 'd' }));
  const plan: ScheduleEvidence = {
    startsOn: START,
    finishesOn: contract,
    calendar: { workingWeekdays: SAUDI_WEEK, holidays: [] },
    tasks: [...planned, task('key', 0, { deadline: contract })],
    links,
    baseline: null,
  };
  const saved = moveUnfinishedWork(moveInputOf(plan, START)).before;
  const today = calendar.addWorkdays(START, d.int(20, 90));
  const byToday = (day: string) => (day > today ? today : day);
  const tasks = plan.tasks.map((t): ScheduleTaskEvidence => {
    if (t.id === 'key' || d.often(0.4)) return t;
    const percentComplete = d.often(0.6) ? 100 : t.duration === 0 ? 0 : d.int(1, 99);
    if (percentComplete === 0) return t;
    const began = calendar.addWorkdays(START, d.int(0, 60));
    // Some work was under way, or done, before anyone recorded a day: an import, a conversion.
    const recorded = !d.often(0.15);
    return {
      ...t,
      percentComplete,
      status: percentComplete === 100 ? 'done' : 'in_progress',
      ...(recorded ? { startedOn: byToday(began) } : {}),
      ...(percentComplete === 100 ? { finishedOn: recorded ? byToday(calendar.addWorkdays(began, d.int(0, 30))) : null } : {}),
    };
  });
  return { evidence: { ...plan, tasks, baseline: { savedOn: START, tasks: Object.fromEntries(saved.tasks.map((t) => [t.id, { start: t.start, finish: t.finish, duration: t.duration }])) } }, today };
}

/** What a person may record on a task today: more progress, its start, or that it is done. */
function recordings(t: ScheduleTaskEvidence, today: string, d: Dice): { what: string; change: Partial<ScheduleTaskEvidence> }[] {
  if (t.status === 'done') return [];
  // The database keeps the day the progress first rose from nothing.
  const begins = t.percentComplete === 0 ? { startedOn: today } : {};
  const all: { what: string; change: Partial<ScheduleTaskEvidence> }[] = [{ what: 'done', change: { ...begins, percentComplete: 100, status: 'done', finishedOn: today } }];
  const to = d.int(t.percentComplete, 99);
  if (t.duration > 0 && to > t.percentComplete) all.push({ what: t.percentComplete > 0 ? 'more progress' : 'started', change: { ...begins, percentComplete: to, status: 'in_progress' } });
  // Said to be under way with no percent, it is recorded at 1%.
  if (t.status === 'not_started') all.push({ what: 'said to be under way', change: { ...begins, status: 'in_progress', percentComplete: 1 } });
  return all;
}

const PLANS = 1200;
const measured = (f: FinishForecast) => f.case === 'range' || f.case === 'too_slow';

describe('what is recorded today and the finish forecast, on generated plans', () => {
  it('progress, a start or a finish recorded today never makes the earliest or the likely date later, and never lowers the pace so far', () => {
    const lowered: string[] = [];
    let tried = 0;
    for (let seed = 1; seed <= PLANS; seed++) {
      const d = dice(random(seed));
      const { evidence, today } = planAt(d);
      const was = finishForecast(evidence, today);
      if (!measured(was)) continue;
      for (const t of evidence.tasks) {
        for (const { what, change } of recordings(t, today, d)) {
          const now = finishForecast({ ...evidence, tasks: evidence.tasks.map((x) => (x.id === t.id ? { ...x, ...change } : x)) }, today);
          tried++;
          // A pace too slow to give a date stands for one after every other.
          const said = (f: FinishForecast) => ({ earliest: f.earliest!, likely: f.case === 'too_slow' ? '9999' : f.likely! });
          for (const which of ['earliest', 'likely'] as const) if (said(now)[which] > said(was)[which]) lowered.push(`plan ${seed}, ${t.id} ${what}: the ${which} date, ${said(was)[which]}, became ${said(now)[which]}`);
          // Once the key milestone itself is done nothing is forecast.
          if (now.pace && now.pace.value < was.pace!.value) lowered.push(`plan ${seed}, ${t.id} ${what}: a pace of ${was.pace!.value} became ${now.pace.value}`);
        }
      }
    }
    expect(lowered).toEqual([]);
    expect(tried).toBeGreaterThan(8000);
  }, 120_000);

  it('work left alone never raises the pace so far as the days pass, and lowers it where it is owed', () => {
    const wrong: string[] = [];
    let later = 0;
    for (let seed = 1; seed <= PLANS; seed++) {
      const { evidence, today } = planAt(dice(random(seed)));
      let was = finishForecast(evidence, today);
      if (!measured(was)) continue;
      for (const days of [1, 5, 20]) {
        const now = finishForecast(evidence, calendar.addWorkdays(today, days));
        if (now.pace!.value > was.pace!.value) wrong.push(`plan ${seed}, ${days} days on: a pace of ${was.pace!.value} became ${now.pace!.value}`);
        if (now.pace!.value < was.pace!.value) later++;
        was = now;
      }
    }
    expect(wrong).toEqual([]);
    expect(later).toBeGreaterThan(300);
  }, 120_000);
});
