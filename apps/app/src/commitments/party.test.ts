import { describe, expect, it } from 'vitest';
import { en, ar } from '@almodeer/i18n';
import { daysBetween, heldUp, linkItem, linksBetween, mostUrgent, ownAtRisk, partyDate, urgentSentence, waitingSentence, waitsOnBesides, type PartyRow } from './party';

const ME = 'salma';
const TODAY = '2027-03-10';
const row = (over: Partial<PartyRow> & Pick<PartyRow, 'taskId' | 'name'>): PartyRow => ({
  due: null,
  agreed: false,
  otherDue: null,
  kept: false,
  doneOn: null,
  overdue: false,
  waitsToStart: false,
  heldUpBy: [],
  forProjectTeam: false,
  waiting: [],
  teamWaits: false,
  relation: 'owes',
  owners: [{ personId: ME, name: 'Salma Rahman', confidence: null }],
  ...over,
});

const review = row({ taskId: 'review', name: 'Client review of the design', due: '2027-02-28', overdue: true, owners: [{ personId: ME, name: 'Salma Rahman', confidence: 'sure' }] });
const data = row({ taskId: 'data', name: 'Anonymised test data from the client', due: '2027-06-01' });
const colleague = row({ taskId: 'sign', name: 'Sign the change request', due: '2027-02-20', overdue: true, owners: [{ personId: 'khalid', name: 'Khalid Mansour', confidence: null }] });
const m2 = row({ taskId: 'm2', name: 'Solution design accepted', due: '2027-03-07', overdue: true, relation: 'owed', owners: [{ personId: 'layla', name: 'Layla Haddad', confidence: null }] });
const sdd = row({ taskId: 'sdd', name: 'Write the solution design document', due: '2027-02-21', overdue: true, relation: 'waits_on', owners: [{ personId: 'yousef', name: 'Yousef Karim', confidence: null }] });
const ux = row({ taskId: 'ux', name: 'UX design and clickable prototype', due: '2027-02-21', overdue: true, relation: 'waits_on', owners: [{ personId: 'dana', name: 'Dana Yassin', confidence: null }] });

describe('a guest’s own commitments at risk', () => {
  it('counts what they owe that is past its date or that they said is at risk, and nothing else', () => {
    expect(ownAtRisk(review, ME, TODAY)).toBe(true);
    expect(ownAtRisk(row({ taskId: 'a', name: 'A', owners: [{ personId: ME, name: 'Salma Rahman', confidence: 'will_miss' }] }), ME, TODAY)).toBe(true);
    expect(ownAtRisk(data, ME, TODAY)).toBe(false);
    // A colleague's late item, something owed to them, and anything already done are not theirs to act on.
    expect(ownAtRisk(colleague, ME, TODAY)).toBe(false);
    expect(ownAtRisk(m2, ME, TODAY)).toBe(false);
    expect(ownAtRisk({ ...review, kept: true }, ME, TODAY)).toBe(false);
    expect(ownAtRisk(review, null, TODAY)).toBe(false);
  });
});

/** The demo's review: due 28 February, and the two design pieces before it are late and unfinished. */
const waitingReview = row({
  ...review,
  overdue: false,
  waitsToStart: true,
  heldUpBy: [
    { taskId: 'ux', name: 'UX design and clickable prototype', daysLate: 28 },
    { taskId: 'sdd', name: 'Write the solution design document', daysLate: 24 },
  ],
});

