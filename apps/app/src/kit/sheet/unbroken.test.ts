import { describe, expect, it } from 'vitest';
import { unbroken } from './unbroken';

describe('a word with a hyphen in it', () => {
  it('stays whole, and one too long for a phone’s line breaks where the line needs it to', () => {
    expect(unbroken('the go-live date and the kick-off')).toBe('the go-\u2060live date and the kick-\u2060off');
    expect(unbroken('high-severity defects, 10-12 days')).toBe('high-\u2060severity defects, 10-\u206012 days');
    expect(unbroken('day-to-day decisions')).toBe('day-\u2060to-\u2060day decisions');
    expect(unbroken('a multi-organisational team')).toBe('a multi-organisational team');
  });

  it('leaves a hyphen that stands between words, and one that was held already', () => {
    expect(unbroken('Riyadh - Jeddah')).toBe('Riyadh - Jeddah');
    expect(unbroken(unbroken('go-live'))).toBe('go-\u2060live');
  });
});
