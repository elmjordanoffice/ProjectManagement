import { describe, expect, it } from 'vitest';
import { optionWords, signSentence, wayText } from './rehearsalWords';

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

describe('the page of scenarios, by its one name (E166)', () => {
  it('is “What if…” to the reader of a fixed thing to change, and to Deputy the words its recorded evaluation was run on', () => {
    expect(optionWords('en', 'hold_task', { forReader: true })).toBe('Hold the task in What if… to see the effect');
    expect(optionWords('ar', 'hold_task', { forReader: true })).toBe('إيقاف المهمة في «ماذا لو…» لرؤية الأثر');
    expect(optionWords('en', 'hold_task')).toBe('Hold the task in the time machine to see the effect');
    expect(optionWords('ar', 'hold_task')).toBe('إيقاف المهمة في آلة الزمن لرؤية الأثر');
    // The rest are the same words for both.
    for (const locale of ['en', 'ar'] as const) expect(optionWords(locale, 'plan_cover', { forReader: true })).toBe(optionWords(locale, 'plan_cover'));
  });

  it('is said so in Deputy’s own words too, which may hold the name it was given', () => {
    expect(wayText('Hold the task in the time machine')).toBe('Hold the task in What if…');
    expect(wayText('The time machine shows what moves.')).toBe('What if… shows what moves.');
    expect(wayText('Try the holidays in the time machine.')).toBe('Try the holidays in What if…');
    expect(wayText('إيقاف المهمة في آلة الزمن')).toBe('إيقاف المهمة في «ماذا لو…»');
    expect(wayText('إيقاف المهمة في «آلة الزمن».')).toBe('إيقاف المهمة في «ماذا لو…».');
    expect(wayText('Ask for word now')).toBe('Ask for word now');
  });
});
