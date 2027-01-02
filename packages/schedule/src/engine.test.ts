import { describe, expect, it } from 'vitest';
import { createCalendar, SAUDI_WEEK } from './calendar';
import { constraintForMove, schedule } from './engine';
import { ScheduleInputError } from './errors';
import type { ConstraintType, LinkInput, LinkType, PlanTaskInput, ScheduleResult, ScheduledTask } from './types';

// Saudi week, January 2027, no holidays. Each working day with its boundary offset from the
// project start, Sunday 3 January (a task at offset s shows date(s); it finishes on date(e − 1)):
//    0 Sun 03    1 Mon 04    2 Tue 05    3 Wed 06    4 Thu 07
//    5 Sun 10    6 Mon 11    7 Tue 12    8 Wed 13    9 Thu 14
//   10 Sun 17   11 Mon 18   12 Tue 19   13 Wed 20   14 Thu 21
const saudi = createCalendar({ workingWeekdays: SAUDI_WEEK });
const START = '2027-01-03';

function task(id: string, duration: number, extra: Partial<PlanTaskInput> = {}): PlanTaskInput {
  return { id, parentId: null, order: 0, duration, mode: 'auto', constraint: { type: 'ASAP', date: null }, percentComplete: 0, ...extra };
}

function constrained(id: string, duration: number, type: ConstraintType, date: string | null): PlanTaskInput {
  return task(id, duration, { constraint: { type, date } });
}

function link(predecessorId: string, successorId: string, type: LinkType = 'FS', value = 0, unit: 'd' | '%' = 'd'): LinkInput {
  return { id: `${predecessorId}>${successorId}`, predecessorId, successorId, type, lag: { value, unit } };
}

function plan(tasks: PlanTaskInput[], links: LinkInput[] = [], statusDate?: string): ScheduleResult {
  return schedule({ projectStart: START, calendar: saudi, tasks, links, ...(statusDate ? { statusDate } : {}) });
}

function get(result: ScheduleResult, id: string): ScheduledTask {
  const found = result.tasks.find((t) => t.id === id);
  if (!found) throw new Error(`No task ${id}`);
  return found;
}

function span(result: ScheduleResult, id: string): [string, string] {
  const t = get(result, id);
  return [t.start, t.finish];
}

function code(run: () => unknown): string | undefined {
  try {
    run();
  } catch (error) {
    if (error instanceof ScheduleInputError) return error.code;
    throw error;
  }
  return undefined;
}

describe('forward pass and links', () => {
  it('starts unlinked tasks on the project start and runs them over the weekend', () => {
    const r = plan([task('A', 5), task('B', 7)]);
    expect(span(r, 'A')).toEqual(['2027-01-03', '2027-01-07']);
    expect(span(r, 'B')).toEqual(['2027-01-03', '2027-01-11']);
    expect(r.projectFinish).toBe('2027-01-11');
  });

  it('starts on the first working day when the project start is a weekend day', () => {
    const r = schedule({ projectStart: '2027-01-08', calendar: saudi, tasks: [task('A', 2)], links: [] });
    expect(r.projectStart).toBe('2027-01-10');
    expect(span(r, 'A')).toEqual(['2027-01-10', '2027-01-11']);
  });

  it('starts a finish-to-start successor the next working day, after any lag or lead', () => {
    // A occupies [0, 3), so B starts at 3 + lag.
    expect(span(plan([task('A', 3), task('B', 2)], [link('A', 'B')]), 'B')).toEqual(['2027-01-06', '2027-01-07']);
    expect(span(plan([task('A', 3), task('B', 2)], [link('A', 'B', 'FS', 2)]), 'B')).toEqual(['2027-01-10', '2027-01-11']);
    expect(span(plan([task('A', 3), task('B', 2)], [link('A', 'B', 'FS', -1)]), 'B')).toEqual(['2027-01-05', '2027-01-06']);
  });

  it('never lets a lead pull an auto task before the project start', () => {
    expect(span(plan([task('A', 3), task('B', 2)], [link('A', 'B', 'FS', -5)]), 'B')).toEqual(['2027-01-03', '2027-01-04']);
  });

  it('starts a start-to-start successor from the predecessor start', () => {
    expect(span(plan([task('A', 3), task('B', 2)], [link('A', 'B', 'SS', 1)]), 'B')).toEqual(['2027-01-04', '2027-01-05']);
    // X pushes A to [2, 5); B starts at 2 − 1 = 1.
    const r = plan([task('X', 2), task('A', 3), task('B', 2)], [link('X', 'A'), link('A', 'B', 'SS', -1)]);
    expect(span(r, 'A')).toEqual(['2027-01-05', '2027-01-07']);
    expect(span(r, 'B')).toEqual(['2027-01-04', '2027-01-05']);
  });

  it('ends a finish-to-finish successor no earlier than the predecessor finish plus lag', () => {
    // A [0, 3): B must end at ≥ 4, so B (2 days) is [2, 4).
    expect(span(plan([task('A', 3), task('B', 2)], [link('A', 'B', 'FF', 1)]), 'B')).toEqual(['2027-01-05', '2027-01-06']);
    // B (1 day) must end at ≥ 2, so [1, 2).
    expect(span(plan([task('A', 3), task('B', 1)], [link('A', 'B', 'FF', -1)]), 'B')).toEqual(['2027-01-04', '2027-01-04']);
  });

  it('ends a start-to-finish successor no earlier than the predecessor start plus lag', () => {
    // A [0, 3): B must end at ≥ 3, so [1, 3).
    expect(span(plan([task('A', 3), task('B', 2)], [link('A', 'B', 'SF', 3)]), 'B')).toEqual(['2027-01-04', '2027-01-05']);
    // X pushes A to [5, 8); B must end at ≥ 4, so [2, 4).
    const r = plan([task('X', 5), task('A', 3), task('B', 2)], [link('X', 'A'), link('A', 'B', 'SF', -1)]);
    expect(span(r, 'B')).toEqual(['2027-01-05', '2027-01-06']);
  });

  it('turns a percent lag into whole days of the predecessor duration, halves away from zero', () => {
    // A is 5 days, [0, 5). 50% is 2.5 days, which rounds to 3; −50% to −3; 40% is exactly 2.
    expect(span(plan([task('A', 5), task('B', 1)], [link('A', 'B', 'FS', 50, '%')]), 'B')).toEqual(['2027-01-13', '2027-01-13']);
    expect(span(plan([task('A', 5), task('B', 1)], [link('A', 'B', 'FS', -50, '%')]), 'B')).toEqual(['2027-01-05', '2027-01-05']);
    expect(span(plan([task('A', 5), task('B', 1)], [link('A', 'B', 'SS', 40, '%')]), 'B')).toEqual(['2027-01-05', '2027-01-05']);
    // FF + 20% of 5 = 1: B must end at ≥ 6, so (2 days) [4, 6).
    expect(span(plan([task('A', 5), task('B', 2)], [link('A', 'B', 'FF', 20, '%')]), 'B')).toEqual(['2027-01-07', '2027-01-10']);
  });

  it('takes the latest of several predecessors', () => {
    const r = plan([task('A', 2), task('B', 5), task('C', 1)], [link('A', 'C'), link('B', 'C')]);
    expect(span(r, 'C')).toEqual(['2027-01-10', '2027-01-10']);
  });
});

