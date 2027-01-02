import { createCalendar } from '@almodeer/schedule';
import { describe, expect, it } from 'vitest';
import type { PlanSnapshot, PlanTask } from '../plan/data';
import { canChange, changeOfCell, nextCell, savedOver, widthsOf } from './cells';

const calendar = createCalendar({ workingWeekdays: [0, 1, 2, 3, 4], holidays: [] });
const task = (more: Partial<PlanTask> = {}) =>
  ({ id: 'a', name: 'Draw the screens', milestone: false, summary: false, sprintDated: false, inSprints: false, status: 'not_started', recorded: null, percentComplete: 0, start: '2027-03-07', finish: '2027-03-11', duration: 5, predecessors: '3', assignees: [], version: 4, ...more }) as unknown as PlanTask;
const manager = { canEdit: true, myPersonId: 'me', keyDate: null, agile: null };
const member = { ...manager, canEdit: false };

describe('canChange', () => {
  it('leaves the plan to those who manage it, and progress to those who do the work as well', () => {
    expect(canChange(task(), 'start', manager)).toBe(true);
    expect(canChange(task(), 'start', member)).toBe(false);
    expect(canChange(task(), 'done', member)).toBe(false);
    expect(canChange(task({ assignees: [{ personId: 'me', allocation: 100 }] as PlanTask['assignees'] }), 'done', member)).toBe(true);
  });
  it('offers no cell whose value is not the row’s own', () => {
    expect(canChange(task({ summary: true }), 'name', manager)).toBe(true);
    expect(canChange(task({ summary: true }), 'start', manager)).toBe(false);
    expect(canChange(task({ sprintDated: true }), 'length', manager)).toBe(false);
    expect(canChange(task({ milestone: true }), 'finish', manager)).toBe(false);
    expect(canChange(task({ milestone: true }), 'start', manager)).toBe(true);
  });
  it('lets a milestone be given a length, which makes it a task again, unless something rests on its being one', () => {
    const milestone = task({ milestone: true, duration: 0 });
    expect(canChange(milestone, 'length', manager)).toBe(true);
    expect(changeOfCell(milestone, milestone, 'length', '5', calendar)).toEqual({ dates: { duration: 5 } });
    expect(canChange(milestone, 'length', member)).toBe(false);
    expect(canChange(milestone, 'length', { ...manager, keyDate: { taskId: 'a' } as PlanSnapshot['keyDate'] })).toBe(false);
    expect(canChange(milestone, 'length', { ...manager, agile: { releases: [{ milestoneId: 'a' }] } as PlanSnapshot['agile'] })).toBe(false);
    expect(canChange(task({ milestone: true, delivered: { on: '2027-03-01' } as unknown as PlanTask['delivered'] }), 'length', manager)).toBe(false);
  });
});

describe('changeOfCell', () => {
  const change = (cell: Parameters<typeof changeOfCell>[2], text: string) => changeOfCell(task(), task(), cell, text, calendar);
  it('reads what was typed', () => {
    expect(change('start', '9 Mar 2027')).toEqual({ dates: { start: '2027-03-09' } });
    expect(change('finish', '2027-03-14')).toEqual({ dates: { duration: 6 } });
    expect(change('length', '8')).toEqual({ dates: { duration: 8 } });
    expect(change('done', '40')).toEqual({ percent: 40 });
    expect(change('after', '3, 5SS+2')).toEqual({ after: '3, 5SS+2' });
  });
  it('asks nothing where nothing changed, and says what it can’t read', () => {
    expect(change('start', '7 Mar 2027')).toBeNull();
    expect(change('name', '  ')).toBeNull();
    expect(change('start', 'soon')).toEqual({ bad: 'badDate' });
    expect(change('done', 'half')).toEqual({ bad: 'badPercent' });
    expect(change('length', '-')).toEqual({ bad: 'badNumber' });
  });
});

describe('savedOver', () => {
  it('goes on top of a teammate’s other change, and against the version it began from where they changed the same cell', () => {
    const began = task();
    expect(savedOver(began, task({ version: 5, duration: 9 }), 'name', 'New name', 'en')?.version).toBe(5);
    expect(savedOver(began, task({ version: 5, name: 'Theirs' }), 'name', 'New name', 'en')?.version).toBe(4);
    expect(savedOver(began, task({ version: 5, name: 'Theirs' }), 'name', 'Draw the screens ', 'en')).toBeNull();
  });
});

describe('nextCell', () => {
  it('goes along a row, on to the next, and stops at the ends', () => {
    const rows = [task({ id: 'p', summary: true }), task({ id: 'a' })];
    expect(nextCell(rows, { id: 'p', cell: 'name' }, false, manager)).toEqual({ id: 'a', cell: 'name' });
    expect(nextCell(rows, { id: 'a', cell: 'name' }, true, manager)).toEqual({ id: 'p', cell: 'name' });
    expect(nextCell(rows, { id: 'a', cell: 'after' }, false, manager)).toBeNull();
  });
});

describe('widthsOf', () => {
  it('gives what is left to the columns that grow', () => {
    expect(widthsOf([50, 200, 100], [false, true, false], 500, 28, 2).widths).toEqual([50, 350, 100]);
  });
  it('ends the window between two columns where they don’t all fit', () => {
    const { widths, wide, fit } = widthsOf([50, 200, 100, 100], [false, true, false, false], 400, 28, 2);
    expect([wide, fit]).toEqual([true, 3]);
    expect(widths.slice(0, 3).reduce((a, b) => a + b)).toBe(372);
  });
  it('leaves the rest to be seen beside those that stay, where only those fit', () => {
    expect(widthsOf([200, 300, 100], [true, false, false], 400, 28, 1)).toEqual({ widths: [200, 300, 100], wide: true, fit: 0 });
  });
});
