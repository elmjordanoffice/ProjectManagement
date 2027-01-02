import { describe, expect, it } from 'vitest';
import { chainWords } from './chainWords';

const en = chainWords('en', '2027-03-10');
const ar = chainWords('ar', '2027-03-10');
/** Without the marks that hold a figure and its sign together. */
const plain = (text: string) => text.replace(/[\u200E\u2066-\u2069]/g, '');

// docs/ui/house-style.md section 14, its table of counts at one, two, three and eleven.
describe('counts of days', () => {
  it('says how late a task is, in the feminine', () => {
    expect([1, 2, 3, 11, 24].map(ar.workLate)).toEqual(['متأخرة يومًا واحدًا', 'متأخرة يومين', 'متأخرة 3 أيام', 'متأخرة 11 يومًا', 'متأخرة 24 يومًا']);
    expect([1, 2, 24].map(en.workLate)).toEqual(['1 day late', '2 days late', '24 days late']);
  });

  it('says how a date of the contract stands, in the masculine', () => {
    expect([1, 2, 3, 11, 0, -1, -2, -7].map((n) => ar.stands(n).words)).toEqual([
      'متأخر يومًا واحدًا',
      'متأخر يومين',
      'متأخر 3 أيام',
      'متأخر 11 يومًا',
      'في موعده',
      'قبل موعده بيوم واحد',
      'قبل موعده بيومين',
      'قبل موعده بـ7 أيام',
    ]);
    expect([28, 0, -7].map((n) => en.stands(n))).toEqual([
      { words: '28 days late', late: true },
      { words: 'on its date', late: false },
      { words: '7 days early', late: false },
    ]);
  });

  it('gives both counts while the contract holds two dates, the smaller first', () => {
    expect(en.stands(26, 19)).toEqual({ words: '19 or 26 days late', late: true });
    expect(en.stands(0, -7)).toEqual({ words: 'meets both dates', late: false });
    expect(en.stands(5, -2)).toEqual({ words: 'up to 5 days late', late: true });
    expect([ar.stands(8, 1).words, ar.stands(9, 2).words, ar.stands(10, 3).words]).toEqual(['متأخر يومًا واحدًا أو 8 أيام', 'متأخر يومين أو 9 أيام', 'متأخر 3 أو 10 أيام']);
    expect(ar.stands(-3, -10).words).toBe('ضمن الموعدين كليهما');
    expect([1, 2, 3, 11, 100].map((n) => ar.stands(n, -3).words)).toEqual(['متأخر حتى يوم واحد', 'متأخر حتى يومين', 'متأخر حتى 3 أيام', 'متأخر حتى 11 يومًا', 'متأخر حتى 100 يوم']);
  });

  it('says what moves as later or sooner', () => {
    expect([35, 1, -26, 0].map(en.moved)).toEqual(['35 days later', '1 day later', '26 days sooner', 'not moved']);
    expect([1, 2, 3, 11, -26].map(ar.moved)).toEqual(['أبعد بيوم واحد', 'أبعد بيومين', 'أبعد بـ3 أيام', 'أبعد بـ11 يومًا', 'أبكر بـ26 يومًا']);
    expect(ar.was('2027-05-16')).toBe('بدلًا من 16 مايو');
  });

  it('says the length of work', () => {
    expect([1, 2, 3, 11, 30].map((n) => ar.workingDays(n))).toEqual(['يوم عمل واحد', 'يوما عمل', '3 أيام عمل', '11 يوم عمل', '30 يوم عمل']);
    expect([1, 2, 12].map((late) => en.workingDays(10, late))).toEqual(['10 working days, once it is in', '10 working days, once both are in', '10 working days, once all are in']);
    expect(ar.workingDays(10, 2)).toBe('10 أيام عمل بعد وصولهما');
  });
});