describe('milestones', () => {
  it('sits an unlinked milestone on the project start and starts its successor the same day', () => {
    const r = plan([task('M', 0), task('B', 2)], [link('M', 'B')]);
    expect(get(r, 'M')).toMatchObject({ milestone: true, duration: 0, start: '2027-01-03', finish: '2027-01-03' });
    expect(span(r, 'B')).toEqual(['2027-01-03', '2027-01-04']);
  });

  it('stands on its deadline while nothing leads to it, and what follows it starts after that', () => {
    const r = plan([task('M', 0, { deadline: '2027-01-13' }), task('B', 2), task('A', 3)], [link('M', 'B')]);
    expect(get(r, 'M')).toMatchObject({ start: '2027-01-13', finish: '2027-01-13', deadlineMissed: false, totalSlack: 0 });
    expect(span(r, 'B')).toEqual(['2027-01-14', '2027-01-17']);
    expect(r.projectFinish).toBe('2027-01-17');
    // On a day off it stands on the working day before, as every date rule does; never before the project starts.
    expect(span(plan([task('M', 0, { deadline: '2027-01-15' })]), 'M')).toEqual(['2027-01-14', '2027-01-14']);
    expect(get(plan([task('M', 0, { deadline: '2026-12-20' })]), 'M')).toMatchObject({ start: START, deadlineMissed: true });
  });

  it('goes where its links or its own date rule put it once it has either, and a task with a deadline is never moved to it', () => {
    const due = { deadline: '2027-01-13' };
    expect(span(plan([task('A', 2), task('M', 0, due)], [link('A', 'M')]), 'M')).toEqual(['2027-01-04', '2027-01-04']);
    expect(span(plan([task('M', 0, { ...due, constraint: { type: 'SNET', date: '2027-01-06' } })]), 'M')).toEqual(['2027-01-06', '2027-01-06']);
    expect(span(plan([task('M', 0, { ...due, mode: 'manual', start: '2027-01-05' })]), 'M')).toEqual(['2027-01-05', '2027-01-05']);
    expect(span(plan([task('A', 2, due)]), 'A')).toEqual(['2027-01-03', '2027-01-04']);
  });

  it('shows a milestone after a task on that task finish date', () => {
    const r = plan([task('A', 5), task('M', 0)], [link('A', 'M')]);
    expect(span(r, 'A')).toEqual(['2027-01-03', '2027-01-07']);
    expect(span(r, 'M')).toEqual(['2027-01-07', '2027-01-07']);
  });

  it('starts the successor of a milestone on the next working day', () => {
    // A finishes on Thursday; the milestone shows Thursday; B starts on Sunday.
    const r = plan([task('A', 5), task('M', 0), task('B', 1)], [link('A', 'M'), link('M', 'B')]);
    expect(span(r, 'B')).toEqual(['2027-01-10', '2027-01-10']);
    expect(r.projectFinish).toBe('2027-01-10');
  });

  it('ends the project on a closing milestone date', () => {
    const r = plan([task('A', 3), task('M', 0)], [link('A', 'M')]);
    expect(r.projectFinish).toBe('2027-01-05');
  });

  it('gives a percent lag after a milestone zero days', () => {
    const r = plan([task('A', 3), task('M', 0), task('B', 1)], [link('A', 'M'), link('M', 'B', 'FS', 50, '%')]);
    expect(span(r, 'B')).toEqual(['2027-01-06', '2027-01-06']);
  });
});

