import { describe, expect, it } from 'vitest';
import { quotedIn } from './quoted';

describe('a clause round the words that prove a fact', () => {
  it('sets the words apart where they stand', () => {
    expect(quotedIn('The Client shall pay within 45 days of receipt.', 'within 45 days', 'en')).toEqual({ before: 'The Client shall pay ', key: 'within 45 days', after: ' of receipt.', language: 'en' });
  });

  it('cuts a long clause at a word on each side, and marks nothing where the words are gone', () => {
    const long = `${'one two '.repeat(60)}KEY${' three four'.repeat(60)}`;
    const { before, key, after } = quotedIn(long, 'KEY', 'en');
    expect(key).toBe('KEY');
    expect(before).toMatch(/^…\u00a0(one|two) /);
    expect(after).toMatch(/ (three|four)\u00a0…$/);
    expect(quotedIn('The clause as it is now.', 'as it was', 'en')).toMatchObject({ before: 'The clause as it is now.', key: '' });
  });
});
