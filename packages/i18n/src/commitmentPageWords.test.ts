import { describe, expect, it } from 'vitest';
import { commitmentPageWords } from './commitmentPageWords';

const TODAY = '2027-03-10';
const en = commitmentPageWords('en', TODAY);
const ar = commitmentPageWords('ar', TODAY);

describe('the words of the Commitments page', () => {
  it('counts what is open, late and at risk, and never says a nought beside a count', () => {
    expect(en.counted({ open: 24, late: 5, risk: 3 })).toBe('24 open: 5 late, 3 at risk');
    expect(en.counted({ open: 24, late: 5, risk: 0 })).toBe('24 open: 5 late');
    expect(en.counted({ open: 18, late: 0, risk: 0 })).toBe('18 open, none late');
    expect(en.counted({ open: 0, late: 0, risk: 0 })).toBe('Nothing open');
    expect([en.left(8, 24, ['late or at risk', 'this week']), en.left(3, 24, [])]).toEqual(['8 of 24: late or at risk, this week', '3 of 24']);
    expect(ar.left(8, 24, ['فات موعدها'])).toBe('8 من 24: فات موعدها');
    expect(ar.counted({ open: 24, late: 5, risk: 3 })).toBe('24 التزامًا مفتوحًا: 5 متأخرة، و3 معرّضة للخطر');
    expect(ar.counted({ open: 2, late: 0, risk: 0 })).toBe('التزامان مفتوحان، غير متأخرين');
  });

  it('says a commitment is late in the masculine, with one and two as words', () => {
    expect([1, 2, 3, 11, 100].map(ar.lateBy)).toEqual(['متأخر يومًا واحدًا', 'متأخر يومين', 'متأخر 3 أيام', 'متأخر 11 يومًا', 'متأخر 100 يوم']);
    expect(en.lateBy(1)).toBe('1 day late');
  });

  it('gives both days while the contract gives two', () => {
    expect(en.due('2027-06-15', '2027-06-22')).toBe('15 or 22 Jun');
    expect(ar.due('2027-06-15', '2027-06-22')).toBe('15 أو 22 يونيو');
    expect(en.due('2027-05-30', '2027-06-02')).toBe('30 May or 2 Jun');
    expect(en.due('2027-06-15', null)).toBe('15 Jun');
  });

  it('waits for the answer to what was delivered, never for its owner', () => {
    const plain = (text: string) => text.replace(/[\u2068\u2069]/g, '').replace(/\u00a0/g, ' ');
    const m2 = (to?: 'client' | 'party' | null, party: string | null = null) => ({ name: 'Solution design accepted', delivered: { on: '2027-03-10', daysAfter: 3, ...(to === undefined ? {} : { to }), party } });
    const test = { name: 'Write the tests', delivered: null };
    expect(plain(en.awaited([m2('client'), test]))).toBe('the client’s answer on Solution design accepted and Write the tests');
    expect([en.awaited([m2('party', 'Bayan Hosting')]), en.awaited([m2()]), en.awaited([m2(null)])].map(plain)).toEqual(['Bayan Hosting’s answer on Solution design accepted', 'an answer on Solution design accepted', 'Solution design accepted']);
    expect([ar.awaited([m2('client')]), ar.awaited([m2('party', 'Bayan Hosting')])].map(plain)).toEqual(['رد العميل على Solution design accepted', 'رد Bayan Hosting على Solution design accepted']);
    expect(plain(en.delivered(m2('client').delivered))).toBe('Delivered on 10 Mar, 3 days after its date, waiting for the client');
    expect(plain(ar.delivered(m2('client').delivered))).toBe('سُلِّم في 10 مارس، بعد موعده بـ3 أيام، وهو بانتظار العميل');
  });

  it('says a year only when it isn’t this one', () => {
    expect(en.day('2028-02-01')).toContain('2028');
    expect(en.day('2027-02-01')).toBe('1 Feb');
  });

  it('says how old the owner’s word is', () => {
    expect(en.word('at_risk', '2027-03-04')).toBe('At risk, 6 days ago');
    expect(en.word('sure', TODAY)).toBe('Sure of its date, today');
    expect(ar.word('likely', '2027-03-08')).toBe('في موعده على الأرجح، قبل يومين');
  });

  it('says what waits on one late piece, on two and on more, and how many others are late', () => {
    expect([1, 2, 3].map(en.behindThem)).toEqual(['What waits on it', 'What waits on them', 'What waits on them']);
    expect([1, 2, 3].map(ar.behindThem)).toEqual(['التزامات بانتظاره', 'التزامات بانتظارهما', 'التزامات بانتظارها']);
    expect([1, 2].map(en.alsoLate)).toEqual(['1 more is late, and nothing waits on it', '2 more are late, and nothing waits on them']);
    expect([1, 2, 3, 11, 100].map(ar.alsoLate)).toEqual([
      'التزام آخر متأخر، ولا شيء بانتظاره',
      'التزامان آخران متأخران، ولا شيء بانتظارهما',
      '3 التزامات أخرى متأخرة، ولا شيء بانتظارها',
      '11 التزامًا آخر متأخرًا، ولا شيء بانتظارها',
      '100 التزام آخر متأخر، ولا شيء بانتظارها',
    ]);
  });

  it('says how many land after their dates, all of them or some', () => {
    expect(en.landAfter(24, 24)).toBe('All 24 land after their dates if the rest goes to plan');
    expect(en.landAfter(3, 24)).toBe('3 of 24 land after their dates if the rest goes to plan');
    expect(en.landAfter(0, 24)).toBeNull();
  });

  it('calls a person by their first name', () => {
    expect(en.first('Yousef Karim')).toBe('Yousef');
  });

  it('keeps a long name in a sentence short, cut where a word ends', () => {
    const long = 'Write the solution design document with the interface specification of the national exchange';
    expect(en.works([long])).toBe('Write the solution design document with the interface…');
    expect(en.works(['Go-live', 'Hypercare support'])).toBe('Go-live and Hypercare support');
  });
});
