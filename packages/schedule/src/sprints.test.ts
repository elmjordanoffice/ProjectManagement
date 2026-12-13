import { describe, expect, it } from 'vitest';
import { createCalendar, SAUDI_WEEK, WESTERN_WEEK } from './calendar';
import { moveUnfinishedWork, type MoveTaskInput } from './catchUp';
import { laySprints, sprintEngineInput, sprintSchedule, sprintsOverlap, weekStartDay, weekStartOnOrAfter, type SprintSpan } from './sprints';
import type { LinkInput } from './types';

const saudi = createCalendar({ workingWeekdays: SAUDI_WEEK });

function task(id: string, duration: number, extra: Partial<MoveTaskInput> = {}): MoveTaskInput {
  return { id, parentId: null, order: 0, duration, mode: 'auto', constraint: { type: 'ASAP', date: null }, percentComplete: 0, status: 'not_started', ...extra };
}
const fs = (a: string, b: string): LinkInput => ({ id: `${a}>${b}`, predecessorId: a, successorId: b, type: 'FS', lag: { value: 0, unit: 'd' } });

/**
 * Wadi Ghaim refill app's outline (docs/delivery-and-agile.md section 22.2): Discovery's two tasks of
 * five days from Sunday 3 January 2027, Build running in 10 sprints of two weeks after them, then
 * Rollout's training and rollout, and Rollout complete after the rollout.
 */
function outline(): MoveTaskInput[] {
  return [
    task('discovery', 0, { order: 1 }),
    task('agree', 5, { parentId: 'discovery', order: 1 }),
    task('write', 5, { parentId: 'discovery', order: 2 }),
    task('build', 0, { order: 2 }),
    task('epic', 0, { parentId: 'build', order: 1 }),
    task('story', 1, { parentId: 'epic', order: 1 }),
    task('sub', 1, { parentId: 'story', order: 1 }),
    task('later', 1, { parentId: 'epic', order: 2 }),
    task('rollout', 0, { order: 3 }),
    task('train', 10, { parentId: 'rollout', order: 1 }),
    task('roll', 20, { parentId: 'rollout', order: 2 }),
    task('complete', 0, { order: 4 }),
  ];
}
const links = [fs('agree', 'write'), fs('write', 'build'), fs('build', 'train'), fs('train', 'roll'), fs('roll', 'complete'), fs('story', 'later')];

describe('sprint dates', () => {
  it('start on the first working day of a week and end on the last working day of their last week', () => {
    expect(weekStartDay(SAUDI_WEEK)).toBe(0);
    expect(weekStartDay(WESTERN_WEEK)).toBe(1);
    // Saturday to Wednesday wraps over the week's end: it starts after its gap.
    expect(weekStartDay([6, 0, 1, 2, 3])).toBe(6);
    expect(weekStartOnOrAfter('2027-01-14', saudi)).toBe('2027-01-17');
    expect(laySprints('2027-01-17', 4, 2, saudi)).toEqual([
      { startsOn: '2027-01-17', endsOn: '2027-01-28' },
      { startsOn: '2027-01-31', endsOn: '2027-02-11' },
      { startsOn: '2027-02-14', endsOn: '2027-02-25' },
      { startsOn: '2027-02-28', endsOn: '2027-03-11' },
    ]);
  });

  it('keep to whole weeks around a holiday on a sprint’s first day', () => {
    const withHoliday = createCalendar({ workingWeekdays: SAUDI_WEEK, holidays: ['2027-01-31'] });
    expect(laySprints('2027-01-17', 3, 2, withHoliday)).toEqual([
      { startsOn: '2027-01-17', endsOn: '2027-01-28' },
      { startsOn: '2027-02-01', endsOn: '2027-02-11' },
      { startsOn: '2027-02-14', endsOn: '2027-02-25' },
    ]);
  });

  it('never overlap unless one is cancelled', () => {
    const a = { startsOn: '2027-01-17', endsOn: '2027-01-28' };
    expect(sprintsOverlap(a, { startsOn: '2027-01-28', endsOn: '2027-02-04' })).toBe(true);
    expect(sprintsOverlap(a, { startsOn: '2027-01-31', endsOn: '2027-02-11' })).toBe(false);
    expect(sprintsOverlap(a, { startsOn: '2027-01-20', endsOn: '2027-02-04', state: 'cancelled' })).toBe(false);
  });
});