describe('a guest’s work that waits for ours', () => {
  const page = [waitingReview, m2, sdd, ux, data];

  it('says what it waits for by name and that nothing is asked, and never that it is late', () => {
    const say = (c: PartyRow) => [waitingSentence(en, 'en', c, page), waitingSentence(ar, 'ar', c, page).replace(/[\u2068\u2069]/g, '')];
    expect(say(waitingReview)).toEqual([
      'Client review of the design waits for two pieces from the project team: UX design and clickable prototype and Write the solution design document. Nothing is needed from you yet.',
      '«Client review of the design» ينتظر عملين من فريق المشروع: «UX design and clickable prototype» و«Write the solution design document». لا شيء مطلوب منكم بعد.',
    ]);
    expect(say({ ...waitingReview, heldUpBy: waitingReview.heldUpBy.slice(1) })[0]).toBe(
      'Client review of the design waits for one piece from the project team: Write the solution design document. Nothing is needed from you yet.',
    );
    // What is not on their page is the project team, neither named nor counted.
    expect(say({ ...waitingReview, heldUpBy: [], forProjectTeam: true })[0]).toBe('Client review of the design waits for the project team. Nothing is needed from you yet.');
    expect(say({ ...waitingReview, forProjectTeam: true })[0]).toBe(
      'Client review of the design waits for UX design and clickable prototype, Write the solution design document and the project team. Nothing is needed from you yet.',
    );
    // With a piece of their own side before it, something may well be needed of them.
    expect(say({ ...waitingReview, heldUpBy: [{ taskId: 'data', name: data.name, daysLate: 2 }] })[0]).toBe('Client review of the design waits for Anonymised test data from the client.');
  });

  it('is the Next step only when nothing of theirs can start, and then asks for nothing', () => {
    expect(mostUrgent(page, ME)?.taskId).toBe('data');
    expect(mostUrgent([waitingReview, m2], ME)?.taskId).toBe('review');
    expect(urgentSentence(en, 'en', { ...waitingReview, teamWaits: true }, TODAY, page)).toBe(waitingSentence(en, 'en', waitingReview, page));
  });

  it('puts no mark on their page, whatever they last said', () => {
    expect(ownAtRisk({ ...waitingReview, owners: [{ personId: ME, name: 'Salma Rahman', confidence: 'at_risk' }] }, ME, TODAY)).toBe(false);
  });

  it('is asked for again, with its date, once the pieces before it are done', () => {
    const free = { ...review, teamWaits: true };
    expect(mostUrgent([free, data], ME)?.taskId).toBe('review');
    expect(urgentSentence(en, 'en', free, TODAY)).toBe('Client review of the design is 10 days past its date. The project team waits on it.');
  });

  it('is not held up while it only waits for its turn', () => {
    expect(heldUp({ ...waitingReview, due: '2027-05-23', heldUpBy: [{ taskId: 'ux', name: 'UX design', daysLate: 0 }] }, TODAY)).toBe(false);
    expect(heldUp(waitingReview, TODAY)).toBe(true);
    expect(heldUp({ ...waitingReview, kept: true }, TODAY)).toBe(false);
  });
});

describe('the most urgent thing a guest’s side owes', () => {
  it('is what is longest past its date, whoever owns it, then what is due soonest', () => {
    expect(mostUrgent([data, review, colleague], ME)?.taskId).toBe('sign');
    expect(mostUrgent([data, review], ME)?.taskId).toBe('review');
    expect(mostUrgent([data], ME)?.taskId).toBe('data');
  });

  it('puts their own first on the same date, and ignores what is done, owed to them or waited on', () => {
    const same = { ...colleague, due: review.due };
    expect(mostUrgent([same, review], ME)?.taskId).toBe('review');
    expect(mostUrgent([{ ...review, kept: true }, m2, sdd], ME)).toBeNull();
  });
});

