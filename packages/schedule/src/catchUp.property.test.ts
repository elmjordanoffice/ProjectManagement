/**
 * Property tests of "Move unfinished work to after today" on generated plans (E180, docs/reports-and-sponsor.md section 6.1), with every
 * kind of link, lag and constraint, manual tasks, milestones, and work begun or done out of its order: what is left of work under way
 * keeps its length wherever a link puts it, done work stays where the plan has it, and a move made leaves nothing to move.
 */
import { describe, expect, it } from 'vitest';
import { createCalendar, SAUDI_WEEK } from './calendar';
import { moveUnfinishedWork, type MoveTaskInput } from './catchUp';
import { schedule } from './engine';
import type { ConstraintType, LinkInput, LinkType } from './types';

const calendar = createCalendar({ workingWeekdays: SAUDI_WEEK });
const START = '2027-01-03';
const FIXED: ConstraintType[] = ['MSO', 'MFO', 'SNLT', 'FNLT', 'FNET'];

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

function planAt(seed: number): { tasks: MoveTaskInput[]; links: LinkInput[]; today: string } {
  const rand = random(seed);
  const int = (from: number, to: number) => from + Math.floor(rand() * (to - from + 1));
  const pick = <T>(from: readonly T[]): T => from[int(0, from.length - 1)]!;
  const day = (to: number) => calendar.addWorkdays(START, int(0, to));
  const tasks = Array.from({ length: int(2, 9) }, (_, i): MoveTaskInput => {
    const duration = rand() < 0.2 ? 0 : int(1, 30);
    const percentComplete = rand() < 0.35 ? 100 : rand() < 0.5 && duration > 0 ? int(1, 99) : 0;
    const manual = rand() < 0.1;
    const type: ConstraintType = manual || rand() < 0.7 ? 'ASAP' : rand() < 0.3 ? 'ALAP' : rand() < 0.6 ? 'SNET' : pick(FIXED);
    return {
      id: `t${i}`,
      parentId: null,
      order: i,
      duration,
      mode: manual ? 'manual' : 'auto',
      start: manual ? day(60) : null,
      constraint: { type, date: type === 'ASAP' || type === 'ALAP' ? null : day(80) },
      percentComplete,
      status: percentComplete === 100 ? 'done' : percentComplete > 0 ? 'in_progress' : 'not_started',
    };
  });
  const links: LinkInput[] = [];
  tasks.slice(1).forEach((t, i) => {
    for (let k = int(0, 2); k > 0; k--) {
      const before = `t${int(0, i)}`;
      if (links.some((l) => l.predecessorId === before && l.successorId === t.id)) continue;
      links.push({ id: `l${links.length}`, predecessorId: before, successorId: t.id, type: pick<LinkType>(['FS', 'FS', 'SS', 'FF', 'SF']), lag: { value: pick([0, 0, 0, 3, 5, -2]), unit: 'd' } });
    }
  });
  return { tasks, links, today: calendar.addWorkdays(START, int(5, 90)) };
}

const PLANS = 4000;

describe('moving unfinished work to after today, on generated plans', () => {
  it('keeps what is left the length it was, leaves done work where it was, and leaves nothing to move', () => {
    const wrong: string[] = [];
    let resumed = 0;
    let pushed = 0;
    let stayed = 0;
    for (let seed = 1; seed <= PLANS; seed++) {
      const { tasks, links, today } = planAt(seed);
      const input = { projectStart: START, calendar, tasks, links, today };
      const result = moveUnfinishedWork(input);
      const say = (id: string, what: string) => wrong.push(`plan ${seed}, ${id}: ${what}`);
      if (JSON.stringify(schedule({ projectStart: START, calendar, statusDate: today, tasks: result.tasks, links })) !== JSON.stringify(result.after)) say('plan', 'the edited plan has other dates than the move says');
      const again = moveUnfinishedWork({ ...input, tasks: result.tasks });
      if (again.edits.length > 0) say(again.edits[0]!.taskId, 'moved a second time');
      const from = calendar.index(result.from);
      const edits = new Map(result.edits.map((e) => [e.taskId, e]));
      for (const own of tasks) {
        const was = result.before.tasks.find((t) => t.id === own.id)!;
        const now = result.after.tasks.find((t) => t.id === own.id)!;
        const edit = edits.get(own.id);
        const holds = own.mode === 'auto' && FIXED.includes(own.constraint.type);
        if (own.status === 'done' && own.duration > 0 && !holds && own.constraint.type !== 'ALAP' && (now.start !== was.start || now.finish !== was.finish)) say(own.id, `done work moved from ${was.start} to ${now.start}`);
        if (edit?.how === 'stays') stayed++;
        if (own.status !== 'in_progress' || edit?.how !== 'resumes') continue;
        const left = Math.max(1, Math.ceil((own.duration * (100 - own.percentComplete)) / 100));
        const [begun, start, finish] = [calendar.index(was.start), calendar.index(now.start), calendar.index(now.finish) + 1];
        const still = Math.max(0, from - begun - (own.duration - left));
        if (now.duration > own.duration + still && !holds) say(own.id, `${now.duration} days long, with ${own.duration} of its own and ${still} it stood still`);
        if (finish < Math.max(start, from) + left && was.finish < result.from && !holds) say(own.id, `finishes on ${now.finish}, before the ${left} days it has left are done`);
        // Only what it finishes with, or its own planned finish, makes it end after what is left is done.
        const ends = links.some((l) => l.successorId === own.id && (l.type === 'FF' || l.type === 'SF')) || was.finish >= result.from;
        if (finish > Math.max(start, from) + left && !ends && !holds) say(own.id, `finishes on ${now.finish}, after the ${left} days it has left`);
        resumed++;
        if (start >= from) pushed++;
      }
    }
    expect(wrong).toEqual([]);
    expect(resumed).toBeGreaterThan(1500);
    expect(pushed).toBeGreaterThan(300);
    expect(stayed).toBeGreaterThan(200);
  }, 60_000);
});
