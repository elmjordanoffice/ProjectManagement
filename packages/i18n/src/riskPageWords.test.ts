import { describe, expect, it } from 'vitest';
import { dependencyLetter, riskPageWords } from './riskPageWords';
import { slipText } from './slipWords';

const TODAY = '2027-03-10';
const en = riskPageWords('en', TODAY);
const ar = riskPageWords('ar', TODAY);
const bare = (text: string) => text.replace(/[\u2066-\u2069]/g, '').replaceAll('\u00a0', ' ');

describe('the words of Risks', () => {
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

  it('say when a tied task is due: the contract’s own day where that is a day off, and both while it gives two', () => {
    const [due, off] = ['2027-05-13', { on: '2027-05-15', by: '2027-05-13', holiday: false }];
    expect(bare(en.taskDue({ due, off }, null)!)).toBe('Due 15 May (a Saturday, so by 13 May)');
    expect(bare(ar.taskDue({ due, off }, null)!)).toBe('الموعد 15 مايو (يوم السبت، أي بحلول 13 مايو)');
    expect(bare(en.taskDue({ due }, null)!)).toBe('Due 13 May');
    expect(bare(en.taskDue({ due: '2027-06-15', off }, '2027-06-22')!)).toBe('Due 15 or 22 June, not settled');
    expect(en.taskDue({ due: null }, null)).toBeNull();
  });

  it('say what an entry lacks before its date, and start with a capital whichever comes first', () => {
    const note = (w: typeof en, of: Partial<Parameters<typeof en.entryNote>[0]>) => w.entryNote({ lacks: null, on: null, for: 'check', past: 0, asks: false, ...of });
    expect(note(en, { lacks: 'owner', on: '2027-03-15', for: 'need' }).map(slipText)).toEqual(['Needed by 15 March', 'No owner']);
    expect(note(en, { on: '2027-03-15', for: 'act' }).map(slipText)).toEqual(['To act on by 15 March']);
    expect(note(en, { for: 'review' }).map(slipText)).toEqual(['No review date']);
    expect(note(en, { on: '2027-03-01', past: 9, asks: true }).map(slipText)).toEqual(['The work on it is done']);
    // How long ago it was to be done stands out, and agrees in Arabic with what is late.
    expect(note(en, { on: '2027-03-01', past: 9 })).toEqual([[{ words: 'To check by 1 March, ' }, { words: '9 days late', strong: true, late: true }]]);
    expect(note(ar, { lacks: 'verifier', on: '2027-01-10', past: 59 }).map(slipText)).toEqual(['للتحقق بحلول 10 يناير، متأخر 59 يومًا', 'لم يُسمَّ من يتحقق منه']);
    expect(note(ar, { on: '2027-01-25', for: 'need', past: 44 }).map(slipText)).toEqual(['مطلوبة بحلول 25 يناير، متأخرة 44 يومًا']);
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
    expect([en.pastBy('check', 1), en.pastBy('need', 59), ar.pastBy('check', 2), ar.pastBy('check', 59), ar.pastBy('review', 2)]).toEqual(['1 day late', '59 days late', 'متأخر يومين', 'متأخر 59 يومًا', 'متأخرة يومين']);
    expect([en.lessonSaid({ kind: 'cost', sum: 'SAR 64,000' }), en.lessonSaid(null)]).toEqual(['Last time this cost SAR 64,000', 'An earlier project learned from this']);
  });
});

describe('a kind of which there is nothing', () => {
  it('is said by its own name, and of an archived project as what was recorded', () => {
    expect([en.noneIn('all', false), en.noneIn('issues', false), en.noneIn('issue', false), en.noneIn('assumption', false)]).toEqual(['No entry yet.', 'No issue yet.', 'No issue yet.', 'No assumption yet.']);
    expect([en.noneIn('all', true), en.noneIn('risks', true), en.noneIn('issue', true), en.noneIn('dependency', true), en.noneIn('relied', true)]).toEqual([
      'No entries were recorded.',
      'No risks were recorded.',
      'No issues were recorded.',
      'No dependencies were recorded.',
      'Nothing that we rely on was recorded.',
    ]);
    expect([ar.noneIn('risks', true), ar.noneIn('issue', true)]).toEqual(['لم يُسجَّل أي خطر.', 'لم تُسجَّل أي مشكلة.']);
  });

  it('promises nothing more to an archived project, whichever kind it is', () => {
    const kinds = ['all', 'risks', 'issues', 'relied', 'risk', 'issue', 'assumption', 'dependency', 'confirm'] as const;
    for (const kind of kinds) expect([en.noneIn(kind, true), ar.noneIn(kind, true)].join(' ')).not.toMatch(/yet|بعد/);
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
