import { describe, expect, it } from 'vitest';
import { joinList, linkCode, names, parseDay, parseDuration, parsePercent } from './format';

describe('typed values', () => {
  it('reads dates written several ways', () => {
    expect(parseDay('2027-02-21')).toBe('2027-02-21');
    expect(parseDay('21 Feb 2027')).toBe('2027-02-21');
    expect(parseDay('Feb 21, 2027')).toBe('2027-02-21');
    expect(parseDay('21/2/2027')).toBe('2027-02-21');
    expect(parseDay('٢١ فبراير ٢٠٢٧')).toBe('2027-02-21');
    expect(parseDay('31 Feb 2027')).toBeNull();
    expect(parseDay('soon')).toBeNull();
  });

  it('reads lengths and percents', () => {
    expect(parseDuration('12')).toBe(12);
    expect(parseDuration('12d')).toBe(12);
    expect(parseDuration('3 days')).toBe(3);
    expect(parseDuration('-1')).toBeNull();
    expect(parsePercent('40%')).toBe(40);
    expect(parsePercent('140')).toBeNull();
  });

  it('writes links as the predecessors column does', () => {
    expect(linkCode(3, { type: 'FS', lag: 0, lagUnit: 'd' })).toBe('3');
    expect(linkCode(5, { type: 'SS', lag: 2, lagUnit: 'd' })).toBe('5SS+2d');
    expect(linkCode(7, { type: 'FF', lag: -1, lagUnit: 'd' })).toBe('7FF-1d');
    expect(linkCode(2, { type: 'FS', lag: 50, lagUnit: '%' })).toBe('2FS+50%');
  });
});

describe('lists of names', () => {
  it('joins names in each language', () => {
    expect(names('en', ['Design', 'Build'])).toBe('Design and Build');
    expect(names('ar', ['التصميم', 'البناء'])).toBe('التصميم والبناء');
  });

  it('keeps a space after the Arabic "and" before a name in Latin letters', () => {
    expect(joinList('ar', ['Design', 'UX prototype'])).toBe('Design و UX prototype');
  });
});
