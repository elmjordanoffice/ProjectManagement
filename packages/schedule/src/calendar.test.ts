import { describe, expect, it } from 'vitest';
import { createCalendar, dayNumber, SAUDI_WEEK, WESTERN_WEEK } from './calendar';
import { ScheduleInputError } from './errors';

// January 2027: Friday the 1st, so Sunday 3, 10, 17 … and Thursday 7, 14, 21 …
const saudi = createCalendar({ workingWeekdays: SAUDI_WEEK });
const western = createCalendar({ workingWeekdays: WESTERN_WEEK });

function addDays(date: string, n: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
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

describe('calendar', () => {
  it('counts and writes every day from 1890 to 2410 as Date does, and refuses a day no calendar has', () => {
    const everyDay = createCalendar({ workingWeekdays: [0, 1, 2, 3, 4, 5, 6] });
    const [first, last] = [Date.UTC(1890, 0, 1) / 86_400_000, Date.UTC(2410, 11, 31) / 86_400_000];
    const wrong: string[] = [];
    for (let day = first; day <= last; day++) {
      const date = new Date(day * 86_400_000).toISOString().slice(0, 10);
      if (dayNumber(date) !== day || everyDay.addWorkdays(date, 0) !== date) wrong.push(date);
    }
    expect(wrong).toEqual([]);
    for (const no of ['2027-02-29', '2100-02-29', '2027-04-31', '2027-13-01', '2027-00-10', '2027-01-00', '0099-01-01', '2027-1-01', '2027-01-01T00:00', '']) expect([no, code(() => dayNumber(no))]).toEqual([no, 'invalid_date']);
    expect(dayNumber('2028-02-29') - dayNumber('2028-02-28')).toBe(1);
  });

  it('knows the Saudi weekend is Friday and Saturday', () => {
    expect(saudi.isWorkday('2027-01-07')).toBe(true); // Thursday
    expect(saudi.isWorkday('2027-01-08')).toBe(false); // Friday
    expect(saudi.isWorkday('2027-01-09')).toBe(false); // Saturday
    expect(saudi.isWorkday('2027-01-10')).toBe(true); // Sunday
    expect(western.isWorkday('2027-01-10')).toBe(false);
    expect(western.isWorkday('2027-01-08')).toBe(true);
  });

  it('numbers consecutive working days one apart across the weekend', () => {
    expect(saudi.index('2027-01-10') - saudi.index('2027-01-07')).toBe(1);
    expect(western.index('2027-01-11') - western.index('2027-01-08')).toBe(1);
    expect(saudi.dateAt(saudi.index('2027-01-07') + 1)).toBe('2027-01-10');
  });

  it('gives a non-working date the index of the next working day', () => {
    expect(saudi.index('2027-01-08')).toBe(saudi.index('2027-01-10'));
    expect(saudi.index('2027-01-09')).toBe(saudi.index('2027-01-10'));
    expect(western.index('2027-01-09')).toBe(western.index('2027-01-11'));
  });

  it('adds working days forwards and backwards over the weekend', () => {
    expect(saudi.addWorkdays('2027-01-07', 1)).toBe('2027-01-10');
    expect(saudi.addWorkdays('2027-01-03', 5)).toBe('2027-01-10');
    expect(saudi.addWorkdays('2027-01-10', -1)).toBe('2027-01-07');
    expect(saudi.addWorkdays('2027-01-14', -10)).toBe('2026-12-31');
    expect(western.addWorkdays('2027-01-08', 1)).toBe('2027-01-11');
    expect(western.addWorkdays('2027-01-11', -1)).toBe('2027-01-08');
  });

  it('counts a non-working start from the next working day', () => {
    expect(saudi.addWorkdays('2027-01-08', 0)).toBe('2027-01-10');
    expect(saudi.addWorkdays('2027-01-08', 1)).toBe('2027-01-11');
    expect(saudi.addWorkdays('2027-01-09', -1)).toBe('2027-01-07');
  });

  it('counts working days from the first date up to, not including, the second', () => {
    expect(saudi.workdaysBetween('2027-01-03', '2027-01-10')).toBe(5);
    expect(saudi.workdaysBetween('2027-01-03', '2027-01-03')).toBe(0);
    expect(saudi.workdaysBetween('2027-01-10', '2027-01-03')).toBe(-5);
    expect(saudi.workdaysBetween('2027-01-07', '2027-01-09')).toBe(1);
  });

  it('finds the next and previous working days, strictly', () => {
    expect(saudi.nextWorkday('2027-01-07')).toBe('2027-01-10');
    expect(saudi.nextWorkday('2027-01-08')).toBe('2027-01-10');
    expect(saudi.nextWorkday('2027-01-03')).toBe('2027-01-04');
    expect(saudi.previousWorkday('2027-01-10')).toBe('2027-01-07');
    expect(saudi.previousWorkday('2027-01-09')).toBe('2027-01-07');
    expect(western.previousWorkday('2027-01-11')).toBe('2027-01-08');
  });

  it('skips a Saudi National Day that falls on a Thursday', () => {
    const cal = createCalendar({ workingWeekdays: SAUDI_WEEK, holidays: ['2027-09-23'] });
    expect(cal.isWorkday('2027-09-23')).toBe(false);
    expect(cal.addWorkdays('2027-09-22', 1)).toBe('2027-09-26');
    expect(cal.addWorkdays('2027-09-26', -1)).toBe('2027-09-22');
    expect(cal.index('2027-09-23')).toBe(cal.index('2027-09-26'));
    expect(cal.workdaysBetween('2027-09-19', '2027-09-26')).toBe(4);
  });

  it('skips a run of Eid holidays in the middle of the week', () => {
    const cal = createCalendar({ workingWeekdays: SAUDI_WEEK, holidays: ['2027-01-05', '2027-01-06'] });
    expect(cal.addWorkdays('2027-01-04', 1)).toBe('2027-01-07');
    expect(cal.addWorkdays('2027-01-07', -1)).toBe('2027-01-04');
    expect(cal.index('2027-01-05')).toBe(cal.index('2027-01-07'));
    expect(cal.workdaysBetween('2027-01-03', '2027-01-10')).toBe(3);
    expect(cal.previousWorkday('2027-01-07')).toBe('2027-01-04');
    expect(cal.nextWorkday('2027-01-04')).toBe('2027-01-07');
  });

  it('skips Western Christmas and New Year that fall on Fridays', () => {
    const cal = createCalendar({ workingWeekdays: WESTERN_WEEK, holidays: ['2026-12-25', '2027-01-01'] });
    expect(cal.addWorkdays('2026-12-24', 1)).toBe('2026-12-28');
    expect(cal.addWorkdays('2026-12-24', 6)).toBe('2027-01-05');
    expect(cal.addWorkdays('2027-01-05', -6)).toBe('2026-12-24');
    expect(cal.workdaysBetween('2026-12-21', '2027-01-04')).toBe(8);
  });

  it('ignores a holiday that falls on the weekend and repeats in the list', () => {
    const cal = createCalendar({ workingWeekdays: SAUDI_WEEK, holidays: ['2027-01-08', '2027-01-08'] });
    expect(cal.holidays).toEqual(['2027-01-08']);
    expect(cal.addWorkdays('2027-01-07', 1)).toBe('2027-01-10');
  });

  it('works with a single working weekday', () => {
    const fridays = createCalendar({ workingWeekdays: [5] });
    expect(fridays.addWorkdays('2027-01-01', 1)).toBe('2027-01-08');
    expect(fridays.addWorkdays('2027-01-03', 0)).toBe('2027-01-08');
    expect(fridays.workdaysBetween('2027-01-01', '2027-02-01')).toBe(5);
  });

  it('agrees with counting day by day over three years of random holidays and offsets', () => {
    // mulberry32: small, seeded, and the same on every machine.
    let seed = 7;
    const rand = () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
    };
    const holidays = Array.from({ length: 40 }, () => addDays('2026-01-01', Math.floor(rand() * 1100)));
    const holidaySet = new Set(holidays);
    for (const week of [SAUDI_WEEK, WESTERN_WEEK, [0, 2, 4]]) {
      const cal = createCalendar({ workingWeekdays: week, holidays });
      const works = (date: string) => week.includes(new Date(`${date}T00:00:00Z`).getUTCDay()) && !holidaySet.has(date);
      for (let k = 0; k < 150; k++) {
        const from = addDays('2026-03-01', Math.floor(rand() * 700));
        const n = Math.floor(rand() * 240) - 120;
        // Day by day: roll forward to a working day, then step n working days.
        let date = from;
        while (!works(date)) date = addDays(date, 1);
        for (let left = Math.abs(n); left > 0; ) {
          date = addDays(date, Math.sign(n));
          if (works(date)) left--;
        }
        expect(cal.addWorkdays(from, n)).toBe(date);
        expect(cal.isWorkday(from)).toBe(works(from));
        const [lo, hi] = from < date ? [from, date] : [date, from];
        let counted = 0;
        for (let d = lo; d < hi; d = addDays(d, 1)) if (works(d)) counted++;
        expect(cal.workdaysBetween(lo, hi)).toBe(counted);
      }
    }
  });

  it('jumps decades ahead and back without drifting', () => {
    const cal = createCalendar({ workingWeekdays: SAUDI_WEEK, holidays: ['2030-09-23', '2040-02-22'] });
    const far = cal.addWorkdays('2027-01-03', 5 * 52 * 30);
    expect(cal.workdaysBetween('2027-01-03', far)).toBe(5 * 52 * 30);
    expect(cal.addWorkdays(far, -5 * 52 * 30)).toBe('2027-01-03');
  });

  it('refuses a calendar without working days, a weekday out of range, and malformed dates', () => {
    expect(code(() => createCalendar({ workingWeekdays: [] }))).toBe('no_working_days');
    expect(code(() => createCalendar({ workingWeekdays: [1, 7] }))).toBe('invalid_weekday');
    expect(code(() => createCalendar({ workingWeekdays: [1.5] }))).toBe('invalid_weekday');
    expect(code(() => createCalendar({ workingWeekdays: SAUDI_WEEK, holidays: ['2027-02-30'] }))).toBe('invalid_date');
    expect(code(() => saudi.index('2027-1-3'))).toBe('invalid_date');
    expect(code(() => saudi.isWorkday('03/01/2027'))).toBe('invalid_date');
    expect(code(() => saudi.addWorkdays('2027-01-03', 1.5))).toBe('invalid_number');
    expect(code(() => saudi.dateAt(Number.NaN))).toBe('invalid_number');
  });
});
