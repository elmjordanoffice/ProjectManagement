import { describe, expect, it } from 'vitest';
import { allDayWords } from './allDayWords';

const TODAY = '2027-03-10';
const en = allDayWords('en', TODAY);
const ar = allDayWords('ar', TODAY);
const strip = (s: string) => s.replace(/[\u2066-\u2069\u200e\u200f]/g, '').replaceAll('\u00a0', ' ');

describe('the words of Today over several projects', () => {
  it('names the day of a row: late, today for what was before it too, a short date, or any day', () => {
    expect(en.day({ state: 'late', on: '2027-02-10' })).toBe('Late');
    expect(ar.day({ state: 'late', on: '2027-02-10' })).toBe('فات موعده');
    expect(en.day({ state: 'open', on: TODAY })).toBe('Today');
    expect(en.day({ state: 'open', on: '2026-10-29' })).toBe('Today');
    expect(en.day({ state: 'open', on: '2027-03-15' })).toBe('By 15 Mar');
    expect(en.day({ state: 'open', on: '2028-01-04' })).toBe('By 4 Jan 2028');
    expect(ar.day({ state: 'open', on: '2027-03-15' })).toBe('بحلول 15 مارس');
    expect(en.day({ state: 'open', on: null })).toBe('Any day');
    // Behind a project's name the date alone would leave open what happens then.
    expect([en.byDay('2027-03-15'), ar.byDay('2027-03-15'), en.byDay(TODAY)]).toEqual(['by 15\u00a0March', 'بحلول 15\u00a0مارس', 'Today']);
  });

  it('calls a day of this week by its name, and any other by its date', () => {
    expect([en.ends(4, '2027-03-11'), en.starts(5, '2027-03-14'), en.ends(4, TODAY), en.ends(4, '2027-03-05'), en.starts(6, '2027-03-28')].map(strip)).toEqual([
      'Sprint 4 ends tomorrow',
      'Sprint 5 starts on Sunday',
      'Sprint 4 ends today',
      'Sprint 4 ended on 5 March',
      'Sprint 6 starts on 28 March',
    ]);
    expect([ar.ends(4, '2027-03-11'), ar.starts(5, '2027-03-14'), ar.ends(4, '2027-03-05')].map(strip)).toEqual(['تنتهي الدورة 4 غدًا', 'تبدأ الدورة 5 يوم الأحد', 'انتهت الدورة 4 في 5 مارس']);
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

  it('counts projects, tasks and lessons in words where a sentence would', () => {
    expect([1, 2, 12].map(en.projectsOf)).toEqual(['Your project', 'Your two projects', 'Your 12 projects']);
    expect([1, 2, 5].map(ar.projectsOf)).toEqual(['مشروعك', 'مشروعاك', 'مشاريعك']);
    expect([1, 2].map(en.moreLessons)).toEqual(['One more', 'Two more']);
    expect([1, 2, 4].map(ar.moreLessons)).toEqual(['درس آخر', 'درسان آخران', '4 دروس أخرى']);
  });

  it('says where moving the unfinished work puts the date the contract turns on', () => {
    expect(strip(en.movesOf({ before: '2027-09-16', after: '2027-09-26' }))).toBe('Moving them puts go-live on 26 September');
    expect(strip(en.movesOf({ before: '2027-09-16', after: '2027-09-16' }))).toBe('Moving them leaves go-live on 16 September');
    expect(strip(ar.movesOf({ before: '2027-09-16', after: '2027-09-26' }))).toBe('نقلها يجعل موعد التشغيل في 26 سبتمبر');
  });

  it('says what hasn’t been heard, and since when', () => {
    expect([en.silent('checkIn', null), en.silent('word', '2027-02-17'), en.sentOn('2027-03-02')].map(strip)).toEqual(['No check-in yet', 'Nothing since 17 February', 'Sent 2 March, no answer yet']);
    expect([ar.silent('checkIn', null), ar.silent('word', '2027-02-17')].map(strip)).toEqual(['لا تقدير بعد', 'لا خبر منذ 17 فبراير']);
  });
});
