import { describe, expect, it } from 'vitest';
import { documentsPageWords, fileMonth, fileOn, fileOnLines, missingLine, namesItsDay, plansLine, readingOf, saysLine } from './documentsPageWords';

const plain = (text: string) => text.replace(/[\u2066-\u2069\u200f\u200e]/g, '').replace(/\u00a0/g, ' ');
const en = { locale: 'en' as const, today: '2027-03-10' };
const ar = { locale: 'ar' as const, today: '2027-03-10' };

describe('a file’s state', () => {
  it('is said with its day, and its year only when it isn’t this one', () => {
    expect(plain(fileOn(en, 'draft', '2027-03-10'))).toBe('Drafted 10 March');
    expect(plain(fileOn(en, 'signed', '2026-10-22'))).toBe('Signed 22 October 2026');
    expect(plain(fileOn(ar, 'approved', '2027-03-01'))).toBe('معتمد في 1 مارس');
    expect(fileOnLines(en, 'on_task', '2026-11-03')).toEqual(['On a task']);
    expect([plain(fileOn(en, 'in_conversation', '2027-03-08')), plain(fileOn(ar, 'in_conversation', '2027-03-08'))]).toEqual(['In the conversation, 8 March', 'في المحادثة، 8 مارس']);
  });
  it('stands under its month, with the year only when it isn’t this one', () => {
    expect([fileMonth(en, '2027-03'), fileMonth(en, '2026-12')]).toEqual(['March', 'December 2026']);
    expect([fileMonth(ar, '2027-03'), fileMonth(ar, '2026-12')]).toEqual(['مارس', 'ديسمبر 2026']);
  });
  it('needs no day where the name ends in it, in either language', () => {
    expect(namesItsDay('Client progress report, 10 March 2027', '2027-03-10')).toBe(true);
    expect(namesItsDay('Client progress report, 10\u00a0March\u00a02027', '2027-03-10')).toBe(true);
    expect(namesItsDay('تقرير التقدّم للعميل، 10 مارس 2027', '2027-03-10')).toBe(true);
    expect(namesItsDay('Client progress report, 10 March 2027', '2027-03-11')).toBe(false);
    expect(namesItsDay('Services agreement', '2026-12-01')).toBe(false);
  });
  it('has one word on every paper', () => {
    for (const locale of ['en', 'ar'] as const) {
      const { state, kinds } = documentsPageWords(locale);
      // The shelf's name is the state of what stands on it, which isn't said again under each.
      expect(kinds.talk).toBe(state.in_conversation);
      expect(new Set(Object.values(state)).size).toBe(Object.keys(state).length);
    }
  });
});

describe('how far a reading is', () => {
  const read = (over: object) => readingOf('en', { status: 'parsed', shared: true, reading: { now: false, read: true, toCheck: 0, confirmed: 27, ...over } });
  it('asks before it says what was done', () => {
    expect(read({})).toEqual({ words: '27 confirmed', plain: true });
    expect(read({ toCheck: 3 })).toEqual({ words: '3 to check', plain: false });
    expect(read({ confirmed: 0 })).toBeNull();
    expect(read({ confirmed: 0, read: false })?.words).toBe('Not read yet');
    expect(readingOf('en', { status: 'parsed', shared: false, reading: null })?.words).toBe('Not shared with you');
  });
});

it('names what the contract names', () => {
  expect(plain(missingLine('en', ['Annex A']))).toBe('The contract names it.');
  expect(plain(missingLine('en', ['Hospital interface specification']))).toBe('It is Hospital interface specification.');
  expect(plain(missingLine('ar', ['Annex A', 'Annex C']))).toBe('هما الملحق أ، الملحق ج.');
});

it('counts files and places apart', () => {
  expect(plain(saysLine('en', 'hosting', 2, 3, true))).toBe('2 contract files say “hosting”, in 3 places');
  expect(plain(saysLine('en', 'released', 1, 1, false))).toBe('1 file says “released”, in 1 place');
  expect(plain(saysLine('ar', 'hosting', 2, 3, true))).toBe('كلمة hosting في ملفين من ملفات العقد، في 3 مواضع');
  expect(plain(saysLine('ar', 'released', 1, 1, false))).toBe('كلمة released في ملف واحد، في موضع واحد');
});

it('says how our plans stand', () => {
  expect(plansLine('en', 0, 7)).toBe('7 drafts, none approved yet');
  expect(plansLine('en', 3, 1)).toBe('3 approved, 1 still a draft');
  expect(plansLine('en', 4, 0)).toBe('All 4 are approved');
});
