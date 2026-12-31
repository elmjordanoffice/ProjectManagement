import { describe, expect, it } from 'vitest';
import { lastChange } from './pipeline';

const at = (day: string, over: Partial<Parameters<typeof lastChange>[0][number]> = {}) => ({ day, at: `${day}T06:00:00.000Z`, same: false, none: false, ...over });

describe('when the status last changed', () => {
  it('is the last snapshot', () => {
    expect(lastChange([])).toBeNull();
    expect(lastChange([at('2027-01-04'), at('2027-02-10')])).toEqual({ on: '2027-02-10', at: '2027-02-10T06:00:00.000Z' });
  });
  it('is not the day a new version of the rule read the same', () => {
    expect(lastChange([at('2027-01-04'), at('2027-02-10'), at('2027-03-01', { same: true }), at('2027-03-09', { same: true })])?.on).toBe('2027-02-10');
  });
  it('is that day where what stood as "On track" reads as no status yet since', () => {
    expect(lastChange([at('2027-02-10'), at('2027-03-01', { same: true, none: true }), at('2027-03-09', { same: true, none: true })])?.on).toBe('2027-03-01');
  });
});
