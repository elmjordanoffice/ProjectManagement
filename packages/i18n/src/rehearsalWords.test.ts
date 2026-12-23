import { describe, expect, it } from 'vitest';
import { signSentence } from './rehearsalWords';

const plain = (text: string) => text.replace(/[\u2066-\u2069]/g, '');
const cover = { key: 'one_person_many_critical', facts: { name: 'Yousef Karim', count: 4 } };

describe('a sign in words, for the reader and for Deputy (docs/foresight.md section 7.2)', () => {
  it('says a person away with no gender in Arabic for the reader', () => {
    expect(plain(signSentence('ar', cover, { forReader: true }))).toBe('في غياب Yousef Karim تنتظر 4 مهام حرجة.');
    expect(plain(signSentence('en', cover, { forReader: true }))).toBe('If Yousef Karim is away, 4 critical tasks wait.');
  });

  it('gives Deputy the words its recorded evaluation was run on', () => {
    expect(plain(signSentence('ar', cover))).toBe('إن غاب Yousef Karim تنتظر 4 مهام حرجة.');
    expect(plain(signSentence('en', cover))).toBe('If Yousef Karim is away, 4 critical tasks wait.');
  });

  it('names a clause in the reader’s language, and as the contract writes it for Deputy', () => {
    const holidays = { key: 'holidays_missing', facts: { source: 'Clause 1.3', keyDate: '2027-09-26' } };
    expect(plain(signSentence('ar', holidays, { forReader: true }))).toContain('البند 1.3');
    expect(plain(signSentence('ar', holidays))).toContain('Clause 1.3');
  });
});