describe('milestone dates: start of day or end of day', () => {
  // X(2) occupies Sunday and Monday, so A, linked after it, starts on Tuesday 5th (boundary 2).
  const tuesdayStarter = () => [task('X', 2), task('A', 3)];

  it('shows a milestone linked start-to-start on the Tuesday its predecessor starts', () => {
    const r = plan([...tuesdayStarter(), task('M', 0)], [link('X', 'A'), link('A', 'M', 'SS')]);
    expect(get(r, 'A').start).toBe('2027-01-05');
    expect(get(r, 'M')).toMatchObject({ start: '2027-01-05', finish: '2027-01-05', earlyStart: '2027-01-05' });
  });

  it('shows a milestone linked finish-to-start on the Monday its predecessor finishes', () => {
    const r = plan([task('A', 2), task('M', 0)], [link('A', 'M')]);
    expect(get(r, 'A').finish).toBe('2027-01-04');
    expect(span(r, 'M')).toEqual(['2027-01-04', '2027-01-04']);
  });

  it('shows an unlinked milestone on the project start, even when that start was a weekend day', () => {
    expect(span(plan([task('M', 0)]), 'M')).toEqual([START, START]);
    const r = schedule({ projectStart: '2027-01-08', calendar: saudi, tasks: [task('M', 0)], links: [] });
    expect(span(r, 'M')).toEqual(['2027-01-10', '2027-01-10']);
    expect(r.projectFinish).toBe('2027-01-10');
  });

  it('shows the later, start-of-day date when an FS bound and an SS bound tie', () => {
    // P finishes Monday (end of day, boundary 2); A starts Tuesday (start of day, boundary 2).
    const tasks = [...tuesdayStarter(), task('P', 2), task('M', 0)];
    const both = [link('X', 'A'), link('P', 'M'), link('A', 'M', 'SS')];
    expect(span(plan(tasks, both), 'M')).toEqual(['2027-01-05', '2027-01-05']);
    expect(span(plan(tasks, [both[0]!, both[2]!, both[1]!]), 'M')).toEqual(['2027-01-05', '2027-01-05']);
  });

  it('starts the FS successor of a start-of-day milestone on the milestone own date', () => {
    const r = plan([...tuesdayStarter(), task('M', 0), task('C', 1)], [link('X', 'A'), link('A', 'M', 'SS'), link('M', 'C')]);
    expect(get(r, 'M').start).toBe('2027-01-05');
    expect(span(r, 'C')).toEqual(['2027-01-05', '2027-01-05']);
  });

  it('measures a start-to-finish milestone from the predecessor start', () => {
    // A starts at 2; SF + 1 puts M at 3, the start of Wednesday 6th.
    const r = plan([...tuesdayStarter(), task('M', 0)], [link('X', 'A'), link('A', 'M', 'SF', 1)]);
    expect(get(r, 'M').start).toBe('2027-01-06');
  });

  it('carries a milestone kind of day on to the milestones linked after it', () => {
    // M1 is the start of Tuesday, so M2 right after it is too, and a 2-day lag lands on Thursday.
    const early = plan(
      [...tuesdayStarter(), task('M1', 0), task('M2', 0), task('M3', 0)],
      [link('X', 'A'), link('A', 'M1', 'SS'), link('M1', 'M2'), link('M1', 'M3', 'FS', 2)],
    );
    expect(get(early, 'M2').start).toBe('2027-01-05');
    expect(get(early, 'M3').start).toBe('2027-01-07');
    // E1 is the end of Monday, so E2 linked start-to-start from it is still Monday, not Tuesday.
    const late = plan([task('P', 2), task('E1', 0), task('E2', 0)], [link('P', 'E1'), link('E1', 'E2', 'SS')]);
    expect(get(late, 'E1').start).toBe('2027-01-04');
    expect(get(late, 'E2').start).toBe('2027-01-04');
  });

  it('keeps constraint dates at the end of their day unless a start-of-day bound ties with them', () => {
    // SNET Wednesday 6th wins over an SS bound at the project start: the end of Wednesday.
    expect(get(plan([task('A', 3), constrained('M', 0, 'SNET', '2027-01-06')], [link('A', 'M', 'SS')]), 'M').start).toBe('2027-01-06');
    // SNET Tuesday 5th (end of day, boundary 3) ties with B starting Wednesday (boundary 3): Wednesday.
    const r = plan([task('Y', 3), task('B', 2), constrained('M', 0, 'SNET', '2027-01-05')], [link('Y', 'B'), link('B', 'M', 'SS')]);
    expect(get(r, 'M').start).toBe('2027-01-06');
  });

  it('shows a manual milestone on its own date whatever links it has', () => {
    const r = plan([...tuesdayStarter(), task('N', 0, { mode: 'manual', start: '2027-01-06' })], [link('X', 'A'), link('A', 'N', 'SS')]);
    expect(span(r, 'N')).toEqual(['2027-01-06', '2027-01-06']);
    expect(r.issues).toEqual([]);
  });

  it('moves a milestone late dates by its slack, keeping its kind of day', () => {
    // M sits at the start of Tuesday (boundary 2) with no successor; Z sets F = 10, so 8 days of slack.
    const loose = plan([...tuesdayStarter(), task('M', 0), task('Z', 10)], [link('X', 'A'), link('A', 'M', 'SS')]);
    expect(get(loose, 'M')).toMatchObject({ start: '2027-01-05', totalSlack: 8, lateStart: '2027-01-17', lateFinish: '2027-01-17' });
    // Critical milestones show their late dates on their own date, whichever kind they are.
    const tight = plan([...tuesdayStarter(), task('M', 0), task('B', 8)], [link('X', 'A'), link('A', 'M', 'SS'), link('M', 'B')]);
    expect(get(tight, 'M')).toMatchObject({ start: '2027-01-05', lateStart: '2027-01-05', totalSlack: 0, critical: true });
    const between = plan([task('A', 3), task('M', 0), task('B', 2)], [link('A', 'M'), link('M', 'B')]);
    expect(get(between, 'M')).toMatchObject({ start: '2027-01-05', lateStart: '2027-01-05', lateFinish: '2027-01-05', totalSlack: 0 });
  });

  it('ends the project on a start-of-day milestone that closes it', () => {
    // A runs Sunday 3rd to Thursday 7th; SS + 5 puts M at the start of Sunday 10th.
    const r = plan([task('A', 5), task('M', 0)], [link('A', 'M', 'SS', 5)]);
    expect(get(r, 'M').start).toBe('2027-01-10');
    expect(r.projectFinish).toBe('2027-01-10');
  });

  it('slides an ALAP milestone to the end of the last day it can reach', () => {
    const r = plan([task('Z', 10), constrained('M', 0, 'ALAP', null)]);
    expect(get(r, 'M')).toMatchObject({ earlyStart: START, start: '2027-01-14', lateStart: '2027-01-14', totalSlack: 0, critical: true });
    expect(r.projectFinish).toBe('2027-01-14');
  });
});

