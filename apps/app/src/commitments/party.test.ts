import { describe, expect, it } from 'vitest';
import { en, ar } from '@almodeer/i18n';
import { daysBetween, linksBetween, mostUrgent, ownAtRisk, urgentSentence, type PartyRow } from './party';

const ME = 'salma';
const row = (over: Partial<PartyRow> & Pick<PartyRow, 'taskId' | 'name'>): PartyRow => ({
  due: null,
  kept: false,
  overdue: false,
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
    expect(ownAtRisk(review, ME)).toBe(true);
    expect(ownAtRisk(row({ taskId: 'a', name: 'A', owners: [{ personId: ME, name: 'Salma Rahman', confidence: 'will_miss' }] }), ME)).toBe(true);
    expect(ownAtRisk(data, ME)).toBe(false);
    // A colleague's late item, something owed to them, and anything already done are not theirs to act on.
    expect(ownAtRisk(colleague, ME)).toBe(false);
    expect(ownAtRisk(m2, ME)).toBe(false);
    expect(ownAtRisk({ ...review, kept: true }, ME)).toBe(false);
    expect(ownAtRisk(review, null)).toBe(false);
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
    const c = { ...review, waiting: [{ name: 'Layla Haddad' }] };
    expect(urgentSentence(en, 'en', c, '2027-03-10')).toBe('Client review of the design is 10 days past its date. Layla Haddad waits on it.');
    expect(urgentSentence(en, 'en', { ...c, waiting: [{ name: 'Layla Haddad' }, { name: 'Sami Odeh' }] }, '2027-03-10')).toBe(
      'Client review of the design is 10 days past its date. Layla Haddad and Sami Odeh wait on it.',
    );
    // An English name inside an Arabic sentence is isolated so its words keep their order.
    expect(urgentSentence(ar, 'ar', c, '2027-03-10')).toBe(
      'فات موعد «\u2068Client review of the design\u2069» منذ 10 أيام. بانتظاره: \u2068Layla\u00A0Haddad\u2069.',
    );
  });

  it('gives the date when it is not yet due, and names nobody when nobody waits', () => {
    expect(urgentSentence(en, 'en', { ...data, waiting: [] }, '2027-03-10')).toBe('Anonymised test data from the client is due 1 Jun 2027.');
    expect(urgentSentence(en, 'en', { ...data, due: null, waiting: [] }, '2027-03-10')).toBe('Anonymised test data from the client is next on your side’s list.');
  });

  it('counts calendar days', () => {
    expect(daysBetween('2027-02-28', '2027-03-10')).toBe(10);
    expect(daysBetween('2027-03-10', '2027-03-10')).toBe(0);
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
    expect(by.get('review')!.holdsUp).toEqual([{ taskId: 'm2', name: 'Solution design accepted', due: '2027-03-07', overdue: true, yours: false }]);
    // What is owed to them waits on their own review, which is marked as theirs.
    expect(by.get('m2')!.waitsOn).toEqual([expect.objectContaining({ taskId: 'review', yours: true })]);
    expect(by.get('sdd')!.holdsUp.map((r) => r.taskId)).toEqual(['review']);
    expect(by.get('data')).toEqual({ waitsOn: [], holdsUp: [] });
  });

  it('leaves out finished work and any link to something not on their page', () => {
    const by = linksBetween([review, m2, { ...sdd, kept: true }, ux], [...links, { predecessorId: 'm2', successorId: 'booking' }]);
    expect(by.get('review')!.waitsOn.map((r) => r.taskId)).toEqual(['ux']);
    expect(by.get('m2')!.holdsUp).toEqual([]);
  });
});
