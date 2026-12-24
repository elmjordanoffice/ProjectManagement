import { describe, expect, it } from 'vitest';
import { goesOnFrom } from './moved';

describe('the day a moved task goes on', () => {
  const preview = { from: '2027-03-10' };

  it('is the day moved work starts, for work that starts then and for what is left of work begun long before', () => {
    expect(goesOnFrom(preview, { startAfter: '2027-03-10' })).toBe('2027-03-10');
    expect(goesOnFrom(preview, { startAfter: '2027-01-25' })).toBe('2027-03-10');
  });

  it('is a later day where what it waits for puts it there, so the words never say today (E180)', () => {
    expect(goesOnFrom(preview, { startAfter: '2027-03-18' })).toBe('2027-03-18');
  });
});
