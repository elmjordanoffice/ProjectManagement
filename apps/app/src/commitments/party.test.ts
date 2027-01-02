import { describe, expect, it } from 'vitest';
import { en, ar } from '@almodeer/i18n';
import { heldUp, linkItem, linksBetween, mostUrgent, partyDate, waitForTeam, waitsForPieces, waitsOnItSentence, type OwedRow, type OwesRow } from './party';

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
  freed: null,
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

/** The demo's review: due 28 February, and the two design pieces before it aren't done. */
const waitingReview = row({ ...review, overdue: false, waitsToStart: true, needs: 2 });

describe('a guest’s work that waits for ours', () => {
  it('is something their side waits for, while it is open and the piece before it is ours', () => {
    const theirs = { ...waitingReview, taskId: 'theirs', needs: 0, heldUpBy: [{ taskId: 'data', name: data.name, daysLate: 0 }] };
    expect(waitForTeam([waitingReview, theirs, data, m2]).map((c) => c.taskId)).toEqual(['review']);
    expect(waitForTeam([{ ...waitingReview, kept: true }, { ...waitingReview, delivered: { by: null, on: TODAY } as never }])).toEqual([]);
  });

  const page = [waitingReview, m2, data];

  it('says how much of ours it waits for, and never which, nor that anything is late', () => {
    const say = (c: OwesRow) => [waitsForPieces('en', c), waitsForPieces('ar', c).replace(/[\u2068\u2069]/g, '')];
    expect(say(waitingReview)).toEqual(['two deliveries from the project team', 'تسليمين من فريق المشروع']);
    expect(say({ ...waitingReview, needs: 1 })[0]).toBe('one delivery from the project team');
    // A piece of their own side is said by its name: it may well be theirs to do.
    const own = { ...waitingReview, heldUpBy: [{ taskId: 'data', name: data.name, daysLate: 2 }] };
    expect(say(own)[0]).toBe('Anonymised test data from the client and two deliveries from the project team');
    expect(say({ ...own, needs: 0 })).toEqual(['Anonymised test data from the client', '«Anonymised test data from the client»']);
  });

  it('is the most urgent only when nothing of theirs can start', () => {
    expect(mostUrgent(page, ME)?.taskId).toBe('data');
    expect(mostUrgent([waitingReview, m2], ME)?.taskId).toBe('review');
  });

  it('is asked for again, with its date, once the pieces before it are done', () => {
    expect(mostUrgent([{ ...review, teamWaits: true }, data], ME)?.taskId).toBe('review');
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
  it('says who waits on it: their own people by name, and ours as the project team (E165)', () => {
    const c = { ...review, teamWaits: true };
    expect(waitsOnItSentence('en', c)).toBe('The project team waits on it.');
    expect(waitsOnItSentence('en', { ...c, waiting: [{ name: 'Khalid Mansour' }] })).toBe('Khalid Mansour and the project team wait on it.');
    expect(waitsOnItSentence('ar', c)).toBe('ينتظره فريق المشروع.');
    expect(waitsOnItSentence('en', { ...c, teamWaits: false })).toBeNull();
    // While it waits for us first, saying that we wait on it too would pull against that; their own people are still named.
    const held = { ...c, waitsToStart: true, needs: 2 };
    expect(waitsOnItSentence('en', held)).toBeNull();
    expect(waitsOnItSentence('en', { ...held, waiting: [{ name: 'Khalid Mansour' }] })).toBe('Khalid Mansour waits on it.');
    expect(waitsOnItSentence('en', { ...held, needs: 0 })).toBe('The project team waits on it.');
  });

  it('gives a date with what it rests on: the contract, or what was first agreed', () => {
    // The date first agreed in our plan is never called due, since the contract sets none, nor planned: the plan may no longer hold it.
    expect(partyDate(en, 'en', { due: '2027-05-23', agreed: true, otherDue: null })).toBe('23\u00A0May, as first agreed');
    expect(partyDate(ar, 'ar', { due: '2027-05-23', agreed: true, otherDue: null })).toBe('23\u00A0مايو، بحسب المتفق عليه أولًا');
    expect(partyDate(en, 'en', { due: '2027-03-07', agreed: false, otherDue: null })).toBe('Due 7\u00A0Mar');
  });

  it('gives the contract’s own day where that is a day off, on the row and in a link, to whoever is told of it', () => {
    const plain = (said: string) => said.replace(/[\u2068\u2069]/g, '').replace(/\u00a0/g, ' ');
    const ready = { due: '2027-05-13', off: { on: '2027-05-15', by: '2027-05-13', holiday: false } };
    expect(plain(partyDate(en, 'en', { ...ready, agreed: false, otherDue: null }))).toBe('Due 15 May (a Saturday, so by 13 May)');
    expect(plain(partyDate(ar, 'ar', { ...ready, agreed: false, otherDue: null }))).toBe('الاستحقاق 15 مايو (يوم السبت، أي بحلول 13 مايو)');
    const link = (off: boolean, locale: 'en' | 'ar' = 'en') =>
      plain(linkItem(locale === 'en' ? en : ar, locale, linksBetween([data, row({ taskId: 'site', name: 'Production environment ready', ...(off ? ready : { due: ready.due }) })], [{ predecessorId: 'data', successorId: 'site' }]).get('data')!.next[0]!));
    expect([link(true), link(false)]).toEqual(['Production environment ready (due 15 May, a Saturday, so by 13 May)', 'Production environment ready (due 13 May)']);
    expect(link(true, 'ar')).toBe('«Production environment ready» (الاستحقاق 15 مايو، يوم السبت، أي بحلول 13 مايو)');
  });

  it('gives both of the contract’s dates while neither is settled, on the row and in a link, without a word of a contract that not everybody reads', () => {
    const both = { due: '2027-06-15', otherDue: '2027-06-22' };
    expect(partyDate(en, 'en', { ...both, agreed: false })).toBe('Due 15 or 22\u00A0Jun');
    expect(partyDate(ar, 'ar', { ...both, agreed: false })).toBe('الاستحقاق 15 أو 22\u00A0يونيو');
    const by = linksBetween([data, owed({ taskId: 'm4', name: 'Release for user acceptance testing', ...both })], [{ predecessorId: 'data', successorId: 'm4' }]);
    expect(by.get('data')!.next[0]).toMatchObject(both);
  });
});

describe('a milestone delivered and waiting for an answer', () => {
  const delivery = (on: string | null) => ({ on, daysAfter: null, answerBy: null });
  it('is never the next thing for whoever delivered it', () => {
    const theirs = { ...colleague, overdue: false, delivered: delivery('2027-02-19') };
    expect(mostUrgent([theirs, data], ME)?.taskId).toBe('data');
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
    expect(linkItem(en, 'en', own)).toBe('Client review of the design (due 28\u00A0Feb)');
    expect(linkItem(en, 'en', { ...own, agreed: true })).toBe('Client review of the design (28\u00A0Feb, as first agreed)');
  });

  it('leaves out finished work and any link to something not on their page', () => {
    const by = linksBetween([{ ...review, kept: true }, m2], [...links, { predecessorId: 'm2', successorId: 'booking' }]);
    expect(by.get('m2')).toEqual({ after: [], next: [] });
    expect(by.get('review')).toEqual({ after: [], next: [] });
  });
});