describe('constraints', () => {
  it('starts a Start No Earlier Than task on its date, or the next working day', () => {
    expect(span(plan([constrained('T', 2, 'SNET', '2027-01-06')]), 'T')).toEqual(['2027-01-06', '2027-01-07']);
    expect(span(plan([constrained('T', 2, 'SNET', '2027-01-08')]), 'T')).toEqual(['2027-01-10', '2027-01-11']);
  });

  it('lets links push a Start No Earlier Than task past its date', () => {
    const r = plan([task('A', 5), constrained('T', 2, 'SNET', '2027-01-06')], [link('A', 'T')]);
    expect(span(r, 'T')).toEqual(['2027-01-10', '2027-01-11']);
    expect(r.issues).toEqual([]);
  });

  it('finishes a Finish No Earlier Than task on its date, or the working day before', () => {
    expect(span(plan([constrained('T', 3, 'FNET', '2027-01-12')]), 'T')).toEqual(['2027-01-10', '2027-01-12']);
    expect(span(plan([constrained('T', 3, 'FNET', '2027-01-09')]), 'T')).toEqual(['2027-01-05', '2027-01-07']);
  });

  it('holds a Start No Later Than task against its links and reports each broken link', () => {
    // Links want T at 5; the constraint holds it at 3 (Wednesday 6th).
    const r = plan([task('A', 5), constrained('T', 2, 'SNLT', '2027-01-06')], [link('A', 'T')]);
    expect(span(r, 'T')).toEqual(['2027-01-06', '2027-01-07']);
    expect(r.issues).toEqual([{ code: 'link_conflict', taskId: 'T', linkId: 'A>T' }]);
    // T must start by 3, so A must finish by 3: A has −2 days of slack.
    expect(get(r, 'A')).toMatchObject({ totalSlack: -2, critical: true, lateStart: '2026-12-30' });
    expect(get(r, 'T').totalSlack).toBe(0);
  });

  it('caps late start with Start No Later Than even when nothing conflicts', () => {
    // X sets the finish at 10. T could start as late as 8 but must start by 5 (Sunday 10th).
    const r = plan([task('X', 10), constrained('T', 2, 'SNLT', '2027-01-10')]);
    expect(span(r, 'T')).toEqual(['2027-01-03', '2027-01-04']);
    expect(get(r, 'T')).toMatchObject({ lateStart: '2027-01-10', totalSlack: 5 });
    expect(r.issues).toEqual([]);
  });

  it('caps late finish with Finish No Later Than and wins over links', () => {
    const free = plan([task('X', 10), constrained('T', 2, 'FNLT', '2027-01-11')]);
    expect(get(free, 'T')).toMatchObject({ start: '2027-01-03', lateFinish: '2027-01-11', totalSlack: 5 });
    // Links want T at 5; it must finish by the end of Wednesday 6th (boundary 4), so it is [2, 4).
    const held = plan([task('A', 5), constrained('T', 2, 'FNLT', '2027-01-06')], [link('A', 'T')]);
    expect(span(held, 'T')).toEqual(['2027-01-05', '2027-01-06']);
    expect(held.issues).toEqual([{ code: 'link_conflict', taskId: 'T', linkId: 'A>T' }]);
  });

  it('pins a Must Start On task to its date, conflict or not, and makes it critical', () => {
    const later = plan([task('A', 3), constrained('T', 2, 'MSO', '2027-01-12')], [link('A', 'T')]);
    expect(span(later, 'T')).toEqual(['2027-01-12', '2027-01-13']);
    expect(later.issues).toEqual([]);
    expect(get(later, 'T')).toMatchObject({ totalSlack: 0, critical: true });
    const earlier = plan([task('A', 3), constrained('T', 2, 'MSO', '2027-01-04')], [link('A', 'T')]);
    expect(span(earlier, 'T')).toEqual(['2027-01-04', '2027-01-05']);
    expect(earlier.issues).toEqual([{ code: 'link_conflict', taskId: 'T', linkId: 'A>T' }]);
    expect(span(plan([constrained('T', 1, 'MSO', '2027-01-09')]), 'T')).toEqual(['2027-01-10', '2027-01-10']);
  });

  it('pins a Must Finish On task to its date, conflict or not', () => {
    expect(span(plan([constrained('T', 3, 'MFO', '2027-01-14')]), 'T')).toEqual(['2027-01-12', '2027-01-14']);
    const r = plan([task('A', 5), constrained('T', 3, 'MFO', '2027-01-07')], [link('A', 'T')]);
    expect(span(r, 'T')).toEqual(['2027-01-05', '2027-01-07']);
    expect(r.issues).toEqual([{ code: 'link_conflict', taskId: 'T', linkId: 'A>T' }]);
  });

  it('reports every link a constraint breaks, and only those', () => {
    // T is pinned to boundary 4. A wants 5 and D wants 6; B wants 1 and C exactly 4.
    const r = plan(
      [task('A', 5), task('B', 1), task('C', 4), task('D', 6), constrained('T', 1, 'MSO', '2027-01-07')],
      [link('A', 'T'), link('B', 'T'), link('C', 'T'), link('D', 'T')],
    );
    expect(r.issues).toEqual([
      { code: 'link_conflict', taskId: 'T', linkId: 'A>T' },
      { code: 'link_conflict', taskId: 'T', linkId: 'D>T' },
    ]);
  });

  it('places a constrained milestone at the end of the constraint date', () => {
    const r = plan([constrained('M', 0, 'SNET', '2027-01-06'), task('B', 1)], [link('M', 'B')]);
    expect(span(r, 'M')).toEqual(['2027-01-06', '2027-01-06']);
    expect(span(r, 'B')).toEqual(['2027-01-07', '2027-01-07']);
    // A Friday date falls back to Thursday for a milestone; its successor starts on Sunday.
    const friday = plan([constrained('M', 0, 'SNET', '2027-01-08'), task('B', 1)], [link('M', 'B')]);
    expect(span(friday, 'M')).toEqual(['2027-01-07', '2027-01-07']);
    expect(span(friday, 'B')).toEqual(['2027-01-10', '2027-01-10']);
    expect(span(plan([constrained('M', 0, 'MFO', '2027-01-12')]), 'M')).toEqual(['2027-01-12', '2027-01-12']);
  });
});

