import { describe, expect, it } from 'vitest';
import { createCalendar, SAUDI_WEEK, WESTERN_WEEK } from './calendar';
import { schedule, scheduleWithBoundaries } from './engine';
import type { Constraint, ConstraintType, LinkInput, LinkType, PlanTaskInput } from './types';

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

function addDays(date: string, n: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
}

function roundHalfAway(x: number): number {
  const r = Math.round(Math.abs(x));
  return x < 0 && r > 0 ? -r : r;
}

const LINK_TYPES: LinkType[] = ['FS', 'SS', 'FF', 'SF'];
const DATED: ConstraintType[] = ['SNET', 'SNLT', 'FNET', 'FNLT', 'MSO', 'MFO'];

/** A random outline with links only between leaves, always from an earlier task to a later one, so it never loops. */
function randomPlan(rand: () => number) {
  const int = (lo: number, hi: number) => lo + Math.floor(rand() * (hi - lo + 1));
  const pick = <T>(items: readonly T[]): T => items[Math.floor(rand() * items.length)]!;
  const projectStart = addDays('2027-01-01', int(0, 30));
  const holidays = Array.from({ length: int(0, 6) }, () => addDays(projectStart, int(0, 80)));
  const calendar = createCalendar({ workingWeekdays: pick([SAUDI_WEEK, WESTERN_WEEK]), holidays });
  // Some plans carry no hard constraints or manual tasks, so conflict-free plans are common.
  const datedRate = pick([0, 0.1, 0.3]);
  const manualRate = pick([0, 0.05]);

  const n = int(1, 60);
  const tasks: PlanTaskInput[] = [];
  for (let i = 0; i < n; i++) {
    const r = rand();
    const constraint: Constraint =
      r < datedRate
        ? { type: pick(DATED), date: addDays(projectStart, int(-5, 40)) }
        : r < datedRate + 0.1
          ? { type: 'ALAP', date: null }
          : { type: 'ASAP', date: null };
    const manual = rand() < manualRate;
    tasks.push({
      id: `t${i}`,
      parentId: i > 0 && rand() < 0.15 ? `t${int(0, i - 1)}` : null,
      order: int(0, 5),
      duration: rand() < 0.2 ? 0 : int(1, 8),
      mode: manual ? 'manual' : 'auto',
      start: manual ? addDays(projectStart, int(0, 30)) : null,
      constraint,
      percentComplete: int(0, 100),
    });
  }
  const parents = new Set(tasks.map((t) => t.parentId));
  const leaves = tasks.filter((t) => !parents.has(t.id));
  const links: LinkInput[] = [];
  const pairs = new Set<string>();
  const wanted = leaves.length < 2 ? 0 : int(0, Math.round(leaves.length * 1.5));
  for (let k = 0; k < wanted; k++) {
    const a = int(0, leaves.length - 2);
    const b = int(a + 1, leaves.length - 1);
    const key = `${a}>${b}`;
    if (pairs.has(key)) continue;
    pairs.add(key);
    const lag = rand() < 0.7 ? { value: 0, unit: 'd' as const } : rand() < 0.5 ? { value: int(-3, 3), unit: 'd' as const } : { value: int(-50, 100), unit: '%' as const };
    links.push({ id: `l${k}`, predecessorId: leaves[a]!.id, successorId: leaves[b]!.id, type: pick(LINK_TYPES), lag });
  }
  return { projectStart, calendar, tasks, links };
}

