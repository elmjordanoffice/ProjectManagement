import { describe, expect, it } from 'vitest';
import { en, ar } from '@almodeer/i18n';
import { heldUp, linkItem, linksBetween, mostUrgent, ownAtRisk, partyDate, urgentSentence, waitingSentence, type OwedRow, type OwesRow } from './party';

const ME = 'salma';
const TODAY = '2027-03-10';
type Named = { taskId: string; name: string };
const row = (over: Partial<OwesRow> & Named): OwesRow => ({
  relation: 'owes',
  due: null,
  agreed: false,
  otherDue: null,
  kept: false,
  doneOn: null,
  overdue: false,
  waitsToStart: false,
  heldUpBy: [],
  needs: 0,
  waiting: [],
  teamWaits: false,
  owners: [{ personId: ME, name: 'Salma Rahman', confidence: null }],
  ...over,
});
const owed = (over: Partial<OwedRow> & Named): OwedRow => ({ relation: 'owed', due: null, agreed: false, otherDue: null, kept: false, doneOn: null, needsYou: false, waiting: [], ...over });

const review = row({ taskId: 'review', name: 'Client review of the design', due: '2027-02-28', overdue: true, owners: [{ personId: ME, name: 'Salma Rahman', confidence: 'sure' }] });
const data = row({ taskId: 'data', name: 'Anonymised test data from the client', due: '2027-06-01' });
const colleague = row({ taskId: 'sign', name: 'Sign the change request', due: '2027-02-20', overdue: true, owners: [{ personId: 'khalid', name: 'Khalid Mansour', confidence: null }] });
const m2 = owed({ taskId: 'm2', name: 'Solution design accepted', due: '2027-03-07', needsYou: true });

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

/** The demo's review: due 28 February, and the two design pieces before it aren't done. */
const waitingReview = row({ ...review, overdue: false, waitsToStart: true, needs: 2 });

describe('a guest’s work that waits for ours', () => {
  const page = [waitingReview, m2, data];

  it('says how much of ours it waits for and that nothing is asked, and never which, nor that anything is late', () => {
    const say = (c: OwesRow) => [waitingSentence(en, 'en', c), waitingSentence(ar, 'ar', c).replace(/[\u2068\u2069]/g, '')];
    expect(say(waitingReview)).toEqual([
      'Client review of the design waits for two deliveries from the project team. Nothing is needed from you yet.',
      '«Client review of the design» ينتظر تسليمين من فريق المشروع. لا شيء مطلوب منكم بعد.',
    ]);
    expect(say({ ...waitingReview, needs: 1 })[0]).toBe('Client review of the design waits for one delivery from the project team. Nothing is needed from you yet.');
    // With a piece of their own side before it, something may well be needed of them.
    const own = { ...waitingReview, heldUpBy: [{ taskId: 'data', name: data.name, daysLate: 2 }] };
    expect(say(own)[0]).toBe('Client review of the design waits for Anonymised test data from the client and two deliveries from the project team.');
    expect(say({ ...own, needs: 0 })).toEqual(['Client review of the design waits for Anonymised test data from the client.', '«Client review of the design» ينتظر «Anonymised test data from the client».']);
  });

  it('is the Next step only when nothing of theirs can start, and then asks for nothing', () => {
    expect(mostUrgent(page, ME)?.taskId).toBe('data');
    expect(mostUrgent([waitingReview, m2], ME)?.taskId).toBe('review');
    expect(urgentSentence(en, 'en', { ...waitingReview, teamWaits: true }, TODAY)).toBe(waitingSentence(en, 'en', waitingReview));
  });

  it('puts no mark on their page, whatever they last said', () => {
    expect(ownAtRisk({ ...waitingReview, owners: [{ personId: ME, name: 'Salma Rahman', confidence: 'at_risk' }] }, ME, TODAY)).toBe(false);
  });

  it('is asked for again, with its date, once the pieces before it are done', () => {
    const free = { ...review, teamWaits: true };
    expect(mostUrgent([free, data], ME)?.taskId).toBe('review');
    expect(urgentSentence(en, 'en', free, TODAY)).toBe('Client review of the design is 10 days past its date. The project team waits on it.');
  });

  it('is not held up while it only waits for its turn, so its owner can still say how sure they are', () => {
    expect(heldUp({ ...waitingReview, due: '2027-05-23' }, TODAY)).toBe(false);
    expect(heldUp(waitingReview, TODAY)).toBe(true);
    expect(heldUp({ ...waitingReview, due: '2027-05-23', heldUpBy: [{ taskId: 'data', name: data.name, daysLate: 2 }] }, TODAY)).toBe(true);
    expect(heldUp({ ...waitingReview, kept: true }, TODAY)).toBe(false);
    expect(heldUp(m2, TODAY)).toBe(false);
  });
});