describe('as late as possible', () => {
  it('slides an ALAP task to the end of its free slack without moving anything else', () => {
    // X sets the finish at 10; A slides from [0, 2) to [8, 10), where it has no slack left.
    const r = plan([task('X', 10), constrained('A', 2, 'ALAP', null)]);
    expect(get(r, 'A')).toMatchObject({
      start: '2027-01-13',
      finish: '2027-01-14',
      earlyStart: '2027-01-03',
      earlyFinish: '2027-01-04',
      lateStart: '2027-01-13',
      totalSlack: 0,
      freeSlack: 0,
      critical: true,
    });
    expect(span(r, 'X')).toEqual(['2027-01-03', '2027-01-14']);
  });

  it('measures slack from where an ALAP task sits, right before its successor, and marks it critical', () => {
    // C(10) holds B to [10, 12). A(5) could start at 0 but slides to [5, 10): no slack left.
    const r = plan([constrained('A', 5, 'ALAP', null), task('B', 2), task('C', 10)], [link('A', 'B'), link('C', 'B')]);
    expect(get(r, 'A')).toMatchObject({
      start: '2027-01-10',
      finish: '2027-01-14',
      earlyStart: '2027-01-03',
      lateStart: '2027-01-10',
      totalSlack: 0,
      freeSlack: 0,
      critical: true,
    });
    // By where tasks sit: C at 0, A at 5, B at 10. By early start, A (also 0) would come first.
    expect(r.criticalPath).toEqual(['C', 'A', 'B']);
  });

  it('keeps the slack left over when an ALAP task can only slide part way', () => {
    // C(6) holds B to [6, 9); X(12) sets F = 12, so B may start as late as 9 and A as late as 7.
    // A's free slack is only 6 − 2 = 4, so it slides to [4, 6) and keeps 7 − 4 = 3 days of slack.
    const r = plan(
      [task('X', 12), constrained('A', 2, 'ALAP', null), task('B', 3), task('C', 6)],
      [link('A', 'B'), link('C', 'B')],
    );
    expect(get(r, 'A')).toMatchObject({ start: '2027-01-07', finish: '2027-01-10', totalSlack: 3, freeSlack: 0, critical: false });
  });

  it('slides a chain of ALAP tasks together, the last one first', () => {
    const r = plan([task('X', 10), constrained('A', 2, 'ALAP', null), constrained('B', 3, 'ALAP', null)], [link('A', 'B')]);
    expect(span(r, 'B')).toEqual(['2027-01-12', '2027-01-14']);
    expect(span(r, 'A')).toEqual(['2027-01-10', '2027-01-11']);
  });

  it('keeps an ALAP task in place when an ASAP successor leaves it no free slack', () => {
    const r = plan([task('X', 10), constrained('A', 2, 'ALAP', null), task('B', 3)], [link('A', 'B')]);
    expect(span(r, 'A')).toEqual(['2027-01-03', '2027-01-04']);
    expect(span(r, 'B')).toEqual(['2027-01-05', '2027-01-07']);
  });

  it('leaves an ASAP predecessor where it is when its ALAP successor slides', () => {
    const r = plan([task('X', 10), task('P', 1), constrained('A', 2, 'ALAP', null)], [link('P', 'A')]);
    expect(span(r, 'P')).toEqual(['2027-01-03', '2027-01-03']);
    expect(span(r, 'A')).toEqual(['2027-01-13', '2027-01-14']);
    expect(get(r, 'P')).toMatchObject({ totalSlack: 7, freeSlack: 7 });
  });
});

describe('manual tasks', () => {
  it('keeps the person dates, reports the broken link, and still drives successors', () => {
    const r = plan(
      [task('A', 5), task('M', 2, { mode: 'manual', start: '2027-01-05' }), task('C', 1)],
      [link('A', 'M'), link('M', 'C')],
    );
    expect(span(r, 'M')).toEqual(['2027-01-05', '2027-01-06']);
    expect(span(r, 'C')).toEqual(['2027-01-07', '2027-01-07']);
    expect(r.issues).toEqual([{ code: 'link_conflict', taskId: 'M', linkId: 'A>M' }]);
  });

  it('is not pulled earlier by links and ignores its constraint', () => {
    const r = plan(
      [task('A', 3), task('M', 2, { mode: 'manual', start: '2027-01-12', constraint: { type: 'MSO', date: '2027-01-04' } })],
      [link('A', 'M')],
    );
    expect(span(r, 'M')).toEqual(['2027-01-12', '2027-01-13']);
    expect(r.issues).toEqual([]);
  });

  it('sits on the project start without a start date, and a manual milestone shows its own date', () => {
    const r = plan([task('M', 2, { mode: 'manual', start: null }), task('N', 0, { mode: 'manual', start: '2027-01-06' })]);
    expect(span(r, 'M')).toEqual(['2027-01-03', '2027-01-04']);
    expect(span(r, 'N')).toEqual(['2027-01-06', '2027-01-06']);
  });
});

describe('work that is done', () => {
  const held = { constraint: { type: 'MSO' as const, date: '2027-01-03' } };
  const tasks = (percentComplete: number) => [task('A', 3), task('B', 2, { ...held, percentComplete }), task('C', 10)];

  it('makes nothing critical by its own date or by a link it went ahead of, and the link is still named (E180)', () => {
    // B is held on the first day, before the three days of A it waits for. C sets the end of the plan.
    const open = plan(tasks(50), [link('A', 'B')]);
    expect(get(open, 'A')).toMatchObject({ totalSlack: -3, critical: true });
    expect(get(open, 'B')).toMatchObject({ totalSlack: 0, critical: true });
    const done = plan(tasks(100), [link('A', 'B')]);
    expect(get(done, 'A')).toMatchObject({ totalSlack: 7, freeSlack: 7, critical: false });
    expect(get(done, 'B')).toMatchObject({ totalSlack: 8, critical: false });
    expect(done.issues).toEqual([{ code: 'link_conflict', taskId: 'B', linkId: 'A>B' }]);
    expect(done.criticalPath).toEqual(['C']);
  });

  it('still passes on the late dates of what follows it where it kept to its links', () => {
    const r = plan([task('A', 3, { percentComplete: 100 }), task('B', 4), task('C', 5)], [link('A', 'B')]);
    expect(get(r, 'A')).toMatchObject({ totalSlack: 0, critical: true });
  });
});

