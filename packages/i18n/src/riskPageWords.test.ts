import { describe, expect, it } from 'vitest';
import { dependencyLetter, riskPageWords } from './riskPageWords';

const TODAY = '2027-03-10';
const en = riskPageWords('en', TODAY);
const ar = riskPageWords('ar', TODAY);
const bare = (text: string) => text.replace(/[\u2066-\u2069]/g, '').replaceAll('\u00a0', ' ');

describe('the words of Risks and issues', () => {
  it('count the entries and the ones that need attention', () => {
    expect([en.inHand(6, 5), en.inHand(1, 1), en.inHand(4, 0)]).toEqual(['6 entries, 5 need attention', '1 entry, 1 needs attention', '4 entries, none needs attention']);
    expect([ar.inHand(6, 5), ar.inHand(2, 1), ar.inHand(12, 0)]).toEqual(['6 بنود، منها 5 بحاجة إلى انتباه', 'بندان، واحد منها بحاجة إلى انتباه', '12 بندًا، لا شيء منها بحاجة إلى انتباه']);
  });

  it('count what the log holds, what of it is closed, and how much of it a search leaves', () => {
    expect([en.inLog(40, 0), en.inLog(13, 1), en.inLog(40, 5)]).toEqual(['40 in the log', '13 in the log, 1 of them closed', '40 in the log, 5 of them closed']);
    expect([0, 1, 2].map((n) => ar.inLog(40, n))).toEqual(['40 في السجل', '40 في السجل، واحد منها مغلق', '40 في السجل، اثنان منها مغلقان']);
    expect([0, 1, 2].map((n) => en.shownOf(n, 40))).toEqual(['0 of 40 shown', '1 of 40 shown', '2 of 40 shown']);
    expect([0, 1, 2, 3, 12].map((n) => ar.shownOf(n, 40))).toEqual(['لا يظهر أي بند من 40', 'يظهر بند واحد من 40', 'يظهر بندان من 40', 'تظهر 3 بنود من 40', 'يظهر 12 بندًا من 40']);
  });

  it('say what an entry lacks before its date, and start with a capital whichever comes first', () => {
    expect(en.entryNote({ lacks: 'owner', on: '2027-03-15', for: 'need', asks: false })).toEqual(['No owner', 'needed by 15 March']);
    expect(en.entryNote({ lacks: null, on: '2027-03-15', for: 'act', asks: false })).toEqual(['To act on by 15 March']);
    expect(en.entryNote({ lacks: null, on: null, for: 'review', asks: false })).toEqual(['No review date']);
    expect(en.entryNote({ lacks: null, on: '2027-03-01', for: 'check', asks: true })).toEqual(['The work on it is done: did it hold?']);
    expect(ar.entryNote({ lacks: 'verifier', on: '2027-01-10', for: 'check', asks: false })).toEqual(['لم يُسمَّ من يتحقق منه', 'للتحقق بحلول 10 يناير']);
  });

  it('say a stretch of days in weeks where it is whole weeks', () => {
    expect([49, 7, 14, 9, 1, 84].map((n) => bare(en.long(n)))).toEqual(['seven weeks', 'one week', 'two weeks', 'nine days', 'one day', '12 weeks']);
    expect([49, 7, 14, 9, 84].map((n) => bare(ar.long(n)))).toEqual(['سبعة أسابيع', 'أسبوعًا واحدًا', 'أسبوعين', 'تسعة أيام', '12 أسبوعًا']);
  });

  it('say what waiting as long as last time does, and what it does to go-live', () => {
    const at = { days: 49, task: 'Production environment ready', now: '2027-05-30', then: '2027-06-13' };
    expect(bare(en.again({ ...at, goLive: { from: '2027-09-26', to: '2027-09-26' } }))).toBe('If it takes seven weeks again, “Production environment ready” lands on 13 June, not 30 May. Go-live doesn’t move.');
    expect(bare(en.again({ ...at, then: '2027-05-30', goLive: null }))).toBe('If it takes seven weeks again, “Production environment ready” still lands on 30 May.');
    expect(bare(ar.again({ ...at, goLive: { from: '2027-09-26', to: '2027-10-03' } }))).toBe('وإذا استغرق ذلك سبعة أسابيع مجددًا، تكتمل «Production environment ready» في 13 يونيو بدلًا من 30 مايو. وينتقل التشغيل من 26 سبتمبر إلى 3 أكتوبر.');
  });

  it('name the columns that hold nothing in one line', () => {
    expect(en.hiddenColumns(['Cause', 'Effect'])).toBe('Nothing yet in cause and effect, so those columns aren’t shown.');
    expect(en.hiddenColumns(['Cause'])).toBe('Nothing yet in cause, so that column isn’t shown.');
    expect(ar.hiddenColumns(['السبب', 'النتيجة'])).toMatch(/، فلا يظهر عموداهما\.$/);
  });

  it('say how late an entry is and what an earlier project’s lesson cost', () => {
    expect([en.lateBy(1), en.lateBy(59), ar.lateBy(2), ar.lateBy(59)]).toEqual(['1 day late', '59 days late', 'متأخر يومين', 'متأخر 59 يومًا']);
    expect([en.lessonSaid({ kind: 'cost', sum: 'SAR 64,000' }), en.lessonSaid(null)]).toEqual(['Last time this cost SAR 64,000', 'An earlier project learned from this']);
  });
});

describe('what an entry is tied to', () => {
  it('says what the other lacks, whose it is, or how it ended', () => {
    expect([
      en.tiedAs('Dependency', { lacks: 'owner', owner: null, status: 'Open' }),
      en.tiedAs('Risk', { lacks: null, owner: 'Yousef Karim', status: 'Open' }),
      en.tiedAs('Risk', { lacks: null, owner: null, status: 'Closed' }),
    ]).toEqual(['Dependency, no owner', 'Risk, Yousef Karim', 'Risk, closed']);
  });
});

describe('the letter that asks for what a dependency waits for', () => {
  it('gives the entry’s own words, its date and the work that waits, in the contract’s language', () => {
    const about = { title: 'The client’s written approval of the hosting company.', neededBy: '2027-03-15', task: 'Production environment ready' };
    const letter = dependencyLetter('en', TODAY, 'Salma Nasser', about);
    expect(letter.subject).toBe('Needed by 15 March 2027: The client’s written approval of the hosting company');
    expect(letter.body.split('\n\n')).toEqual(['Hello Salma,', 'We need this from your side by 15 March 2027:', 'The client’s written approval of the hosting company', 'Our work on “Production environment ready” waits for it.', 'When can we expect it?', 'Thank you,']);
    expect(dependencyLetter('en', TODAY, null, { ...about, neededBy: '2027-01-25', task: null }).body).toContain('We needed this from your side by 25 January 2027, and still do:');
    expect(dependencyLetter('ar', TODAY, null, { ...about, neededBy: null }).body).toMatch(/^مرحبًا،\n\nنحتاج من جانبكم إلى ما يلي:/);
  });
});