describe('dates', () => {
  it('writes the year only where it is another one', () => {
    expect(en.date('2027-02-14')).toBe('14 February');
    expect(en.date('2028-02-14')).toBe('14 February 2028');
    expect(en.date('2026-12-01', true)).toBe('1 Dec 2026');
  });

  it('says both of two dates nobody has settled', () => {
    expect(en.due('2027-06-15', '2027-06-22')).toBe('15 or 22 June');
    expect(ar.due('2027-06-15', '2027-06-22')).toBe('15 أو 22 يونيو');
    expect(en.due('2027-05-31', '2027-06-07', true)).toBe('31 May or 7 Jun');
    expect(en.due('2027-06-15')).toBe('15 June');
  });
});

describe('the chain', () => {
  it('counts what waits, and what no longer waits', () => {
    expect([1, 15].map((n) => en.waiting(n, false))).toEqual([
      { count: '1 more', rest: 'starts after it' },
      { count: '15 more', rest: 'start after it' },
    ]);
    expect(en.waiting(15, true)).toEqual({ count: '15 others', rest: 'no longer wait' });
    expect([1, 2, 4, 15].map((n) => ar.waiting(n, false).count)).toEqual(['التزام واحد', 'التزامان', '4 التزامات', '15 التزامًا']);
  });

  it('says which late task the others wait on alone', () => {
    expect(en.alone(2, 0, 2)).toEqual({ count: '2 more', rest: 'wait on the first task alone' });
    expect(en.andAlone(1, 1, 2)).toBe(', and 1 waits on the second task alone');
    expect(en.alone(3, 0, 1).rest).toBe('wait on the late task alone');
    expect(ar.andAlone(2, 0, 2)).toBe('، والتزامان ينتظران المهمة الأولى وحدها');
  });

  it('counts the late tasks it doesn’t name', () => {
    expect([en.moreLate(10), en.moreLate(1), en.moreLate(10, true)]).toEqual(['10 more late tasks', '1 more late task', 'and 10 more late tasks']);
    expect([1, 2, 3, 11].map((n) => ar.moreLate(n))).toEqual(['مهمة متأخرة أخرى', 'مهمتان متأخرتان أخريان', '3 مهام متأخرة أخرى', '11 مهمة متأخرة أخرى']);
  });

  it('keeps a percent sign with its figure, and how much is done on one line', () => {
    expect(en.done(0.6)).toBe('\u206860%\u2069\u00A0done');
    expect(plain(ar.done(0.6))).toBe('اكتمل\u00A060%');
    expect(ar.releases(0.2)).toMatch(/\u2068[^\u2069]*20[^\u2069]*%[^\u2069]*\u2069/);
  });

  it('is one sentence for a screen reader', () => {
    expect(en.chainSaid({ late: 2, behind: 19, last: null, freed: 0 })).toBe('19 commitments wait on two late tasks');
    expect(en.chainSaid({ late: 12, behind: 19, last: null, freed: 0 })).toBe('19 commitments wait on 12 late tasks');
    expect(ar.chainSaid({ late: 3, behind: 19, last: null, freed: 0 })).toBe('19 التزامًا تنتظر ثلاث مهام متأخرة');
    expect(ar.chainSaid({ late: 2, behind: 19, last: null, freed: 0 })).toBe('19 التزامًا تنتظر مهمتين متأخرتين');
    expect(en.chainSaid({ late: 0, behind: 17, last: { name: 'Solution design accepted', on: '2027-02-28', days: -7 }, freed: 15 })).toBe('Solution design accepted was done on 28 February, 7 days early. 15 others no longer wait');
  });
});

