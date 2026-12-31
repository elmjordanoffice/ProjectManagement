import { createCalendar, SAUDI_WEEK } from '@almodeer/schedule';
import { describe, expect, it } from 'vitest';
import { bornOn, NEW_ROW, nextAfter, placeOf, withNew, type Naming } from './newRow';
import type { ScheduleRow } from './work';

const plan = [
  { id: 'start', level: 1 },
  { id: 'sign', level: 2 },
  { id: 'kick', level: 2 },
  { id: 'agenda', level: 3 },
  { id: 'build', level: 1 },
  { id: 'code', level: 2 },
];
const week = { workingWeekdays: [...SAUDI_WEEK], holidays: [], timeZone: 'Asia/Riyadh', version: 1 };
const HELD = new Set(plan.map((task) => task.id));
const naming = (after: string | null, milestone = false): Naming => ({ after, milestone, held: HELD, fresh: true, nth: 1 });

describe('the row that a new name is written in', () => {
  it('stands right after the row the keyboard is on, past all that is under it, at the same level', () => {
    expect(placeOf(plan, naming('sign'))).toEqual({ at: 2, level: 2 });
    expect(placeOf(plan, naming('kick'))).toEqual({ at: 4, level: 2 });
    expect(placeOf(plan, naming('start'))).toEqual({ at: 4, level: 1 });
  });

  it('stands at the plan’s end where the keyboard is on no row, or on one that has gone', () => {
    expect(placeOf(plan, naming(null))).toEqual({ at: 6, level: 1 });
    expect(placeOf(plan, naming('gone'))).toEqual({ at: 6, level: 1 });
    expect(placeOf([], naming(null))).toEqual({ at: 0, level: 1 });
  });

  it('goes on under what is added in it, and not under what was there before', () => {
    const added = [...plan.slice(0, 2), { id: 'a', level: 2 }, { id: 'b', level: 2 }, ...plan.slice(2)];
    expect(placeOf(added, naming('sign'))).toEqual({ at: 4, level: 2 });
  });

  it('begins today in a project under way, on its first day before that, and on a day that is worked', () => {
    expect(bornOn({ today: '2027-03-10', projectStart: '2027-01-03' })).toBe('2027-03-10');
    expect(bornOn({ today: '2027-03-10', projectStart: '2027-04-04' })).toBe('2027-04-04');
    const calendar = createCalendar({ workingWeekdays: SAUDI_WEEK });
    const friday = { today: '2027-03-12', projectStart: '2027-01-03', myPersonId: null, calendar: week, tasks: [] };
    const [task] = withNew([], naming(null), friday, calendar);
    const [milestone] = withNew([], naming(null, true), friday, calendar);
    expect(task!.task).toMatchObject({ id: NEW_ROW, name: '', milestone: false, duration: 1, start: '2027-03-14', finish: '2027-03-14' });
    expect(milestone!.task).toMatchObject({ milestone: true, duration: 0, start: '2027-03-11', finish: '2027-03-11' });
  });

  it('stands after the phase that holds what it comes after, once that is folded away', () => {
    const calendar = createCalendar({ workingWeekdays: SAUDI_WEEK });
    const tasks = [
      { id: 'start', parentId: null },
      { id: 'sign', parentId: 'start' },
      { id: 'build', parentId: null },
    ];
    const rows = [{ task: { id: 'start', level: 1 } }, { task: { id: 'build', level: 1 } }] as ScheduleRow[];
    const drawn = withNew(rows, naming('sign'), { today: '2027-03-10', projectStart: '2027-01-03', myPersonId: null, calendar: week, tasks }, calendar);
    expect(drawn.map((row) => [row.task.id, row.task.level])).toEqual([['start', 1], [NEW_ROW, 1], ['build', 1]]);
  });
});

describe('what the next one is added after', () => {
  const drawn = new Set(['a', 'b']);
  it('is the last of those added, also while the page hasn’t drawn it yet', () => {
    expect(nextAfter(['a', 'b'], drawn, new Set(['sign', 'a', 'b']), 'sign')).toBe('b');
    expect(nextAfter(['a', 'b', 'c'], drawn, new Set(['sign', 'a', 'b']), 'sign')).toBe('c');
  });

  it('is one before it once that was taken back, and what the row was opened under after them all', () => {
    expect(nextAfter(['a', 'b'], drawn, new Set(['sign', 'a']), 'sign')).toBe('a');
    expect(nextAfter(['a', 'b'], drawn, new Set(['sign']), 'sign')).toBe('sign');
    expect(nextAfter([], drawn, new Set(['build']), 'sign')).toBeNull();
    expect(nextAfter([], drawn, new Set(['build']), null)).toBeNull();
  });
});