describe('summary tasks', () => {
  const tree = () => [
    task('S', 99, { order: 1 }),
    task('A', 3, { parentId: 'S', order: 1, percentComplete: 100 }),
    task('B', 5, { parentId: 'S', order: 2, percentComplete: 20 }),
    task('M', 0, { parentId: 'S', order: 3 }),
    task('Q', 2, { order: 2 }),
  ];

  it('rolls up dates, duration and duration-weighted percent from children', () => {
    // A [0, 3), B [3, 8), M at 8. Percent = (3 × 100 + 5 × 20 + 0) / 8 = 50.
    const r = plan(tree(), [link('A', 'B'), link('B', 'M')]);
    expect(get(r, 'S')).toMatchObject({
      summary: true,
      milestone: false,
      start: '2027-01-03',
      finish: '2027-01-12',
      duration: 8,
      percentComplete: 50,
      wbs: '1',
      level: 1,
    });
    expect(get(r, 'B')).toMatchObject({ wbs: '1.2', level: 2 });
    expect(r.tasks.map((t) => t.id)).toEqual(['S', 'A', 'B', 'M', 'Q']);
  });

  it('rolls up a nested outline and its critical flag', () => {
    const r = plan(
      [task('P', 0), task('S', 0, { parentId: 'P' }), task('A', 4, { parentId: 'S' }), task('B', 1, { parentId: 'P' })],
      [],
    );
    expect(get(r, 'P')).toMatchObject({ start: '2027-01-03', finish: '2027-01-06', duration: 4, critical: true, totalSlack: 0 });
    expect(get(r, 'S')).toMatchObject({ wbs: '1.1', level: 2, critical: true });
    expect(get(r, 'A').wbs).toBe('1.1.1');
    expect(get(r, 'B')).toMatchObject({ wbs: '1.2', critical: false, totalSlack: 3 });
  });

  it('averages percent plainly when every child is a milestone', () => {
    const r = plan([task('S', 0), task('M1', 0, { parentId: 'S', percentComplete: 100 }), task('M2', 0, { parentId: 'S' })]);
    expect(get(r, 'S')).toMatchObject({ percentComplete: 50, duration: 0, start: '2027-01-03', finish: '2027-01-03' });
  });

  it('refuses links to and from a summary and schedules as if they were not there', () => {
    const r = plan(tree(), [link('Q', 'S'), link('S', 'Q', 'SS', 2)]);
    expect(r.issues).toEqual([
      { code: 'summary_link', linkId: 'Q>S' },
      { code: 'summary_link', linkId: 'S>Q' },
    ]);
    expect(span(r, 'A')).toEqual(['2027-01-03', '2027-01-05']);
    expect(span(r, 'Q')).toEqual(['2027-01-03', '2027-01-04']);
  });

  it('ignores a constraint on a summary and says so', () => {
    const tasks = tree();
    tasks[0] = task('S', 0, { order: 1, constraint: { type: 'SNET', date: '2027-01-12' } });
    const r = plan(tasks);
    expect(r.issues).toEqual([{ code: 'summary_constraint', taskId: 'S' }]);
    expect(span(r, 'A')).toEqual(['2027-01-03', '2027-01-05']);
    tasks[0] = task('S', 0, { order: 1, constraint: { type: 'FNLT', date: '2027-01-12' } });
    expect(plan(tasks).issues).toEqual([{ code: 'summary_constraint', taskId: 'S' }]);
  });

  it('says nothing of the day a task was put on before it became a summary, once that day has come or while its tasks start after it', () => {
    const put = (date: string, statusDate?: string) => plan([task('S', 0, { order: 1, constraint: { type: 'SNET', date } }), ...tree().slice(1)], [], statusDate).issues;
    expect(put('2027-01-12', '2027-01-12')).toEqual([]);
    expect(put('2027-01-03')).toEqual([]);
    expect(put('2027-01-12', '2027-01-11')).toEqual([{ code: 'summary_constraint', taskId: 'S' }]);
  });
});

