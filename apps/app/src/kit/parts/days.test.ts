import { describe, expect, it } from 'vitest';
import { daysToChoose, moveDay, weekdayOf, weeksTo } from './days';

const TODAY = '2027-03-10';

describe('the days to choose one from', () => {
  it('start on the Sunday of this week and leave out what has passed', () => {
    const days = daysToChoose(TODAY, { weeks: 3, row: false });
    expect(days).toHaveLength(21);
    expect(days.slice(0, 5)).toEqual([null, null, null, '2027-03-10', '2027-03-11']);
    expect(days.at(-1)).toBe('2027-03-27');
    expect(weekdayOf('2027-03-07')).toBe(0);
  });

  it('are the next seven alone in a row', () => {
    expect(daysToChoose(TODAY, { weeks: 3, row: true })).toEqual(['2027-03-10', '2027-03-11', '2027-03-12', '2027-03-13', '2027-03-14', '2027-03-15', '2027-03-16']);
  });

  it('are moved through by a day along the page and a week up or down, and never past an end', () => {
    const days = daysToChoose(TODAY, { weeks: 3, row: false });
    const to = (key: string, at = '2027-03-18', rtl = false) => moveDay(key, at, days, rtl);
    expect([to('ArrowRight'), to('ArrowLeft'), to('ArrowDown'), to('ArrowUp')]).toEqual(['2027-03-19', '2027-03-17', '2027-03-25', '2027-03-11']);
    expect([to('ArrowRight', '2027-03-18', true), to('ArrowLeft', '2027-03-18', true)]).toEqual(['2027-03-17', '2027-03-19']);
    expect([to('ArrowLeft', TODAY), to('ArrowUp', TODAY), to('ArrowRight', '2027-03-27'), to('ArrowDown', '2027-03-25')]).toEqual([TODAY, TODAY, '2027-03-27', '2027-03-25']);
    expect([to('Home'), to('End'), to('Enter')]).toEqual([TODAY, '2027-03-27', null]);
  });

  it('are as many weeks as a chosen day needs', () => {
    expect([weeksTo(TODAY, null, 3), weeksTo(TODAY, '2027-03-27', 3), weeksTo(TODAY, '2027-03-28', 3), weeksTo(TODAY, '2027-05-01', 3)]).toEqual([3, 3, 4, 8]);
  });
});
