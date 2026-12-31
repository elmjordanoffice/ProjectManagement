import { describe, expect, it } from 'vitest';
import { slipText } from './slipWords';
import { teamPageWords } from './teamPageWords';

const en = teamPageWords('en', '2027-03-10');
const ar = teamPageWords('ar', '2027-03-10');
const read = (line: Parameters<typeof slipText>[0]) => slipText(line).replaceAll('\u00a0', ' ');

describe('the day a piece of work is owed on', () => {
  it('is said with how many days ago that was, which stands out', () => {
    const design = { on: '2027-03-07', or: null, lateBy: 3, milestone: true };
    expect(read(en.owedOf(design).line)).toBe('Due 7 March, 3 days late');
    expect(read(ar.owedOf(design).line)).toBe('الموعد 7 مارس، متأخر 3 أيام');
    // A task has a form of its own in Arabic.
    expect(read(ar.owedOf({ ...design, milestone: false }).line)).toBe('الموعد 7 مارس، متأخرة 3 أيام');
    expect(en.owedOf(design).line.filter((bit) => bit.late)).toEqual([{ words: '3 days late', strong: true, late: true }]);
  });

  it('is both days while the contract gives two', () => {
    const release = { on: '2027-06-15', or: '2027-06-22', lateBy: 0, milestone: true };
    expect(read(en.owedOf(release).line)).toBe('Due 15 or 22 June');
    expect(read(ar.owedOf(release).line)).toBe('الموعد 15 أو 22 يونيو');
    expect(en.owedOf(release).late).toBeNull();
  });
});

it('counts the people whose columns lie past the edge, in each language’s own words', () => {
  expect([en.morePeopleOf(1), en.morePeopleOf(3)]).toEqual(['1 more person', '3 more people']);
  expect([1, 2, 3, 11].map(ar.morePeopleOf)).toEqual(['شخص آخر', 'شخصان آخران', '3 أشخاص آخرين', '11 شخصًا آخر']);
});

it('counts who is on the project after the page’s name, People, without saying it again', () => {
  expect([en.crewOf(11, 3), en.crewOf(1, 1)]).toEqual(['11 in 3 parties', '1 in 1 party']);
  expect([ar.crewOf(11, 3), ar.crewOf(2, 2)]).toEqual(['11 في 3 أطراف', '2 في طرفين']);
});