describe('the other drawings', () => {
  it('says the cascade’s last date, before a change and with it', () => {
    expect(en.cascadeSaid({ name: 'Go-live', on: '2027-09-26', stands: '26 days late', was: null })).toBe('Go-live lands on 26 September, 26 days late, if the rest goes to plan');
    expect(en.cascadeSaid({ name: 'Go-live', on: '2027-08-31', stands: 'on its date', was: '2027-09-26' })).toBe('With this change Go-live lands on 31 August, on its date. It was 26 September');
  });

  it('says a wait and both its landings', () => {
    expect(en.waitSaid('Production environment ready', '2027-05-13', [{ words: 'Approved by 15 March', on: '2027-05-30', stands: '17 days late' }])).toBe('Production environment ready, due 13 May. Approved by 15 March: 30 May, 17 days late');
  });

  it('says what a move does to go-live, against the contract', () => {
    expect(en.movesGoLive(16)).toBe('With the 16 that follow them, go-live in the Schedule moves');
    expect([en.movesGoLive(16, true), en.movesGoLive(0, true), ar.movesGoLive(16, true)]).toEqual(['With the 16 that follow, go-live moves', 'Go-live moves', 'مع 16 مهمة تليها، ينتقل موعد التشغيل']);
    expect(en.afterContract(26, undefined, true)).toEqual({ words: '26 days late', late: true });
    expect(en.afterContract(26)).toEqual({ words: '26 days after the contract', late: true });
    expect(ar.afterContract(26).words).toBe('بعد موعد العقد بـ26 يومًا');
    expect(en.afterContract(-9)).toEqual({ words: '9 days early', late: false });
    expect(ar.movesGoLive(2)).toBe('مع مهمتين تليانها، ينتقل موعد التشغيل في الجدول الزمني');
  });

  it('says a date on the ruler in words', () => {
    expect(en.ruler.value('2027-04-13', 34)).toBe('13 April, in 34 days');
    expect([en.ruler.off, ar.ruler.off]).toEqual(['a day off', 'يوم عطلة']);
    expect([1, 2, 3, 11, 100].map(ar.ruler.from)).toEqual(['بعد يوم واحد', 'بعد يومين', 'بعد 3 أيام', 'بعد 11 يومًا', 'بعد 100 يوم']);
    expect([ar.ruler.value('2027-03-11', 1), ar.ruler.value('2027-03-12', 2)]).toEqual(['11 مارس، بعد يوم واحد', '12 مارس، بعد يومين']);
    expect(en.ruler.outside('2027-03-11', '2028-03-10')).toBe('Give a day from 11 March to 10 March 2028.');
  });

  it('says a rating in one sentence, with whether it needs attention', () => {
    expect(en.rating.said('Possible', 'Major', true)).toBe('Likelihood possible, impact major, needs attention');
    expect(ar.rating.said('ممكن', 'كبير', false)).toBe('الاحتمال ممكن، والأثر كبير');
  });

  it('names a list’s groups by their number', () => {
    expect([en.lists.late(2), en.lists.both(2), en.lists.chain(2), en.lists.chain(12)]).toEqual(['The two late tasks', 'Wait on both', 'What waits on two late tasks', 'What waits on 12 late tasks']);
    expect(en.lists.alone(2, 'Write the solution design document')).toBe('Wait on “Write the solution design document” alone');
    expect(plain(ar.lists.alone(2, 'Write the solution design document'))).toBe('ينتظران «Write the solution design document» وحدها');
    expect(ar.lists.chain(2)).toBe('ما ينتظر المهمتين المتأخرتين');
  });
});

describe('the date that a wait moves work to', () => {
  const off = { on: '2027-05-15', by: '2027-05-13', holiday: false };
  const rows = [{ words: 'On time, 15 March', on: '2027-05-11', stands: '2 days early' }];

  it('is the contract’s own day where that is a day off, and is heard with the working day before it', () => {
    expect(plain(en.waitDue('Production environment ready', off.by, off))).toBe('Production environment ready, due 15 May');
    expect(plain(en.waitSaid('Production environment ready', off.by, rows, off))).toBe(
      'Production environment ready, due 15 May (a Saturday, so by 13 May). On time, 15 March: 11 May, 2 days early',
    );
    expect(plain(ar.waitSaid('Production environment ready', off.by, [], off))).toBe('Production environment ready، الموعد 15 مايو (يوم السبت، أي بحلول 13 مايو)');
  });

  it('is the day the Schedule holds everywhere else', () => {
    expect(plain(en.waitDue('Solution design accepted', '2027-03-08'))).toBe('Solution design accepted, due 8 March');
    expect(plain(en.waitSaid('Solution design accepted', '2027-03-08', []))).toBe('Solution design accepted, due 8 March');
  });
});
