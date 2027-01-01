import { describe, expect, it } from 'vitest';
import { allDayWords } from './allDayWords';

const TODAY = '2027-03-10';
const en = allDayWords('en', TODAY);
const ar = allDayWords('ar', TODAY);
const strip = (s: string) => s.replace(/[\u2066-\u2069\u200e\u200f]/g, '').replaceAll('\u00a0', ' ');

describe('the words of Today over several projects', () => {
  it('names the day of a row: late, today for what was before it too, tomorrow, a date, or no day', () => {
    const dayOf = (say: typeof en, on: string | null) => { const day = say.day({ state: 'open', on }); return day && strip(day); };
    expect(en.day({ state: 'late', on: '2027-02-10' })).toBe('Late');
    expect(ar.day({ state: 'late', on: '2027-02-10' })).toBe('فات موعده');
    expect([TODAY, '2026-10-29', '2027-03-11', '2027-03-15', '2028-01-04', null].map((on) => dayOf(en, on))).toEqual(['Today', 'Today', 'Tomorrow', '15 March', '4 January 2028', null]);
    expect([TODAY, '2027-03-11', '2027-03-15', null].map((on) => dayOf(ar, on))).toEqual(['اليوم', 'غدًا', '15 مارس', null]);
    // Behind a project's name the date alone would leave open what happens then.
    expect([en.byDay('2027-03-15'), ar.byDay('2027-03-15'), en.byDay(TODAY)]).toEqual(['by 15\u00a0March', 'بحلول 15\u00a0مارس', 'Today']);
  });

  it('says what to do with a sprint, calls a day of this week by its name, and any other by its date', () => {
    expect([en.sprintOf('review', 4), en.sprintOf('plan', 5), en.sprintOf('close', 4)]).toEqual(['Record the review of Sprint 4', 'Plan Sprint 5', 'Close Sprint 4']);
    expect([en.ends('2027-03-11'), en.starts('2027-03-14'), en.ends(TODAY), en.ends('2027-03-05'), en.starts('2027-03-28')].map(strip)).toEqual(['Ends tomorrow', 'Starts on Sunday', 'Ends today', 'Ended on 5 March', 'Starts on 28 March']);
    expect([ar.sprintOf('review', 4), ar.ends('2027-03-11'), ar.starts('2027-03-14'), ar.ends('2027-03-05')].map(strip)).toEqual(['تسجيل مراجعة الدورة 4', 'تنتهي غدًا', 'تبدأ يوم الأحد', 'انتهت في 5 مارس']);
  });

  it('says what couldn’t be loaded in one line of English, and in Arabic under the names', () => {
    expect(en.lostOf(['Wadi Ghaim refill app']).map(strip)).toEqual(['Wadi Ghaim refill app couldn’t be loaded, so what needs you there isn’t counted.']);
    expect(ar.lostOf(['Wadi Ghaim refill app']).map(strip)).toEqual(['Wadi Ghaim refill app', 'تعذّر تحميله، وما يحتاج إليك فيه غير محسوب هنا.']);
    expect(ar.lostOf(['A', 'B'])[1]).toBe('تعذّر تحميلهما، وما يحتاج إليك فيهما غير محسوب هنا.');
    // Beside the date, where there is room for no more than which it was.
    expect([en.notLoaded(['Wadi Ghaim refill app']), ar.notLoaded(['Wadi Ghaim refill app'])].map(strip)).toEqual(['Wadi Ghaim refill app couldn’t be loaded', 'تعذّر تحميل Wadi Ghaim refill app']);
  });

  it('says how many wait and never who', () => {
    expect([1, 3].map(en.waiting)).toEqual(['1 person waits on it', '3 people wait on it']);
    expect([1, 2, 3, 11].map(ar.waiting)).toEqual(['ينتظره شخص واحد', 'ينتظره شخصان', 'ينتظره 3 أشخاص', 'ينتظره 11 شخصًا']);
  });

  it('names one thing that others wait on, and counts several', () => {
    expect([en.waitsFor('Solution design accepted', 3), en.waitsForAll(2)].map(strip)).toEqual(['Solution design accepted: 3 people wait on you', 'Others wait on you for 2 things']);
    expect([ar.waitsFor('Solution design accepted', 3), ar.waitsForAll(2), ar.waitsForAll(12)].map(strip)).toEqual(['Solution design accepted: ينتظرك 3 أشخاص', 'آخرون ينتظرون منك أمرين', 'آخرون ينتظرون منك 12 أمرًا']);
  });

  it('counts projects, tasks and lessons in words where a sentence would', () => {
    expect([1, 2, 12].map(en.projectsOf)).toEqual(['Your project', 'Your two projects', 'Your 12 projects']);
    expect([1, 2, 5].map(ar.projectsOf)).toEqual(['مشروعك', 'مشروعاك', 'مشاريعك']);
    expect([1, 3].map(en.lessonsOf)).toEqual(['A past lesson', '3 past lessons']);
    expect([1, 2, 4].map(ar.lessonsOf)).toEqual(['درس سابق', 'درسان سابقان', '4 دروس سابقة']);
  });

  it('says where moving the unfinished work puts the date the contract turns on', () => {
    expect(strip(en.movesOf({ before: '2027-09-16', after: '2027-09-26' }))).toBe('Planned go-live: 26 September');
    expect(strip(en.movesOf({ before: '2027-09-16', after: '2027-09-16' }))).toBe('Planned go-live stays 16 September');
    expect(strip(ar.movesOf({ before: '2027-09-16', after: '2027-09-26' }))).toBe('التشغيل في الخطة: 26 سبتمبر');
    expect([en.moveOf(1), en.moveOf(8), ar.moveOf(2), ar.moveOf(8)]).toEqual(['Move 1 task still planned before today', 'Move 8 tasks still planned before today', 'نقل مهمتين ما زالتا مخططتين قبل اليوم', 'نقل 8 مهام ما زالت مخططة قبل اليوم']);
  });

  it('says how soon the first question is needed, unless its day says so itself', () => {
    expect(['2027-03-15', '2027-03-12', '2027-03-11', TODAY, '2027-03-01'].map(en.firstNeeded)).toEqual(['First needed in 5 days', 'First needed in 2 days', null, null, null]);
    expect(['2027-03-15', '2027-03-12', '2027-03-21'].map(ar.firstNeeded)).toEqual(['أولها مطلوب بعد 5 أيام', 'أولها مطلوب بعد يومين', 'أولها مطلوب بعد 11 يومًا']);
  });

  it('says on how many projects something changed, where anything did', () => {
    expect([0, 1, 2, 12].map(en.changesOn)).toEqual(['What changed', 'Changes on one project', 'Changes on two projects', 'Changes on 12 projects']);
    expect([0, 1, 2, 3].map(ar.changesOn)).toEqual(['ما تغيّر', 'تغييرات في مشروع واحد', 'تغييرات في مشروعين', 'تغييرات في ثلاثة مشاريع']);
  });

  it('says what hasn’t been heard, and since when', () => {
    expect([en.silent('checkIn', null), en.silent('word', '2027-02-17'), en.sentOn('2027-03-02')].map(strip)).toEqual(['No check-in yet', 'Nothing since 17 February', 'Sent 2 March, no answer yet']);
    expect([ar.silent('checkIn', null), ar.silent('word', '2027-02-17')].map(strip)).toEqual(['لا تقدير بعد', 'لا خبر منذ 17 فبراير']);
  });
});