describe('randomised networks', () => {
  it('honours every link of an unconflicted auto task, and keeps early dates before late ones', () => {
    const problems: string[] = [];
    let checkedLinks = 0;
    let cleanPlans = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const input = randomPlan(random(seed));
      const { result, boundaries } = scheduleWithBoundaries(input);
      const byId = new Map(input.tasks.map((t) => [t.id, t]));
      const shown = new Map(result.tasks.map((t) => [t.id, t]));
      const where = (text: string) => problems.push(`seed ${seed}: ${text}`);

      // A task that gains children becomes a summary, so its constraint is rightly set aside.
      for (const issue of result.issues) {
        if (issue.code !== 'link_conflict' && issue.code !== 'summary_constraint') where(`unexpected ${issue.code}`);
      }
      const conflicted = new Set(result.issues.flatMap((issue) => (issue.code === 'link_conflict' ? [issue.taskId] : [])));

      for (const link of input.links) {
        const successor = byId.get(link.successorId)!;
        if (successor.mode === 'manual' || conflicted.has(successor.id)) continue;
        const p = boundaries.get(link.predecessorId)!;
        const s = boundaries.get(link.successorId)!;
        const lag = link.lag.unit === 'd' ? link.lag.value : roundHalfAway((link.lag.value / 100) * byId.get(link.predecessorId)!.duration);
        const ok = {
          FS: s.start >= p.finish + lag,
          SS: s.start >= p.start + lag,
          FF: s.finish >= p.finish + lag,
          SF: s.finish >= p.start + lag,
        }[link.type];
        checkedLinks++;
        if (!ok) where(`link ${link.id} (${link.type}) is broken`);
      }

      for (const [id, b] of boundaries) {
        const task = byId.get(id)!;
        const view = shown.get(id)!;
        if (conflicted.size === 0 && b.earlyStart > b.lateStart) where(`${id} starts early after its late start`);
        if (task.mode === 'auto' && task.constraint.type !== 'ALAP' && b.start !== b.earlyStart) where(`${id} moved off its early start`);
        if (b.start < b.earlyStart) where(`${id} starts before its early start`);
        if (b.finish - b.start !== task.duration) where(`${id} lost its duration`);
        if (view.freeSlack < 0) where(`${id} has negative free slack`);
        if (view.totalSlack !== b.lateStart - b.start) where(`${id} measures slack from somewhere other than where it sits`);
        if (view.totalSlack >= 0 && view.lateStart < view.start) where(`${id} shows a late start before its start`);
        if (view.finish > result.projectFinish) where(`${id} finishes after the project`);
        if (task.duration > 0 && (view.start !== input.calendar.dateAt(b.start) || view.finish !== input.calendar.dateAt(b.finish - 1))) {
          where(`${id} shows dates that do not match its boundaries`);
        }
      }
      for (const view of result.tasks) {
        const task = byId.get(view.id)!;
        const parent = task.parentId ? shown.get(task.parentId)! : null;
        if (parent && (parent.start > view.start || parent.finish < view.finish)) where(`${task.parentId} does not enclose ${view.id}`);
      }
      if (conflicted.size === 0) cleanPlans++;
    }
    expect(problems).toEqual([]);
    // Make sure the property was exercised, not passed vacuously.
    expect(checkedLinks).toBeGreaterThan(2000);
    expect(cleanPlans).toBeGreaterThan(50);
  });
});

describe('performance', () => {
  it('schedules 2,000 tasks with about 3,000 links in under 200 ms', () => {
    const rand = random(2027);
    const int = (lo: number, hi: number) => lo + Math.floor(rand() * (hi - lo + 1));
    const holidays = Array.from({ length: 30 }, (_, i) => addDays('2027-01-01', i * 23));
    const calendar = createCalendar({ workingWeekdays: SAUDI_WEEK, holidays });
    const tasks: PlanTaskInput[] = [];
    const leaves: string[] = [];
    for (let phase = 0; phase < 40; phase++) {
      tasks.push({ id: `p${phase}`, parentId: null, order: phase, duration: 0, mode: 'auto', constraint: { type: 'ASAP', date: null }, percentComplete: 0 });
      for (let k = 0; k < 49; k++) {
        const id = `p${phase}t${k}`;
        const dated = rand() < 0.05;
        tasks.push({
          id,
          parentId: `p${phase}`,
          order: k,
          duration: int(0, 10),
          mode: 'auto',
          constraint: dated ? { type: 'SNET', date: addDays('2027-01-03', int(0, 400)) } : { type: rand() < 0.05 ? 'ALAP' : 'ASAP', date: null },
          deadline: rand() < 0.05 ? addDays('2027-01-03', int(30, 600)) : null,
          percentComplete: int(0, 100),
        });
        leaves.push(id);
      }
    }
    const links: LinkInput[] = [];
    const pairs = new Set<string>();
    for (let i = 1; i < leaves.length; i++) {
      const count = rand() < 0.53 ? 2 : 1;
      for (let c = 0; c < count; c++) {
        const from = Math.max(0, i - int(1, 40));
        const key = `${from}>${i}`;
        if (pairs.has(key)) continue;
        pairs.add(key);
        links.push({ id: `l${links.length}`, predecessorId: leaves[from]!, successorId: leaves[i]!, type: LINK_TYPES[int(0, 3)]!, lag: { value: int(-1, 2), unit: 'd' } });
      }
    }
    expect(tasks).toHaveLength(2000);
    expect(links.length).toBeGreaterThan(2800);

    const input = { projectStart: '2027-01-03', calendar, tasks, links, statusDate: '2027-06-01' };
    const began = Date.now();
    const result = schedule(input);
    const elapsed = Date.now() - began;

    expect(result.tasks).toHaveLength(2000);
    expect(result.issues).toEqual([]);
    expect(result.criticalPath.length).toBeGreaterThan(0);
    expect(elapsed).toBeLessThan(200);
  });
});
