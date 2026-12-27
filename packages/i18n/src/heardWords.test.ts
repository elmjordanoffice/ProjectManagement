import { describe, expect, it } from 'vitest';
import { heardWords, wordRequest, wordRequestText, type Unheard } from './heardWords';

const today = '2027-03-10';
const [en, ar] = [heardWords('en', today), heardWords('ar', today)];
const bare = (words: string) => words.replace(/[\u2066-\u2069]/g, '').replaceAll('\u00a0', ' ');
const line = (over: Partial<Unheard>): Unheard => ({ kind: 'commitment', name: 'Build secure messaging', neededOn: '2027-03-21', lastWordOn: null, sentOn: null, clause: null, silenceAccepts: false, documentKind: null, sequence: null, party: null, ...over });
const qamar = { name: 'Qamar Health Cluster' };

describe('the words of Not heard yet', () => {
  it('says what kind of thing it is, and whose', () => {
    expect(en.kind(line({}))).toBe('Our own work');
    expect(bare(en.kind(line({ party: qamar })))).toBe('Their work, Qamar Health Cluster');
    expect(bare(en.kind(line({ kind: 'reply', documentKind: 'change_request', sequence: 4, party: qamar })))).toBe('Change request 4, Qamar Health Cluster');
    expect(bare(en.under(line({ kind: 'duty', clause: '5.2', party: qamar, neededOn: '2027-03-01' })))).toBe('Contract duty, clause 5.2. It was due by 1 March, and nothing says it was done.');
    expect(bare(en.under(line({ kind: 'review', party: qamar, neededOn: '2027-02-28' })))).toBe('Their review ended 28 February, with no answer recorded.');
  });

  it('says what was expected and by when, in the past only once the day has passed', () => {
    expect(bare(en.under(line({})))).toBe('Our own work. It is due 21 March, with no check-in yet.');
    expect(bare(en.under(line({ neededOn: '2027-03-08', lastWordOn: '2027-02-20' })))).toBe('Our own work. It was due 8 March, and nobody has checked in on it for a while.');
    expect(bare(en.under(line({ kind: 'review', neededOn: '2027-02-28', silenceAccepts: true, clause: '6.1' })))).toBe('Their review ended 28 February, with no answer recorded. Under clause 6.1, silence counts as accepted.');
    expect(bare(en.under(line({ kind: 'reply', neededOn: today })))).toBe('Question to the sponsor. An answer is needed by 10 March.');
    expect(bare(ar.under(line({ kind: 'dependency', neededOn: '2027-03-15' })))).toContain('15 مارس');
  });

  it('says besides the days only what they can’t: what silence means, and which day a risk has', () => {
    expect([line({}), line({ kind: 'duty', clause: '5.2' }), line({ kind: 'reply' }), line({ kind: 'dependency' }), line({ kind: 'review', clause: '6.1' })].map(en.besides)).toEqual([null, null, null, null, null]);
    expect(bare(en.besides(line({ kind: 'review', silenceAccepts: true, clause: '6.1' }))!)).toBe('Under clause 6.1, silence counts as accepted.');
    expect(bare(en.besides(line({ kind: 'risk', neededOn: '2027-03-01' }))!)).toBe('Its review was due 1 March.');
    // The day itself is said with the drawing, which a screen reader hears.
    expect(bare(en.neededOn('2027-02-28'))).toBe('Needed 28 February');
  });

  it('says how many things wait for a company’s word', () => {
    expect(en.owes(2)).toBe('2 things wait for their word.');
  });

  it('says under the days how late it is once its day is past, and before that how long there is', () => {
    const says = (w: typeof en, since: string | null, needed: string, days: number, late = 0, sent = false) => {
      const { late: by, words } = w.silence({ since, sent, needed, days, late });
      return bare([by, words].filter(Boolean).join(' · '));
    };
    expect(says(en, '2027-02-17', '2027-02-28', 21, 10)).toBe('10 days late · Last word 17 February');
    expect(says(en, '2027-02-24', '2027-03-08', 14, 2, true)).toBe('2 days late · Sent 24 February');
    expect(says(en, null, '2027-03-09', 1, 1)).toBe('1 day late · No word yet');
    expect(says(en, '2027-02-24', '2027-03-15', 14)).toBe('Last word 24 February, 14 days ago');
    expect(says(en, null, '2027-03-21', 11)).toBe('No word yet, 11 days to go');
    expect(says(en, null, today, 0)).toBe('No word yet, and it is needed today');
    expect(says(ar, '2027-02-17', '2027-02-28', 21, 10)).toBe('متأخر 10 أيام · آخر خبر في 17 فبراير');
    expect(says(ar, null, '2027-03-21', 11)).toBe('لا خبر بعد، وبقي 11 يومًا');
  });

  it('says how word came, the day where it wasn’t today, and on a line that is back what was said', () => {
    expect([bare(en.heardBy('phone', today)), bare(en.heardBy('meeting', '2027-03-08')), bare(ar.heardBy('phone', '2027-03-08'))]).toEqual(['Heard today, by phone', 'Heard 8 March, in a meeting', 'وصل الخبر في 8 مارس هاتفيًا']);
    const heard = { on: '2027-02-17', how: 'phone' as const, note: 'The draft comes next week.' };
    expect(bare(en.before({ heard, lastWordOn: '2027-02-17' })!)).toBe('By phone: “The draft comes next week.”');
    expect(bare(en.before({ heard, lastWordOn: '2027-02-20' })!)).toBe('Heard 17 February, by phone: “The draft comes next week.”');
    expect(bare(en.before({ heard: { ...heard, how: null }, lastWordOn: '2027-02-17' })!)).toBe('“The draft comes next week.”');
    expect([en.before({ heard: { ...heard, note: null }, lastWordOn: '2027-02-17' }), en.before({ heard: null, lastWordOn: null })]).toEqual([null, null]);
  });

  it('says what comes next and from whom', () => {
    expect(bare(en.from({ kind: 'dependency', party: 'Bayan Hosting' }))).toBe('Dependency, Bayan Hosting');
    expect(en.from({ kind: 'dependency', party: null })).toBe('Dependency, not tied to a company');
  });
});

