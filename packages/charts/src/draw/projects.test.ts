import { describe, expect, it } from 'vitest';
import { headingOf, projectLine, projectsCalendar, type ProjectDates } from './projects';

const TODAY = '2027-03-10';
const late: ProjectDates = { today: TODAY, start: '2027-01-10', due: { on: '2027-08-31' }, lands: { plan: '2027-09-29', pace: '2027-12-08' } };
const early: ProjectDates = { today: TODAY, start: '2027-01-03', due: { on: '2027-07-29' }, lands: { plan: '2027-07-15', pace: null } };
const numbers = (d: string) => (d.match(/-?\d*\.?\d+/g) ?? []).map(Number);
const place = (width: number, dates: ProjectDates, all = [late, early]) => projectLine(width, dates, projectsCalendar(all, width));

describe('where a project is heading', () => {
  it('is the pace so far once that is past the contract, and the plan while it is in time', () => {
    expect(headingOf(late)).toEqual({ on: '2027-12-08', basis: 'pace', late: true });
    expect(headingOf(early)).toEqual({ on: '2027-07-15', basis: 'plan', late: false });
    expect(headingOf({ ...early, lands: { plan: '2027-07-15', pace: '2027-07-20' } })).toEqual({ on: '2027-07-15', basis: 'plan', late: false });
    expect(headingOf({ ...early, lands: { plan: '2027-08-02', pace: null } })).toEqual({ on: '2027-08-02', basis: 'plan', late: true });
  });

  it('is late only past the later of two dates nobody has settled', () => {
    expect(headingOf({ ...early, due: { on: '2027-07-10', or: '2027-07-20' } })).toMatchObject({ late: false });
  });

  it('is nowhere while it is too early to forecast, and nowhere once it is live', () => {
    expect(headingOf({ ...early, lands: { plan: null, pace: null } })).toBeNull();
    expect(headingOf({ ...late, metOn: '2027-03-01' })).toBeNull();
  });
});

describe('projects on one calendar', () => {
  it('have one Today, and every day is as long on each line', () => {
    const calendar = projectsCalendar([late, early], 344);
    const [a, b] = [place(344, late), place(344, early)];
    expect(a.today).toBe(b.today);
    expect(a.today).toBeCloseTo(calendar.at(TODAY));
    expect(a.due - b.due).toBeCloseTo((calendar.at('2027-08-31') - calendar.at('2027-07-29')));
  });

  it('keep every mark inside the width', () => {
    for (const dates of [late, early]) {
      for (const { d } of place(296, dates).shapes) {
        const xs = d.includes('M') ? numbers(d.split(/[A-Za-z]/)[1]!) : [];
        expect(xs[0]).toBeGreaterThanOrEqual(0);
        expect(xs[0]).toBeLessThanOrEqual(296);
      }
    }
    expect(place(296, late).lands).toBeLessThanOrEqual(296 - 6);
  });

  it('draw what is past the contract in red and dashed, and nothing red on a project in time', () => {
    expect(place(344, late).shapes.filter((s) => s.line === 'late').map((s) => s.dash)).toEqual(['5 4', undefined]);
    expect(place(344, early).shapes.some((s) => s.line === 'late')).toBe(false);
  });

  it('show only the contract where nothing can be forecast yet', () => {
    const drawn = place(344, { ...early, lands: { plan: null, pace: null } });
    expect(drawn.lands).toBeNull();
    // What has passed, what is planned, the promise with its ground, and today.
    expect(drawn.shapes).toHaveLength(4);
  });

  it('start the red line at today when the contract’s date has already passed', () => {
    const overdue: ProjectDates = { ...late, due: { on: '2027-02-20' } };
    const drawn = place(344, overdue, [overdue]);
    const red = drawn.shapes.find((s) => s.dash)!;
    expect(numbers(red.d)[0]).toBeGreaterThan(drawn.today);
    expect(drawn.shapes.some((s) => s.line === 'planned')).toBe(false);
  });

  it('end in a solid diamond on the day a project went live', () => {
    const live: ProjectDates = { ...late, metOn: '2027-03-01' };
    const drawn = place(344, live, [live, early]);
    expect(drawn.lands).toBeNull();
    expect(drawn.shapes.some((s) => s.dash || s.line === 'planned')).toBe(false);
    expect(drawn.shapes.at(-2)).toMatchObject({ fill: 'ink' });
  });
});
