import { describe, expect, it } from 'vitest';
import { callDayWords } from './callDayWords';

const en = callDayWords('en', '2027-03-10');
const ar = callDayWords('ar', '2027-03-10');
const bare = (s: string) => s.replace(/[\u2066-\u2069]/g, '').replaceAll('\u00a0', ' ');

describe('the words of the brief for a call', () => {
  it('says how many are still to answer, and what is written back once none is', () => {
    expect(bare(en.toAnswerOf(4))).toBe('4 to answer');
    expect(bare(en.writeBackOf(4))).toBe('The four answers and their clauses, written back.');
    expect(bare(en.writeBackOf(1))).toBe('The answer and its clauses, written back.');
    expect(bare(ar.toAnswerOf(2))).toBe('سؤالان بلا إجابة');
    expect(bare(ar.writeBackOf(4))).toBe('الإجابات الأربع وبنودها، مكتوبة إلى العميل.');
    expect(bare(ar.writeBackOf(12))).toBe('الإجابات الـ12 وبنودها، مكتوبة إلى العميل.');
  });

  it('names the other company, and on an Arabic page calls a client with a Latin name «العميل»', () => {
    expect(bare(en.weOweOf('Qamar Health Cluster'))).toBe('What we owe Qamar Health Cluster');
    expect(bare(en.theyOweOf('Qamar Health Cluster'))).toBe('What Qamar Health Cluster owes us');
    expect(bare(ar.weOweOf('Qamar Health Cluster'))).toBe('ما علينا تجاه العميل');
    expect(bare(ar.theyOweOf('Qamar Health Cluster'))).toBe('ما على العميل تجاهنا');
  });

  it('gives a day in this year without its year, and both of two', () => {
    expect(bare(en.dayOf('2027-06-15', '2027-06-22'))).toBe('15 or 22 June');
    expect(bare(en.allOf(7, '2027-09-26'))).toBe('All 7, to 26 September');
    expect(bare(ar.allOf(7, '2027-09-26'))).toBe('كلها، وعددها 7، حتى 26 سبتمبر');
  });

  it('says how near the day of a meeting is', () => {
    const on = ['2027-03-10', '2027-03-11', '2027-03-14', '2027-03-09', '2027-03-08'];
    expect(on.map((day) => bare(en.whenOf(day)))).toEqual(['Wednesday 10 March, today', 'Thursday 11 March, tomorrow', 'Sunday 14 March, in 4 days', 'Tuesday 9 March, 1 day ago', 'Monday 8 March, 2 days ago']);
    expect(on.map((day) => bare(ar.whenOf(day)))).toEqual(['الأربعاء 10 مارس، اليوم', 'الخميس 11 مارس، غدًا', 'الأحد 14 مارس، بعد 4 أيام', 'الثلاثاء 9 مارس، قبل يوم واحد', 'الاثنين 8 مارس، قبل يومين']);
  });

  it('has a line about the client’s own review that can be read out as it stands', () => {
    const review = { from: '2027-03-22', to: '2027-04-04' };
    expect(bare(en.aloudOf({ ...review, days: 10, after: 2 }))).toBe('Your 10 working days would run from 22 March to 4 April, if both finish as planned');
    expect(bare(en.aloudOf({ ...review, days: 5, after: 3 }))).toBe('Your five working days would run from 22 March to 4 April, if all three finish as planned');
    expect(bare(en.aloudOf({ from: '2027-03-22', to: '2027-03-22', days: 1, after: 0 }))).toBe('Your one working day would be 22 March');
    expect(bare(ar.aloudOf({ ...review, days: 10, after: 2 }))).toBe('مراجعتكم 10 أيام عمل، من 22 مارس إلى 4 أبريل، إذا انتهت المهمتان كما هو مخطط');
    expect(bare(ar.aloudOf({ ...review, days: 11, after: 1 }))).toBe('مراجعتكم 11 يوم عمل، من 22 مارس إلى 4 أبريل، إذا انتهى ما يسبقها كما هو مخطط');
  });

  it('says a decision is due, or that no day is set for it', () => {
    expect(bare(en.decideOf('2027-03-24'))).toBe('To decide by 24 March.');
    expect(bare(en.decideOf(null))).toBe('To decide, with no day set.');
    expect(bare(ar.decideOf('2027-03-24'))).toBe('القرار مطلوب بحلول 24 مارس.');
  });
});