describe('the message that asks another company for word', () => {
  const records = [
    { name: 'Client review of the design', on: '2027-02-28', lastWordOn: '2027-02-17' },
    { name: 'Anonymised test data', on: '2027-05-23', lastWordOn: null },
  ];

  const qpp = { project: 'Qamar patient portal', party: { name: 'Qamar Health Cluster' }, records };

  it('says which project it is about, greets, asks for the records with their days, and is signed', () => {
    const letter = wordRequest('en', qpp, 'Layla Haddad');
    expect(letter.subject).toBe('Qamar patient portal: two things we need from you');
    expect(wordRequestText(letter).split('\n')).toEqual([
      'Hello,',
      '',
      'We are still waiting for the following from your side:',
      '',
      '• Client review of the design: needed by 28 February 2027. We last heard about it on 17 February 2027.',
      '• Anonymised test data: needed by 23 May 2027',
      '',
      'Please tell us where each of them stands and when we can expect it.',
      '',
      'Thank you,',
      'Layla Haddad',
    ]);
    expect(wordRequest('en', { ...qpp, records: records.slice(0, 1) }, null)).toMatchObject({ subject: 'Qamar patient portal: one thing we need from you', after: ['Please tell us where it stands and when we can expect it.'] });
  });

  it('is written in the language of the contract', () => {
    const letter = wordRequest('ar', qpp, 'Layla Haddad');
    expect(letter.subject).toBe('أمران نحتاجهما منكم لمشروع Qamar patient portal');
    expect(bare(wordRequestText(letter))).toContain('«Client review of the design»: مطلوب بحلول 28 فبراير 2027، وآخر ما وصلنا عنه كان في 17 فبراير 2027.');
  });

  it('reads one that was kept before messages named their project as it went', () => {
    const { project: _, ...before } = qpp;
    const letter = wordRequest('en', before, 'Layla Haddad');
    expect(letter.subject).toBe('Request for word: Qamar Health Cluster');
    expect(wordRequestText(letter).split('\n')).toEqual([
      'We have not yet had word on the following, and would be grateful for an update:',
      '',
      '• Client review of the design: needed by 28 February 2027; the last we recorded was on 17 February 2027',
      '• Anonymised test data: needed by 23 May 2027',
    ]);
  });
});