describe('slack and the critical path', () => {
  // Worked by hand. A(3) → B(4) → D(2); A → C(2) → D; C → E(1).
  //   forward:  A [0,3)  B [3,7)  C [3,5)  D [7,9)  E [5,6)   project finish F = 9
  //   backward: D LF 9, LS 7.  E LF 9, LS 8.  B LF 7, LS 3.  C LF min(7, 8) = 7, LS 5.
  //             A LF min(3, 5) = 3, LS 0.
  //   total slack = LS − ES: A 0, B 0, C 2, D 0, E 3.
  //   free slack: A min(F−3, 3−3, 3−3) = 0; B 7−7 = 0; C min(7−5, 5−5) = 0; D F−9 = 0; E F−6 = 3.
  const network = () =>
    plan(
      [task('A', 3), task('B', 4), task('C', 2), task('D', 2), task('E', 1)],
      [link('A', 'B'), link('B', 'D'), link('A', 'C'), link('C', 'D'), link('C', 'E')],
    );

  it('computes total and free slack on the worked network', () => {
    const r = network();
    const slack = Object.fromEntries(r.tasks.map((t) => [t.id, [t.totalSlack, t.freeSlack]]));
    expect(slack).toEqual({ A: [0, 0], B: [0, 0], C: [2, 0], D: [0, 0], E: [3, 3] });
    expect(get(r, 'C')).toMatchObject({ earlyStart: '2027-01-06', lateStart: '2027-01-10', lateFinish: '2027-01-11' });
    expect(get(r, 'E')).toMatchObject({ lateStart: '2027-01-13', lateFinish: '2027-01-13' });
    expect(r.projectFinish).toBe('2027-01-13');
  });

  it('lists the critical path in order', () => {
    expect(network().criticalPath).toEqual(['A', 'B', 'D']);
  });

  it('orders the critical path by early start, then WBS order', () => {
    // Listed out of order on purpose: B and C both start at 1, and C comes first in the WBS.
    const r = plan(
      [task('Z', 2), task('D', 2), task('C', 4), task('B', 4), task('A', 1)],
      [link('A', 'B'), link('A', 'C'), link('B', 'D'), link('C', 'D')],
    );
    expect(r.criticalPath).toEqual(['A', 'C', 'B', 'D']);
    expect(get(r, 'Z').totalSlack).toBe(5);
  });

  it('carries late dates back through start-to-start, finish-to-finish and start-to-finish links', () => {
    // X(10) sets F = 10. Each pair below is bound by its link, not by F.
    //   A(4) SS+1 B(6): B [1,7), LF 10, LS 4.  A LF ≤ B.LS − 1 + 4 = 7, LS 3.   slack A 3, B 3
    //   C(3) FF+2 D(2): D [3,5), LF 10, LS 8.  C LF ≤ D.LF − 2 = 8, LS 5.       slack C 5, D 5
    //   E(2) SF G(1) → H(8): G [0,1), H [1,9). H LS 2, so G LF 2, LS 1.
    //                        E LF ≤ G.LF − 0 + 2 = 4, LS 2.                     slack E 2, G 1, H 1
    const r = plan(
      [task('X', 10), task('A', 4), task('B', 6), task('C', 3), task('D', 2), task('E', 2), task('G', 1), task('H', 8)],
      [link('A', 'B', 'SS', 1), link('C', 'D', 'FF', 2), link('E', 'G', 'SF'), link('G', 'H')],
    );
    const slack = Object.fromEntries(r.tasks.map((t) => [t.id, t.totalSlack]));
    expect(slack).toEqual({ X: 0, A: 3, B: 3, C: 5, D: 5, E: 2, G: 1, H: 1 });
  });
});

describe('cycles and refused links', () => {
  it('reports a cycle, ignores the link that closes it, and schedules the rest', () => {
    const r = plan(
      [task('A', 1), task('B', 1), task('C', 1), task('D', 1)],
      [link('A', 'B'), link('B', 'C'), link('C', 'A'), link('C', 'D')],
    );
    expect(r.issues).toEqual([{ code: 'cycle', taskIds: ['A', 'B', 'C'], linkIds: ['C>A'] }]);
    expect(r.tasks.map((t) => t.start)).toEqual(['2027-01-03', '2027-01-04', '2027-01-05', '2027-01-06']);
  });

  it('reports separate cycles separately', () => {
    const r = plan(
      [task('A', 1), task('B', 1), task('C', 1), task('D', 1)],
      [link('A', 'B'), link('B', 'A'), link('C', 'D'), link('D', 'C')],
    );
    expect(r.issues).toEqual([
      { code: 'cycle', taskIds: ['A', 'B'], linkIds: ['B>A'] },
      { code: 'cycle', taskIds: ['C', 'D'], linkIds: ['D>C'] },
    ]);
  });

  it('treats a link from a task to itself as a cycle', () => {
    const r = plan([task('A', 2)], [link('A', 'A')]);
    expect(r.issues).toEqual([{ code: 'cycle', taskIds: ['A'], linkIds: ['A>A'] }]);
    expect(span(r, 'A')).toEqual(['2027-01-03', '2027-01-04']);
  });

  it('reports links to unknown tasks and second links between the same pair', () => {
    const r = plan([task('A', 2), task('B', 1)], [link('A', 'B'), { ...link('A', 'B', 'SS', 3), id: 'again' }, link('A', 'Z'), link('Y', 'B')]);
    expect(r.issues).toEqual([
      { code: 'duplicate_link', linkId: 'again' },
      { code: 'unknown_task', linkId: 'A>Z', taskId: 'Z' },
      { code: 'unknown_task', linkId: 'Y>B', taskId: 'Y' },
    ]);
    expect(span(r, 'B')).toEqual(['2027-01-05', '2027-01-05']);
  });
});

describe('deadlines', () => {
  it('flags a missed deadline without moving the task and gives it negative slack', () => {
    const r = plan([task('A', 5, { deadline: '2027-01-06' })]);
    expect(get(r, 'A')).toMatchObject({ start: '2027-01-03', finish: '2027-01-07', deadlineMissed: true, totalSlack: -1, critical: true });
  });

  it('limits late finish when the deadline is met', () => {
    // X sets F = 10; without the deadline A would have 8 days of slack. Deadline Sunday 10th is boundary 6.
    const r = plan([task('X', 10), task('A', 2, { deadline: '2027-01-10' })]);
    expect(get(r, 'A')).toMatchObject({ deadlineMissed: false, lateFinish: '2027-01-10', totalSlack: 4 });
  });

  it('passes a deadline squeeze back to predecessors', () => {
    const r = plan([task('P', 3), task('A', 2, { deadline: '2027-01-06' })], [link('P', 'A')]);
    expect(get(r, 'A')).toMatchObject({ finish: '2027-01-07', deadlineMissed: true, totalSlack: -1 });
    expect(get(r, 'P').totalSlack).toBe(-1);
  });

  it('meets a deadline on the milestone date or on a weekend after the finish', () => {
    const r = plan(
      [task('A', 5), task('M', 0, { deadline: '2027-01-07' }), task('N', 0, { deadline: '2027-01-06' }), task('B', 5, { deadline: '2027-01-08' })],
      [link('A', 'M'), link('A', 'N')],
    );
    expect(get(r, 'M').deadlineMissed).toBe(false);
    expect(get(r, 'N').deadlineMissed).toBe(true);
    expect(get(r, 'B').deadlineMissed).toBe(false);
  });

  it('counts a deadline as missed once the status date passes it with the work unfinished', () => {
    const tasks = [task('M', 0, { deadline: '2027-01-04' }), task('D', 0, { deadline: '2027-01-04', percentComplete: 100 })];
    // Planned on the 3rd, before the deadline; by the 6th, M is still not done, D is.
    expect(get(plan(tasks, [], '2027-01-03'), 'M').deadlineMissed).toBe(false);
    expect(get(plan(tasks, [], '2027-01-04'), 'M').deadlineMissed).toBe(false);
    expect(get(plan(tasks, [], '2027-01-06'), 'M').deadlineMissed).toBe(true);
    expect(get(plan(tasks, [], '2027-01-06'), 'D').deadlineMissed).toBe(false);
  });

  it('flags a summary that finishes after its own deadline', () => {
    const r = plan([task('S', 0, { deadline: '2027-01-05' }), task('A', 4, { parentId: 'S' })]);
    expect(get(r, 'S').deadlineMissed).toBe(true);
  });
});

