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

  it('counts what waits on the late ones, and tells some of them from all of them', () => {
    const say = (w: typeof en, held: number, late: number, roots: number) => {
      const { figure, words } = w.waitOn(held, late, roots);
      return figure ? `${figure} | ${words}` : words;
    };
    expect([say(en, 19, 5, 2), say(en, 1, 1, 1), say(en, 4, 2, 2), say(en, 7, 3, 1)]).toEqual(['19 | commitments wait on two of them', '1 | commitment waits on it', '4 | commitments wait on them', '7 | commitments wait on one of them']);
    // One and two are words in Arabic, so they have no figure.
    expect([say(ar, 19, 5, 2), say(ar, 1, 1, 1), say(ar, 2, 2, 2), say(ar, 3, 2, 1), say(ar, 12, 4, 1), say(ar, 5, 7, 3)]).toEqual([
      '19 | التزامًا بانتظار اثنين منها',
      'التزام واحد بانتظاره',
      'التزامان بانتظارهما',
      '3 | التزامات بانتظار أحدهما',
      '12 | التزامًا بانتظار أحدها',
      '5 | التزامات بانتظار ثلاثة منها',
    ]);
    expect([en.alone(1), en.alone(3), ar.alone(1), ar.alone(2), ar.alone(3)]).toEqual(['Nothing else waits on it', 'Nothing else waits on them', 'لا شيء آخر بانتظاره', 'لا شيء آخر بانتظارهما', 'لا شيء آخر بانتظارها']);
    expect([en.stillAhead(1, true), en.stillAhead(16, true), en.stillAhead(4, false), ar.stillAhead(16, true), ar.stillAhead(1, false)]).toEqual(['1 other still has time', '16 others still have time', 'They still have time', '16 أخرى لم يحن موعدها بعد', 'لم يحن موعده بعد']);
  });

  it('says of the work planned to have started how many there are and how each part stands', () => {
    const part = (w: typeof en) => w.startedParts({ done: 5, onTrack: 0, late: 5, risk: 4, held: 6 });
    expect(part(en)).toEqual({
      count: 20,
      words: 'were planned to start by now',
      parts: [
        { id: 'done', is: 'done', name: 'Done', amount: '5', share: 0.25 },
        { id: 'late', is: 'late', name: 'Past their dates', amount: '5', share: 0.25 },
        { id: 'held', is: 'risk', name: 'Held up', amount: '6', share: 0.3 },
        { id: 'risk', is: 'risk', name: 'At risk', amount: '4', share: 0.2 },
      ],
    });
    expect(part(ar)).toMatchObject({ count: 20, words: 'التزامًا خُطط لبدئها حتى الآن', parts: [{ name: 'المنجزة' }, { name: 'تجاوزت مواعيدها' }, { name: 'المعطّلة' }, { name: 'المعرّضة للخطر' }] });
    expect(en.startedParts({ done: 0, onTrack: 2, late: 0, risk: 0, held: 0 }).parts).toEqual([{ id: 'onTrack', name: 'On track', amount: '2', share: 1 }]);
  });

  it('says on a decision’s day whose it is', () => {
    const omar = { name: 'Omar Saleh', me: false };
    expect([en.decisionNote('lookBack', null), en.decisionNote('make', null), en.decisionNote('open', null), en.decisionNote('asked', omar), en.decisionNote('asked', { ...omar, me: true }), en.decisionNote('asked', null)].map(plain)).toEqual(['How did it turn out?', 'Yours to decide', 'Still open', 'Omar decides', 'Yours to answer', 'The sponsor decides']);
    expect(plain(ar.decisionNote('asked', omar))).toBe('القرار لدى Omar');
  });

  it('names the first nothing was heard of, and how many more', () => {
    const qamar = { name: 'Qamar Medical Group', last: '2027-02-17' };
    expect([en.notHeard([qamar]), en.notHeard([qamar, qamar, qamar]), en.notHeard([{ name: 'Send the test data', last: null }]), en.notHeard([])].map(plain)).toEqual(['Qamar Medical Group since 17 Feb', 'Qamar Medical Group since 17 Feb, and 2 more', 'Send the test data, no word yet', 'Nothing is waiting for word']);
  });
});
