import { describe, expect, it } from 'vitest';
import { givenTo } from './givenTo';

const khalid = { id: 'khalid', open: 0, represents: true };
const salma = { id: 'salma', open: 2, represents: true };

describe('who a paper is proposed as given to', () => {
  it('is whoever holds most of their open work, whatever the order of their names', () => {
    expect(givenTo([khalid, salma])).toBe('salma');
    expect(givenTo([salma, { ...khalid, open: 1 }])).toBe('salma');
    expect(givenTo([{ ...khalid, represents: false }, salma])).toBe('salma');
  });
  it('is the one who represents them, or the only one known, where nobody holds any', () => {
    expect(givenTo([{ ...khalid, represents: false }, { ...salma, open: 0 }])).toBe('salma');
    expect(givenTo([{ ...khalid, represents: false }])).toBe('khalid');
  });
  it('is nobody where the records don’t say', () => {
    expect(givenTo([{ ...khalid, open: 2 }, salma])).toBeNull();
    expect(givenTo([khalid, { ...salma, open: 0 }])).toBeNull();
    expect(givenTo([{ ...khalid, represents: false }, { ...salma, open: 0, represents: false }])).toBeNull();
    expect(givenTo([])).toBeNull();
  });
});