describe('a plan that holds sprints', () => {
  const sprints: SprintSpan[] = laySprints('2027-01-17', 10, 2, saudi).map((d, i) => ({ id: `s${i + 1}`, ...d, state: i < 3 ? 'closed' : i === 3 ? 'active' : 'planned', phaseId: 'build' }));
  const parts = { phases: [{ id: 'build', plannedSprints: 10 }], items: [{ id: 'epic', sprintId: null }, { id: 'story', sprintId: 's4' }, { id: 'later', sprintId: null }], sprints, sprintWeeks: 2 };

  it('schedules a phase that runs in sprints as one block of its planned sprints, after its links', () => {
    const plain = sprintSchedule({ projectStart: '2027-01-03', calendar: saudi, tasks: outline(), links, ...parts, sprints: [] });
    const at = (id: string) => plain.schedule.tasks.find((t) => t.id === id)!;
    expect([at('build').start, at('build').finish, at('build').duration, at('build').summary]).toEqual(['2027-01-17', '2027-06-03', 100, false]);
    expect([at('train').start, at('train').finish]).toEqual(['2027-06-06', '2027-06-17']);
    expect([at('roll').start, at('roll').finish]).toEqual(['2027-06-20', '2027-07-15']);
    expect(at('complete').finish).toBe('2027-07-15');
    expect(plain.phases).toEqual([{ id: 'build', start: '2027-01-17', finish: '2027-06-03', started: false }]);
    expect(plain.schedule.issues).toEqual([]);
  });

  it('dates each item by its sprint, a sub-task by its item’s, an epic by what it holds, and leaves an item in no sprint off the Schedule', () => {
    const result = sprintSchedule({ projectStart: '2027-01-03', calendar: saudi, tasks: outline(), links, ...parts });
    expect(result.dated).toEqual([
      { id: 'epic', sprintId: null, start: '2027-02-28', finish: '2027-03-11' },
      { id: 'story', sprintId: 's4', start: '2027-02-28', finish: '2027-03-11' },
      { id: 'sub', sprintId: 's4', start: '2027-02-28', finish: '2027-03-11' },
      { id: 'later', sprintId: null, start: null, finish: null },
    ]);
    // Links never move an item: the one from the story to a later item is left out of the engine.
    expect(result.schedule.tasks.map((t) => t.id)).not.toContain('story');
    expect(result.schedule.issues).toEqual([]);
  });

  it('keeps a phase whose first sprint has started at that sprint’s first day, whatever its links say', () => {
    const late = outline().map((t) => (t.id === 'write' ? { ...t, duration: 8 } : t));
    const result = sprintSchedule({ projectStart: '2027-01-03', calendar: saudi, tasks: late, links, ...parts });
    expect(result.phases).toEqual([{ id: 'build', start: '2027-01-17', finish: '2027-06-03', started: true }]);
    const prepared = sprintEngineInput(late, links, parts, saudi);
    expect(prepared.started).toEqual(['build']);
    expect(prepared.blocks.get('build')).toBe(100);
  });

  it('lengthens a phase whose sprints run past its planned ones', () => {
    const more = [...sprints, { id: 's11', startsOn: '2027-06-06', endsOn: '2027-06-17', state: 'planned' as const, phaseId: 'build' }];
    expect(sprintEngineInput(outline(), links, { ...parts, sprints: more }, saudi).blocks.get('build')).toBe(110);
  });

  it('leaves a started phase where it is when unfinished work moves after today', () => {
    const prepared = sprintEngineInput(outline().map((t) => (t.id === 'agree' || t.id === 'write' ? { ...t, percentComplete: 100, status: 'done' as const } : t)), links, parts, saudi);
    const moved = moveUnfinishedWork({ projectStart: '2027-01-03', calendar: saudi, tasks: prepared.tasks, links: prepared.links, today: '2027-03-10', keep: prepared.started });
    expect(moved.edits.map((e) => e.taskId)).not.toContain('build');
    expect(moved.after.tasks.find((t) => t.id === 'build')!.start).toBe('2027-01-17');
  });
});
