import { describe, expect, it } from 'vitest';
import { mineDayWords } from './mineDayWords';

const TODAY = '2027-03-10';
const en = mineDayWords('en', TODAY);
const ar = mineDayWords('ar', TODAY);
const plain = (text: string) => text.replaceAll('\u00a0', ' ').replace(/[\u200e\u2066-\u2069]/g, '');
const said = (words: { lastSaid: typeof en.lastSaid }, one: Partial<Parameters<typeof en.lastSaid>[0]>) => words.lastSaid({ percent: 60, level: null, on: null, day: null, ...one }).map(plain).join(' · ');

describe('what someone last said about their work', () => {
  it('is how far it is and how sure they were, or the day they gave, with when', () => {
    expect(said(en, { level: 'likely', on: '2027-03-02' })).toBe('60% done · you said likely on 2 March');
    expect(said(en, { level: 'will_miss', on: TODAY, day: '2027-03-18' })).toBe('60% done · 18 March, said today');
    expect(said(en, { level: 'will_miss', on: '2027-03-08', day: '2027-03-18' })).toBe('60% done · you said 18 March on 8 March');
    expect(said(ar, { level: 'likely', on: '2027-03-02' })).toBe('اكتمل 60% · آخر تقدير منك في 2 مارس: مرجّح');
  });

  it('is only how far it is where nothing was said, and says a start only with something beside it', () => {
    expect(said(en, { percent: 0 })).toBe('0% done');
    expect(said(en, { percent: 0, level: 'sure', on: TODAY })).toBe('you said sure today');
    expect(said(en, { percent: 100, level: 'sure', on: TODAY })).toBe('Done, you said so today');
  });
});

describe('the answer', () => {
  it('goes to the manager by name, and in Arabic to the project’s management', () => {
    expect([en.send('Layla Haddad'), en.send(null)]).toEqual(['Send to Layla', 'Send to the project manager']);
    expect(['Layla Haddad', 'ليلى حداد'].map(ar.send)).toEqual(['إرسال الإجابة إلى إدارة المشروع', 'إرسال الإجابة إلى ليلى']);
    expect(ar.askedBy('Layla Haddad', TODAY)).toBe('سؤال من إدارة المشروع اليوم');
    expect([en.has('Layla Haddad', false), en.has('Layla Haddad', true)]).toEqual(['Layla has your answer', 'Layla knows it’s done']);
  });

  it('says what can start after it, and what else that waits for', () => {
    expect(en.then([])).toBe('can start after it');
    expect(en.then(['UX design and clickable prototype'])).toBe('can start after it, once UX design and clickable prototype is in too');
    expect(en.then(['A', 'B'])).toBe('can start after it, once A and B are in too');
  });

  it('says the same in two lines of a phone: what waits before a day is chosen, and how many more it waits for after', () => {
    expect(plain(en.waitsForIt('Client review of the design'))).toBe('Client review of the design waits for this.');
    expect([0, 1, 2].map((n) => plain(en.nextStartsShort('Client review', n)))).toEqual(['Client review can start after it.', 'Client review can start after it, once 1 more is in too.', 'Client review can start after it, once 2 more are in too.']);
    expect(plain(ar.nextStartsShort('مراجعة التصميم', 2))).toBe('يمكن أن تبدأ بعدها «مراجعة التصميم»، حين ينتهي عملان آخران أيضًا.');
    expect(plain(ar.waitsForIt('مراجعة التصميم'))).toBe('«مراجعة التصميم» بانتظار هذا العمل.');
  });

  it('names both dates while the contract holds two', () => {
    expect(plain(en.holds('2027-06-15', '2027-06-22'))).toBe('Will it be done by 15 or 22 June?');
    expect(plain(ar.holds('2027-06-15', null))).toBe('هل تنتهي بحلول 15 يونيو؟');
  });
});

describe('what stands behind it', () => {
  it('is counted right in both languages', () => {
    expect([1, 19].map(en.waitOnIt)).toEqual(['1 commitment waits on it', '19 commitments wait on it']);
    expect(en.after(15, 2)).toEqual({ count: '15 more', rest: 'start after it, and 2 wait on this task alone' });
    expect(en.after(1, 1).rest).toBe('starts after it, and 1 waits on this task alone');
    expect(new Set([1, 2, 5, 11, 100].map(ar.waitOnIt)).size).toBe(5);
    expect(ar.after(15, 2).rest).toBe('تبدأ بعدها، واثنان ينتظران هذه المهمة وحدها');
  });

  it('counts the reader’s other projects as a person would', () => {
    expect([1, 2, 4].map(en.others)).toEqual(['Your other project', 'Your other two projects', 'Your other four projects']);
    expect([1, 2, 4].map(ar.others).map(plain)).toEqual(['مشروعك الآخر', 'مشروعاك الآخران', 'مشاريعك الـ4 الأخرى']);
  });
});
