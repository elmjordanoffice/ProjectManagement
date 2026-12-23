import { describe, expect, it } from 'vitest';
import { ISOLATE_END, ISOLATE_START } from './format';
import { runWords } from './runWords';

const plain = (text: string) => text.replaceAll(ISOLATE_START, '').replaceAll(ISOLATE_END, '').replaceAll('\u00a0', ' ');
const en = runWords('en', '2027-03-10');
const ar = runWords('ar', '2027-03-10');

describe('what Run says', () => {
  it('counts what is late behind the late work, in words, and names it by how many there are', () => {
    expect([en.behindThem(1, 1), en.behindThem(3, 2), en.behindThem(12, 4)]).toEqual(['One more is late behind it', 'Three more are late behind them', '12 more are late behind them']);
    expect([ar.behindThem(1, 1), ar.behindThem(2, 2), ar.behindThem(3, 2), ar.behindThem(12, 3)].map(plain)).toEqual(['التزام آخر متأخر بسببه', 'التزامان آخران متأخران بسببهما', 'ثلاثة أخرى متأخرة بسببهما', '12 أخرى متأخرة بسببها']);
  });

  it('asks one person by name, both, or all of them', () => {
    expect([en.askFor(['Yousef']), en.askFor(['Yousef', 'Dana']), en.askFor(['a', 'b', 'c'])].map(plain)).toEqual(['Ask Yousef for a date', 'Ask both for a date', 'Ask all three for a date']);
    expect(plain(ar.askFor(['Yousef', 'Dana']))).toBe('طلب موعد من كليهما');
    expect(plain(ar.askedFor(['Yousef', 'Dana']))).toBe('طُلب الموعد اليوم من Yousef و Dana');
  });

  it('says the days the contract gives in a month once with their month', () => {
    expect(plain(en.daysIn([{ on: '2027-08-03', or: null }, { on: '2027-08-31', or: null }]))).toBe('3 and 31 Aug');
    expect(plain(en.daysIn([{ on: '2027-06-15', or: '2027-06-22' }]))).toBe('15 or 22 Jun');
    expect(plain(en.daysIn([{ on: '2027-01-17', or: null }]))).toBe('17 Jan');
    expect(plain(ar.daysIn([{ on: '2027-08-03', or: null }, { on: '2027-08-31', or: null }]))).toBe('3 و31 أغسطس');
    expect(plain(ar.daysIn([{ on: '2027-06-15', or: '2027-06-22' }]))).toBe('15 أو 22 يونيو');
  });

  it('tells work that waits as held up, never as work that should have started', () => {
    expect(en.startedBy({ done: 4, onTrack: 0, late: 5, risk: 0, held: 3 })).toBe('12 were planned to start by now: 4 done, 5 past their dates, 3 held up');
    expect(ar.startedBy({ done: 4, onTrack: 0, late: 5, risk: 0, held: 3 })).toBe('12 التزامًا خُطط لبدئها حتى الآن: 4 منجزة، و5 تجاوزت مواعيدها، و3 معطّلة');
    expect(en.startedBy({ done: 0, onTrack: 0, late: 0, risk: 0, held: 0 })).toBe('None was planned to start by now');
    expect(en.startedBy({ done: 28, onTrack: 0, late: 0, risk: 0, held: 0 })).toBe('28 done');
  });

  it('gives what was delivered and what is to come one mark and one line', () => {
    expect([en.openOf(12, 0), en.openOf(12, 1), en.openOf(0, 2)]).toEqual(['12 to come', '12 to come, 1 delivered, waiting to be accepted', '2 delivered, waiting to be accepted']);
    expect([ar.openOf(12, 1), ar.openOf(0, 2)]).toEqual(['12 قادمة، و1 سُلِّم وينتظر القبول', '2 سُلِّما وينتظران القبول']);
  });

  it('says whose the decisions are', () => {
    const omar = { name: 'Omar Saleh', me: false };
    expect(plain(en.decisionsOf({ lookBack: 1, open: 0, decides: true, withSponsor: 2, sponsor: omar }))).toBe('1 to look back on today, 2 with Omar');
    expect(plain(en.decisionsOf({ lookBack: 0, open: 3, decides: false, withSponsor: 2, sponsor: { ...omar, me: true } }))).toBe('3 still open, 2 for you to answer');
    expect(en.decisionsOf({ lookBack: 0, open: 0, decides: true, withSponsor: 0, sponsor: null })).toBe('None is waiting');
    expect(plain(ar.decisionsOf({ lookBack: 1, open: 0, decides: true, withSponsor: 2, sponsor: { name: null, me: false } }))).toBe('قرار واحد للمراجعة اليوم، و2 لدى الراعي');
  });

  it('says what waits on the work above, by name when it is one', () => {
    expect(plain(en.waitsOn(['Write the solution design document'], 2, 5))).toBe('7 of them wait on Write the solution design document: 2 already late, 5 still ahead.');
    expect(plain(en.waitsOn(['a', 'b'], 3, 16))).toBe('19 of them wait on the first two above: 3 already late, 16 still ahead.');
    expect(plain(en.waitsOn(['a', 'b', 'c'], 3, 0))).toBe('3 of them wait on work that is late: 3 already late.');
    expect(plain(ar.waitsOn(['a', 'b'], 3, 16))).toBe('منها 19 بانتظار الالتزامين الأولين أعلاه: 3 متأخرة، و16 لم يحن موعدها.');
  });

  it('names the first nothing was heard of, and how many more', () => {
    const qamar = { name: 'Qamar Medical Group', last: '2027-02-17' };
    expect([en.notHeard([qamar]), en.notHeard([qamar, qamar, qamar]), en.notHeard([{ name: 'Send the test data', last: null }]), en.notHeard([])].map(plain)).toEqual(['Qamar Medical Group since 17 Feb', 'Qamar Medical Group since 17 Feb, and 2 more', 'Send the test data, no word yet', 'Nothing is waiting for word']);
  });
});
