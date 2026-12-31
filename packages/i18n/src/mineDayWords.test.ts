import { describe, expect, it } from 'vitest';
import { mineDayWords } from './mineDayWords';

const TODAY = '2027-03-10';
const en = mineDayWords('en', TODAY);
const ar = mineDayWords('ar', TODAY);
const plain = (text: string) => text.replaceAll('\u00a0', ' ').replace(/[\u200e\u2066-\u2069]/g, '');
const said = (words: { lastSaid: typeof en.lastSaid }, one: Partial<Parameters<typeof en.lastSaid>[0]>) => words.lastSaid({ percent: 60, level: null, on: null, day: null, ...one }).map(plain).join(' · ');

describe('what someone last said about their work', () => {
  it('is how far it is and how sure they were, or the day they gave, with when', () => {
    expect(said(en, { level: 'likely', on: '2027-03-02' })).toBe('60% done · on 2 March you said it would likely be on time');
    expect(said(en, { level: 'will_miss', on: TODAY, day: '2027-03-18' })).toBe('60% done · 18 March, said today');
    expect(said(en, { level: 'will_miss', on: '2027-03-08', day: '2027-03-18' })).toBe('60% done · on 8 March you said 18 March');
    expect(said(ar, { level: 'likely', on: '2027-03-02' })).toBe('اكتمل 60% · آخر تقدير منك في 2 مارس: الموعد مرجّح');
  });

  it('is only how far it is where nothing was said, and says a start only with something beside it', () => {
    expect(said(en, { percent: 0 })).toBe('0% done');
    expect(said(en, { percent: 0, level: 'sure', on: TODAY })).toBe('Today you said it would be on time');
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
    expect(plain(en.dueOn({ on: '2027-06-15', or: '2027-06-22' }))).toBe('Due 15 or 22 June');
  });

  it('says the contract’s own day where that is a day off, with the working day before it', () => {
    const off = { on: '2027-05-15', by: '2027-05-13', holiday: false };
    expect(plain(en.dueOn({ on: '2027-05-13', off }))).toBe('Due 15 May (a Saturday, so by 13 May)');
  });
});

describe('the dark tile’s line', () => {
  const whole = ({ figure, words }: { figure?: string; words: string }) => plain([figure, words].filter(Boolean).join(' '));

  it('says what waits on their late work, once, after its figure', () => {
    expect([[1, 1], [19, 1], [19, 2]].map(([held, late]) => whole(en.waitsOnYours(held!, late!)))).toEqual(['1 commitment waits on your late task', '19 commitments wait on your late task', '19 commitments wait on your two late tasks']);
    expect([[1, 1], [2, 1], [19, 2], [5, 3]].map(([held, late]) => whole(ar.waitsOnYours(held!, late!)))).toEqual([
      'التزام واحد بانتظار مهمتك التي فات موعدها',
      'التزامان بانتظار مهمتك التي فات موعدها',
      '19 التزامًا بانتظار مهمتيك اللتين فات موعدهما',
      '5 التزامات بانتظار ثلاث من مهامك فات موعدها',
    ]);
  });

  it('says that their work is late where nothing is known to wait on it, and that it is done once it is', () => {
    expect([1, 3].map((n) => whole(en.pastDate(n)))).toEqual(['1 of your tasks is past its date', '3 of your tasks are past their dates']);
    expect([1, 2, 3].map((n) => whole(ar.pastDate(n)))).toEqual(['إحدى مهامك فات موعدها', 'اثنتان من مهامك فات موعدهما', '3 من مهامك فات موعدها']);
    expect([1, 2].map(en.allDone)).toEqual(['Your late task is done', 'Your two late tasks are done']);
  });

  it('says how many days are left for a piece they were asked about, or that may miss its day', () => {
    expect([8, 1, 0].map((days) => whole(en.left(days, true)))).toEqual(['8 days left for a task you are asked about', '1 day left for a task you are asked about', 'A task you are asked about is due today']);
    expect(whole(en.left(8, false))).toBe('8 days left for a task that may miss its date');
    expect([8, 2, 0].map((days) => whole(ar.left(days, true)))).toEqual(['8 أيام متبقية لمهمة بانتظار إجابتك', 'يومان متبقيان لمهمة بانتظار إجابتك', 'مهمة بانتظار إجابتك موعدها اليوم']);
  });
});

describe('their other projects', () => {
  it('are counted as a person would', () => {
    expect([1, 2, 4].map(en.others)).toEqual(['Your other project', 'Your other two projects', 'Your other four projects']);
    expect([1, 2, 4].map(ar.others).map(plain)).toEqual(['مشروعك الآخر', 'مشروعاك الآخران', 'مشاريعك الـ4 الأخرى']);
  });
});
