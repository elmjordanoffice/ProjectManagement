import { describe, expect, it } from 'vitest';
import { dayNow } from './dayNow';

const at = (iso: string) => new Date(iso);
/** The answer comes now. */
const says = (said: string, now: Date, zone: string) => dayNow(said, now.getTime(), now, zone);

describe('the day it is for whoever starts a project', () => {
  it('is the day in Riyadh at 1 in the morning, though it is still the day before in UTC', () => {
    expect(says('2027-03-09', at('2027-03-09T22:00:00Z'), 'Asia/Riyadh')).toBe('2027-03-10');
  });
  it('is the set day of a copy that has one, by the same clock', () => {
    expect(says('2027-03-20', at('2027-03-09T22:00:00Z'), 'Asia/Riyadh')).toBe('2027-03-20');
    expect(says('2026-11-08', at('2027-03-09T22:00:00Z'), 'Asia/Riyadh')).toBe('2026-11-08');
  });
  it('is the day in Los Angeles at 5 in the afternoon, though it is the next one in UTC', () => {
    expect(says('2027-03-10', at('2027-03-10T01:00:00Z'), 'America/Los_Angeles')).toBe('2027-03-09');
  });
  it('is today and not the day an answer was kept, and a set day stands then too', () => {
    const kept = at('2027-03-09T09:00:00Z').getTime();
    const now = at('2027-03-12T06:00:00Z');
    expect(dayNow('2027-03-09', kept, now, 'Asia/Riyadh')).toBe('2027-03-12');
    expect(dayNow('2027-03-20', kept, now, 'Asia/Riyadh')).toBe('2027-03-20');
  });
});