describe('the Next step’s sentence', () => {
  it('says how many days past its date it is and who waits on it', () => {
    // Ours are the project team, never named (E165); their own people are.
    const c = { ...review, teamWaits: true };
    expect(urgentSentence(en, 'en', c, '2027-03-10')).toBe('Client review of the design is 10 days past its date. The project team waits on it.');
    expect(urgentSentence(en, 'en', { ...c, waiting: [{ name: 'Khalid Mansour' }] }, '2027-03-10')).toBe(
      'Client review of the design is 10 days past its date. Khalid Mansour and the project team wait on it.',
    );
    expect(urgentSentence(ar, 'ar', c, '2027-03-10')).toBe('فات موعد «\u2068Client review of the design\u2069» منذ 10 أيام. ينتظره فريق المشروع.');
    // An English name inside an Arabic sentence is isolated so its words keep their order.
    expect(urgentSentence(ar, 'ar', { ...review, waiting: [{ name: 'Khalid Mansour' }] }, '2027-03-10')).toBe(
      'فات موعد «\u2068Client review of the design\u2069» منذ 10 أيام. بانتظاره: \u2068Khalid\u00A0Mansour\u2069.',
    );
  });

  it('gives the date when it is not yet due, and names nobody when nobody waits', () => {
    expect(urgentSentence(en, 'en', data, '2027-03-10')).toBe('Anonymised test data from the client is due 1 Jun 2027.');
    // The date first agreed in our plan is never called due, since the contract sets none, nor planned: the plan may no longer hold it.
    expect(urgentSentence(en, 'en', { ...data, agreed: true }, '2027-03-10')).toBe('Anonymised test data from the client was first agreed for 1 Jun 2027.');
    expect(partyDate(en, 'en', { due: '2027-05-23', agreed: true, otherDue: null })).toBe('23 May, as first agreed');
    expect(partyDate(ar, 'ar', { due: '2027-05-23', agreed: true, otherDue: null })).toBe('23 مايو، بحسب المتفق عليه أولًا');
    expect(partyDate(en, 'en', { due: '2027-03-07', agreed: false, otherDue: null })).toBe('Due 7 Mar');
    expect(urgentSentence(en, 'en', { ...data, due: null }, '2027-03-10')).toBe('Anonymised test data from the client is next on your side’s list.');
  });

  it('gives both of the contract’s dates while neither is settled, on the row, in the next step and in a link', () => {
    const release = row({ taskId: 'm4', name: 'Release for user acceptance testing', due: '2027-06-15', otherDue: '2027-06-22' });
    expect(partyDate(en, 'en', { due: '2027-06-15', agreed: false, otherDue: '2027-06-22' })).toBe('Due 15\u00A0Jun or 22\u00A0Jun; the contract gives two dates');
    expect(partyDate(ar, 'ar', { due: '2027-06-15', agreed: false, otherDue: '2027-06-22' })).toBe('الاستحقاق 15\u00A0يونيو أو 22\u00A0يونيو؛ وفي العقد موعدان');
    expect(urgentSentence(en, 'en', release, '2027-03-10')).toBe('Release for user acceptance testing is due 15\u00A0Jun or 22 Jun 2027.');
    const by = linksBetween([data, release], [{ predecessorId: 'data', successorId: 'm4' }]);
    expect(by.get('data')!.holdsUp[0]).toMatchObject({ due: '2027-06-15', otherDue: '2027-06-22' });
  });

  it('counts calendar days', () => {
    expect(daysBetween('2027-02-28', '2027-03-10')).toBe(10);
    expect(daysBetween('2027-03-10', '2027-03-10')).toBe(0);
  });
});

describe('a milestone delivered and waiting for an answer', () => {
  const delivery = (on: string | null) => ({ on, daysAfter: on ? 0 : null, answerBy: null });
  it('is never the next thing for whoever delivered it, nor theirs at risk', () => {
    const theirs = { ...colleague, overdue: false, delivered: delivery('2027-02-19') };
    expect(mostUrgent([theirs, data], ME)?.taskId).toBe('data');
    expect(ownAtRisk({ ...review, overdue: false, delivered: delivery('2027-02-27'), owners: [{ personId: ME, name: 'Salma Rahman', confidence: 'at_risk' }] }, ME, TODAY)).toBe(false);
  });

  it('is linked with the day it was delivered, once they were asked about it', () => {
    const link = (c: PartyRow, locale: 'en' | 'ar' = 'en') => linkItem(locale === 'en' ? en : ar, locale, linksBetween([c, data], [{ predecessorId: 'm2', successorId: 'data' }]).get('data')!.waitsOn[0]!).replace(/[\u2068\u2069]/g, '').replace(/\u00a0/g, ' ');
    expect(link({ ...m2, overdue: false, delivered: delivery('2027-03-05') })).toBe('Solution design accepted (delivered on 5 Mar)');
    expect(link({ ...m2, overdue: false, delivered: delivery('2027-03-05') }, 'ar')).toBe('«Solution design accepted» (سُلِّم في 5 مارس)');
    // Until then their page says nothing of a delivery.
    expect(link({ ...m2, overdue: false, delivered: delivery(null) })).toBe('Solution design accepted (due 7 Mar)');
  });
});

