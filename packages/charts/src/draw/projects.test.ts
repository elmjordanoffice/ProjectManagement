import { describe, expect, it } from 'vitest';
import { isContractDay } from './test/laws';
import { headingOf, projectLine, projectsCalendar, type ProjectDates } from './projects';

const TODAY = '2027-03-10';
const late: ProjectDates = { today: TODAY, start: '2027-01-10', due: { on: '2027-08-31' }, lands: { plan: '2027-09-29', pace: '2027-12-08' } };
const early: ProjectDates = { today: TODAY, start: '2027-01-03', due: { on: '2027-07-29' }, lands: { plan: '2027-07-15', pace: '2027-07-20' } };
const numbers = (d: string) => (d.match(/-?\d*\.?\d+/g) ?? []).map(Number);
const place = (width: number, dates: ProjectDates, all = [late, early]) => projectLine(width, dates, projectsCalendar(all, width));

describe('where a project is heading', () => {
  it('is where the pace so far takes it, in time or not', () => {
    expect(headingOf(late)).toEqual({ on: '2027-12-08', late: true });
    expect(headingOf(early)).toEqual({ on: '2027-07-20', late: false });
  });

  it('is late past the first of two dates nobody has settled', () => {
    expect(headingOf({ ...early, due: { on: '2027-07-10', or: '2027-07-29' } })).toMatchObject({ late: true });
  });

  it('is nowhere without a pace, for whoever reads no forecast, and once it is live', () => {
    expect(headingOf({ ...early, lands: { plan: '2027-07-15', pace: null } })).toBeNull();
    expect(headingOf({ ...early, lands: null })).toBeNull();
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
    expect(place(344, late).shapes.filter((s) => s.line === 'late')).toHaveLength(2);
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
    const red = drawn.shapes.find((s) => s.line === 'late' && s.width === 2.5)!;
    expect(numbers(red.d)[0]).toBeGreaterThan(drawn.today);
    expect(drawn.shapes.some((s) => s.line === 'planned')).toBe(false);
  });

  it('keep both dates of a contract that gives two inside the width', () => {
    const two: ProjectDates = { ...early, due: { on: '2027-07-29', or: '2027-12-20' } };
    const drawn = place(296, two, [late, two]);
    const given = drawn.shapes.filter(isContractDay);
    expect(given).toHaveLength(2);
    for (const { d } of given) expect(numbers(d)[0]).toBeLessThanOrEqual(296);
  });

  it('break the heavy line round the contract’s day, which ink on ink would hide', () => {
    const overdue: ProjectDates = { ...late, due: { on: '2027-02-20' } };
    const drawn = place(344, overdue, [overdue]);
    const bars = drawn.shapes.filter((s) => s.fill === 'ink');
    expect(bars).toHaveLength(2);
    const wide = (d: string) => numbers(d.split(/[A-Za-z]/)[1]!)[0]!;
    expect(wide(bars[1]!.d)).toBeGreaterThan(drawn.due + 3);
  });

  it('draw one mark where two would lie on each other', () => {
    const outlines = (dates: ProjectDates) => place(344, dates, [late, dates]).shapes.filter((s) => s.fill === 'ground' || isContractDay(s)).length;
    expect(outlines({ ...early, lands: { plan: null, pace: '2027-07-24' } })).toBe(1);
    expect(outlines({ ...early, due: { on: '2027-07-29', or: '2027-08-02' }, lands: null })).toBe(1);
    expect(outlines({ ...late, metOn: '2027-08-31' })).toBe(0);
  });

  it('stop at the contract’s date for a reader who isn’t told whether it is live, and start nowhere without a start', () => {
    const drawn = place(344, { ...early, today: '2027-12-01', lands: null, untold: true });
    expect(drawn.shapes.some((s) => s.line === 'planned')).toBe(false);
    const bar = drawn.shapes.filter((s) => s.fill === 'ink');
    expect(bar).toHaveLength(1);
    expect(place(344, { ...early, start: null }).shapes.some((s) => s.fill === 'ink')).toBe(false);
  });

  it('end in a solid diamond on the day a project went live', () => {
    const live: ProjectDates = { ...late, metOn: '2027-03-01' };
    const drawn = place(344, live, [live, early]);
    expect(drawn.lands).toBeNull();
    expect(drawn.shapes.some((s) => s.line === 'late' || s.line === 'planned')).toBe(false);
    expect(drawn.shapes.at(-2)).toMatchObject({ fill: 'ink' });
  });
});
