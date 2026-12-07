import { describe, expect, it } from 'vitest';
import { addDays, addMonths, monthWeeks, moveDay, quickDays, weekdayOf, weekdayOrder } from './dates';

describe('the date picker’s calendar', () => {
  it('lays a month out in weeks that start on the project’s first working day', () => {
    // March 2027 starts on a Monday.
    const sunday = monthWeeks('2027-03-01', 0);
    expect(sunday[0]).toEqual([null, '2027-03-01', '2027-03-02', '2027-03-03', '2027-03-04', '2027-03-05', '2027-03-06']);
    expect(sunday.at(-1)).toEqual(['2027-03-28', '2027-03-29', '2027-03-30', '2027-03-31', null, null, null]);
    const monday = monthWeeks('2027-03-14', 1);
    expect(monday[0]![0]).toBe('2027-03-01');
    expect(monday.flat().filter(Boolean)).toHaveLength(31);
    expect(monday.every((w) => w.length === 7)).toBe(true);
  });

  it('counts across months and years', () => {
    expect(addDays('2027-02-27', 2)).toBe('2027-03-01');
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31');
    expect(addMonths('2027-12-01', 1)).toBe('2028-01-01');
    expect(addMonths('2027-01-01', -1)).toBe('2026-12-01');
    expect(weekdayOf('2027-03-10')).toBe(3);
    expect(weekdayOrder(0)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(weekdayOrder(1)).toEqual([1, 2, 3, 4, 5, 6, 0]);
  });

  it('offers today, tomorrow, the start of next week and a week after the date chosen', () => {
    // 10 March 2027 is a Wednesday; in a week that starts on Sunday, the next one starts on 14 March.
    expect(quickDays('2027-03-10', 0, null)).toEqual({ today: '2027-03-10', tomorrow: '2027-03-11', nextWeek: '2027-03-14', weekLater: '2027-03-17' });
    expect(quickDays('2027-03-10', 0, '2027-04-01').weekLater).toBe('2027-04-08');
    // On the first day of the week itself, "next week" is seven days on, never today.
    expect(quickDays('2027-03-14', 0, null).nextWeek).toBe('2027-03-21');
    expect(quickDays('2027-03-10', 1, null).nextWeek).toBe('2027-03-15');
  });

  it('moves with the arrow keys the way the page reads', () => {
    expect(moveDay('2027-03-10', 'ArrowRight', false)).toBe('2027-03-11');
    expect(moveDay('2027-03-10', 'ArrowRight', true)).toBe('2027-03-09');
    expect(moveDay('2027-03-10', 'ArrowDown', true)).toBe('2027-03-17');
    expect(moveDay('2027-03-10', 'ArrowUp', false)).toBe('2027-03-03');
    expect(moveDay('2027-03-10', 'Enter', false)).toBeNull();
  });
});