describe('how the commitments on a guest’s page wait on one another', () => {
  const rows = [review, m2, sdd, ux, data];
  const links = [
    { predecessorId: 'sdd', successorId: 'review' },
    { predecessorId: 'ux', successorId: 'review' },
    { predecessorId: 'review', successorId: 'm2' },
  ];

  it('shows both sides of a delay: what their own row waits on, and what it holds up', () => {
    const by = linksBetween(rows, links);
    expect(by.get('review')!.waitsOn.map((r) => r.name)).toEqual(['Write the solution design document', 'UX design and clickable prototype'].sort());
    expect(by.get('review')!.holdsUp).toEqual([{ taskId: 'm2', name: 'Solution design accepted', due: '2027-03-07', overdue: true, yours: false, agreed: false, otherDue: null, waitsForTeam: false }]);
    // What is owed to them waits on their own review, which is marked as theirs.
    expect(by.get('m2')!.waitsOn).toEqual([expect.objectContaining({ taskId: 'review', yours: true })]);
    expect(by.get('sdd')!.holdsUp.map((r) => r.taskId)).toEqual(['review']);
    expect(by.get('data')).toEqual({ waitsOn: [], holdsUp: [] });
  });

  it('says of their own piece that it waits for the project team first, so what we owe them is not read as held up by them', () => {
    const waits = linksBetween([waitingReview, m2, sdd, ux, data], links).get('m2')!.waitsOn[0]!;
    expect(waits).toMatchObject({ taskId: 'review', overdue: false, waitsForTeam: true });
    expect(linkItem(en, 'en', waits)).toBe('Client review of the design (it waits for the project team first)');
    expect(linkItem(ar, 'ar', waits).replace(/[\u2068\u2069]/g, '')).toBe('«Client review of the design» (وهو بانتظار فريق المشروع أولًا)');
    // Held up only by another piece of their own side's, it is theirs, and its date is said.
    const own = linksBetween([{ ...waitingReview, heldUpBy: [{ taskId: 'data', name: data.name, daysLate: 2 }] }, m2, data], links).get('m2')!.waitsOn[0]!;
    expect(linkItem(en, 'en', own)).toBe('Client review of the design (due 28 Feb)');
    expect(linkItem(en, 'en', { ...own, agreed: true })).toBe('Client review of the design (28 Feb, as first agreed)');
  });

  it('leaves out finished work and any link to something not on their page', () => {
    const by = linksBetween([review, m2, { ...sdd, kept: true }, ux], [...links, { predecessorId: 'm2', successorId: 'booking' }]);
    expect(by.get('review')!.waitsOn.map((r) => r.taskId)).toEqual(['ux']);
    expect(by.get('m2')!.holdsUp).toEqual([]);
  });

  it('still names what a held-up commitment waits on when its waiting sentence has not named it', () => {
    // The demo's hosting vendor: late work of ours that is not on their page holds them up, and so does the
    // integration, which is on their page and is not late. The sentence can only say 'the project team'.
    const hosting = row({ taskId: 'prod', name: 'Production environment ready', due: '2027-05-13', waitsToStart: true, forProjectTeam: true });
    const integration = row({ taskId: 'his', name: 'Integrate with the hospital information system', due: '2027-05-06', relation: 'waits_on', owners: [{ personId: 'tariq', name: 'Tariq Habib', confidence: null }] });
    const rows = [hosting, integration];
    expect(waitingSentence(en, 'en', hosting, rows)).not.toContain(integration.name);
    const by = linksBetween(rows, [{ predecessorId: 'his', successorId: 'prod' }]);
    expect(waitsOnBesides(hosting, by.get('prod')!, TODAY).map((r) => r.taskId)).toEqual(['his']);
    // What the sentence names is not said a second time.
    const named = linksBetween([waitingReview, sdd, ux], links);
    expect(waitsOnBesides(waitingReview, named.get('review')!, TODAY)).toEqual([]);
  });
});