describe('the most urgent thing a guest’s side owes', () => {
  it('is what is longest past its date, whoever owns it, then what is due soonest', () => {
    expect(mostUrgent([data, review, colleague], ME)?.taskId).toBe('sign');
    expect(mostUrgent([data, review], ME)?.taskId).toBe('review');
    expect(mostUrgent([data], ME)?.taskId).toBe('data');
  });

  it('puts their own first on the same date, and ignores what is done or owed to them', () => {
    const same = { ...colleague, due: review.due };
    expect(mostUrgent([same, review], ME)?.taskId).toBe('review');
    expect(mostUrgent([{ ...review, kept: true }, m2], ME)).toBeNull();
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
    const both = { due: '2027-06-15', otherDue: '2027-06-22' };
    expect(partyDate(en, 'en', { ...both, agreed: false })).toBe('Due 15\u00A0Jun or 22\u00A0Jun; the contract gives two dates');
    expect(partyDate(ar, 'ar', { ...both, agreed: false })).toBe('الاستحقاق 15\u00A0يونيو أو 22\u00A0يونيو؛ وفي العقد موعدان');
    expect(urgentSentence(en, 'en', { ...data, ...both }, '2027-03-10')).toBe('Anonymised test data from the client is due 15\u00A0Jun or 22 Jun 2027.');
    const by = linksBetween([data, owed({ taskId: 'm4', name: 'Release for user acceptance testing', ...both })], [{ predecessorId: 'data', successorId: 'm4' }]);
    expect(by.get('data')!.next[0]).toMatchObject(both);
  });
});

describe('a milestone delivered and waiting for an answer', () => {
  const delivery = (on: string | null) => ({ on, daysAfter: null, answerBy: null });
  it('is never the next thing for whoever delivered it, nor theirs at risk', () => {
    const theirs = { ...colleague, overdue: false, delivered: delivery('2027-02-19') };
    expect(mostUrgent([theirs, data], ME)?.taskId).toBe('data');
    expect(ownAtRisk({ ...review, overdue: false, delivered: delivery('2027-02-27'), owners: [{ personId: ME, name: 'Salma Rahman', confidence: 'at_risk' }] }, ME, TODAY)).toBe(false);
  });

  it('is linked with the day it was delivered, once they were asked about it', () => {
    const link = (c: OwedRow, locale: 'en' | 'ar' = 'en') => linkItem(locale === 'en' ? en : ar, locale, linksBetween([c, data], [{ predecessorId: 'data', successorId: 'm2' }]).get('data')!.next[0]!).replace(/[\u2068\u2069]/g, '').replace(/\u00a0/g, ' ');
    expect(link({ ...m2, delivered: delivery('2027-03-05') })).toBe('Solution design accepted (delivered on 5 Mar)');
    expect(link({ ...m2, delivered: delivery('2027-03-05') }, 'ar')).toBe('«Solution design accepted» (سُلِّم في 5 مارس)');
    // Until then their page says nothing of a delivery.
    expect(link(m2)).toBe('Solution design accepted (due 7 Mar)');
  });
});

describe('how the commitments on a guest’s page wait on one another', () => {
  const links = [
    { predecessorId: 'data', successorId: 'review' },
    { predecessorId: 'review', successorId: 'm2' },
  ];

  it('says what comes after their own piece, and of what they are owed, which of theirs comes before it', () => {
    const by = linksBetween([review, m2, data], links);
    // The day that was promised, and never that it has gone by.
    expect(by.get('review')!.next).toEqual([{ taskId: 'm2', name: 'Solution design accepted', due: '2027-03-07', overdue: false, agreed: false, otherDue: null, waitsForTeam: false }]);
    expect(linkItem(en, 'en', by.get('review')!.next[0]!).replace(/\u00a0/g, ' ')).toBe('Solution design accepted (due 7 Mar)');
    expect(by.get('m2')).toEqual({ after: [expect.objectContaining({ taskId: 'review', overdue: true })], next: [] });
    expect(linkItem(en, 'en', by.get('m2')!.after[0]!)).toBe('Client review of the design (late)');
    // What comes before a piece of their own is said with it, and not a second time here.
    expect(by.get('review')!.after).toEqual([]);
  });

  it('says of their own piece that it waits for the project team first, so what we owe them is not read as held up by them', () => {
    const waits = linksBetween([waitingReview, m2], links).get('m2')!.after[0]!;
    expect(waits).toMatchObject({ taskId: 'review', overdue: false, waitsForTeam: true });
    expect(linkItem(en, 'en', waits)).toBe('Client review of the design (it waits for the project team first)');
    expect(linkItem(ar, 'ar', waits).replace(/[\u2068\u2069]/g, '')).toBe('«Client review of the design» (وهو بانتظار فريق المشروع أولًا)');
    // Held up only by another piece of their own side's, it is theirs, and its date is said.
    const own = linksBetween([{ ...waitingReview, needs: 0, heldUpBy: [{ taskId: 'data', name: data.name, daysLate: 2 }] }, m2, data], links).get('m2')!.after[0]!;
    expect(linkItem(en, 'en', own)).toBe('Client review of the design (due 28 Feb)');
    expect(linkItem(en, 'en', { ...own, agreed: true })).toBe('Client review of the design (28 Feb, as first agreed)');
  });

  it('leaves out finished work and any link to something not on their page', () => {
    const by = linksBetween([{ ...review, kept: true }, m2], [...links, { predecessorId: 'm2', successorId: 'booking' }]);
    expect(by.get('m2')).toEqual({ after: [], next: [] });
    expect(by.get('review')).toEqual({ after: [], next: [] });
  });
});