describe('progress', () => {
  // A runs Sunday 3rd to Thursday 7th; B is held to Tuesday 12th.
  const tasks = (pa: number, pb = 0) => [task('A', 5, { percentComplete: pa }), task('B', 2, { constraint: { type: 'SNET', date: '2027-01-12' }, percentComplete: pb })];

  it('is on track at the project start by default, before any work is due', () => {
    expect(get(plan(tasks(0)), 'A').progress).toBe('on_track');
  });

  it('is behind when the plan expected more than 10 points beyond what is done', () => {
    // By the start of Wednesday 6th, 3 of 5 days (60%) were due.
    expect(get(plan(tasks(0), [], '2027-01-06'), 'A').progress).toBe('behind');
    expect(get(plan(tasks(49), [], '2027-01-06'), 'A').progress).toBe('behind');
    expect(get(plan(tasks(50), [], '2027-01-06'), 'A').progress).toBe('on_track');
  });

  it('is late once the finish has passed, and done at 100%', () => {
    expect(get(plan(tasks(90), [], '2027-01-10'), 'A').progress).toBe('late');
    expect(get(plan(tasks(100), [], '2027-01-10'), 'A').progress).toBe('done');
    expect(get(plan(tasks(90), [], '2027-01-07'), 'A').progress).toBe('on_track');
  });

  it('is not started when nothing is done and the start is still ahead', () => {
    const r = plan(tasks(0), [], '2027-01-06');
    expect(get(r, 'B').progress).toBe('not_started');
    expect(get(plan(tasks(0, 10), [], '2027-01-06'), 'B').progress).toBe('on_track');
  });

  it('judges summary tasks on their rolled-up percent', () => {
    const r = plan([task('S', 0), task('A', 4, { parentId: 'S', percentComplete: 100 }), task('B', 4, { parentId: 'S', percentComplete: 100 })], [], '2027-01-20');
    expect(get(r, 'S').progress).toBe('done');
  });
});

describe('dragging a bar', () => {
  it('sets Start No Earlier Than the new date', () => {
    expect(constraintForMove(false, '2027-01-12')).toEqual({ type: 'SNET', date: '2027-01-12' });
    expect(constraintForMove(true, '2027-01-08')).toEqual({ type: 'SNET', date: '2027-01-08' });
  });

  it('moves a weekend drop to where the bar will land when given the calendar', () => {
    expect(constraintForMove(false, '2027-01-08', saudi)).toEqual({ type: 'SNET', date: '2027-01-10' });
    expect(constraintForMove(true, '2027-01-08', saudi)).toEqual({ type: 'SNET', date: '2027-01-07' });
  });

  it('lands the dragged task and milestone on the dropped date', () => {
    const r = plan([
      task('T', 2, { constraint: constraintForMove(false, '2027-01-12', saudi) }),
      task('M', 0, { constraint: constraintForMove(true, '2027-01-12', saudi) }),
    ]);
    expect(get(r, 'T').start).toBe('2027-01-12');
    expect(get(r, 'M').start).toBe('2027-01-12');
  });
});

describe('input checks', () => {
  it('throws on malformed tasks, links and dates', () => {
    expect(code(() => plan([task('A', -1)]))).toBe('invalid_number');
    expect(code(() => plan([task('A', 1.5)]))).toBe('invalid_number');
    expect(code(() => plan([task('A', 1, { percentComplete: 120 })]))).toBe('invalid_number');
    expect(code(() => plan([constrained('A', 1, 'MSO', null)]))).toBe('missing_constraint_date');
    expect(code(() => plan([constrained('A', 1, 'SNET', '2027-13-01')]))).toBe('invalid_date');
    expect(code(() => plan([task('A', 1), task('B', 1)], [link('A', 'B', 'FS', 1.5)]))).toBe('invalid_number');
    expect(code(() => plan([task('A', 1), task('A', 2)]))).toBe('duplicate_task');
    expect(code(() => plan([task('A', 1, { parentId: 'nope' })]))).toBe('unknown_parent');
    expect(code(() => plan([task('A', 1, { parentId: 'B' }), task('B', 1, { parentId: 'A' })]))).toBe('parent_cycle');
    expect(code(() => plan([task('A', 1)], [], 'soon'))).toBe('invalid_date');
  });

  it('ignores the duration and percent stored on a summary', () => {
    const r = plan([task('S', -4, { percentComplete: 500 }), task('A', 2, { parentId: 'S' })]);
    expect(get(r, 'S')).toMatchObject({ duration: 2, percentComplete: 0 });
  });

  it('schedules an empty plan as a single day', () => {
    const r = plan([]);
    expect(r).toEqual({ projectStart: START, projectFinish: START, tasks: [], criticalPath: [], issues: [] });
  });
});
