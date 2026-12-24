/**
 * The private review's facts (docs/foresight.md section 9.2): caught early and late by the 10 working
 * days rule, the project manager's decisions, the habits matched, which milestones call for a review,
 * and that the facts hold lists of records with no person and no count.
 */
import { describe, expect, it } from 'vitest';
import { composeReview, habitRecords, habitsFor, nextReviewed, numberedFacts, reviewsDue, suggestionOffered, type ReviewInput } from './privateReview';
import { saudiCalendar } from './test/saudiCalendar';

const cal = saudiCalendar();

const input = (over: Partial<ReviewInput> = {}): ReviewInput => ({
  calendar: cal,
  milestone: { taskId: 'm2', name: 'Solution design accepted', occasion: 'passed', on: '2027-03-07' },
  from: '2027-01-17',
  to: '2027-03-07',
  lowCheckins: [],
  commitments: [],
  risks: [],
  issues: [],
  decisions: [],
  asked: [],
  previousHabit: null,
  ...over,
});

describe('caught early and caught late', () => {
  it('an at-risk check-in 10 working days or more before its due date is early, with the decision that followed', () => {
    const facts = composeReview(
      input({
        lowCheckins: [{ taskId: 'ux', on: '2027-02-04', confidence: 'at_risk' }],
        commitments: [{ taskId: 'ux', name: 'UX design and clickable prototype', due: '2027-02-28', done: false, party: false, contractDate: false }],
        decisions: [{ id: 'd1', question: 'How do we run the client’s design review?', kind: 'general', taskId: 'ux', decidedOn: '2027-02-10', lookBackOn: '2027-03-10', outcome: null, outcomeOn: null }],
      }),
    );
    expect(facts.early).toEqual([
      {
        id: 'F1',
        kind: 'low_checkin',
        record: { kind: 'task', id: 'ux', name: 'UX design and clickable prototype' },
        signOn: '2027-02-04',
        confidence: 'at_risk',
        eventOn: '2027-02-28',
        followedBy: { kind: 'decision', id: 'd1', name: 'How do we run the client’s design review?', on: '2027-02-10' },
        party: false,
      },
    ]);
    expect(facts.late).toEqual([]);
    expect(facts.decisions).toEqual([{ id: 'd1', question: 'How do we run the client’s design review?', decidedOn: '2027-02-10', lookBackOn: '2027-03-10', outcome: null, outcomeOn: null }]);
  });

  it('a late check-in, no sign, a missed contract date and an issue with no risk are late', () => {
    const facts = composeReview(
      input({
        lowCheckins: [{ taskId: 'ux', on: '2027-03-04', confidence: 'at_risk' }],
        commitments: [
          { taskId: 'ux', name: 'UX design and clickable prototype', due: '2027-03-07', done: false, party: false, contractDate: false },
          { taskId: 'review', name: 'Client review of the design', due: '2027-03-01', done: false, party: true, contractDate: false },
          { taskId: 'm2', name: 'Solution design accepted', due: '2027-03-07', done: false, party: false, contractDate: true },
          { taskId: 'done', name: 'Requirements workshops', due: '2027-02-01', done: true, party: false, contractDate: false },
        ],
        issues: [{ id: 'i1', title: 'Interface specification missing', raisedOn: '2027-03-03', riskRaisedOn: null }],
      }),
    );
    expect(facts.late.map((f) => [f.kind, f.record.name, f.signOn, f.eventOn])).toEqual([
      ['overdue_no_sign', 'Client review of the design', null, '2027-03-01'],
      ['issue_no_risk', 'Interface specification missing', null, '2027-03-03'],
      ['contract_date_missed', 'Solution design accepted', null, '2027-03-07'],
      ['low_checkin', 'UX design and clickable prototype', '2027-03-04', '2027-03-07'],
    ]);
    expect(habitsFor(facts)).toEqual(['raise_duty_as_risk', 'ask_before_review_ends', 'risk_behind_issue']);
    // Each habit offered is shown with the records it is drawn from.
    expect(habitsFor(facts).map((k) => habitRecords(facts, k).map((f) => f.name))).toEqual([['Client review of the design'], ['Solution design accepted'], ['Interface specification missing']]);
    expect(suggestionOffered(facts)).toBe(true);
    // A suggestion cites them as numbered here: caught early and late by their own numbers, the decisions after.
    expect(numberedFacts(facts).map((f) => [f.ref, f.section])).toEqual([
      ['F1', 'late'],
      ['F2', 'late'],
      ['F3', 'late'],
      ['F4', 'late'],
      ...facts.decisions.map((_, i) => [`F${5 + i}`, 'decision']),
    ]);
  });

  it('names no person and counts nothing: facts are records and dates', () => {
    const facts = composeReview(input({ lowCheckins: [{ taskId: 'ux', on: '2027-03-04', confidence: 'will_miss' }], commitments: [{ taskId: 'ux', name: 'UX', due: '2027-03-07', done: false, party: false, contractDate: false }] }));
    const text = JSON.stringify(facts);
    expect(text).not.toMatch(/person|owner|count|ratio|score/i);
  });

  it('opens with the habit chosen last time, and the facts since that bear on it', () => {
    const facts = composeReview(
      input({
        commitments: [{ taskId: 'review', name: 'Client review of the design', due: '2027-03-01', done: false, party: true, contractDate: false }],
        previousHabit: { key: 'raise_duty_as_risk', own: null },
      }),
    );
    expect(facts.lastHabit).toEqual({ key: 'raise_duty_as_risk', own: null, bearing: ['F1'] });
    expect(suggestionOffered(composeReview(input()))).toBe(false);
  });

  it('keeps a record whose name would name someone with no name, by its kind and dates, and in the same order', () => {
    const facts = composeReview(
      input({
        commitments: [
          { taskId: 'a', name: null, due: '2027-02-20', done: false, party: false, contractDate: false },
          { taskId: 'b', name: 'Write the solution design document', due: '2027-02-14', done: false, party: false, contractDate: false },
        ],
        issues: [{ id: 'i1', title: null, raisedOn: '2027-02-20', riskRaisedOn: null }],
        decisions: [{ id: 'd1', question: null, kind: 'general', taskId: null, decidedOn: '2027-02-24', lookBackOn: '2027-03-01', outcome: null, outcomeOn: '2027-03-02' }],
      }),
    );
    expect(facts.late.map((f) => [f.record.kind, f.record.name, f.eventOn])).toEqual([
      ['task', 'Write the solution design document', '2027-02-14'],
      ['issue', null, '2027-02-20'],
      ['task', null, '2027-02-20'],
    ]);
    // An outcome recorded, in words the review cannot hold, is still an outcome: no habit asks to record it.
    expect(facts.decisions).toEqual([{ id: 'd1', question: null, decidedOn: '2027-02-24', lookBackOn: '2027-03-01', outcome: null, outcomeOn: '2027-03-02' }]);
    expect(habitsFor(facts)).not.toContain('record_outcomes');
  });
});

describe('which milestones call for a review', () => {
  const milestones = [
    { taskId: 'kickoff', name: 'Project kick-off', done: true, doneOn: '2027-01-17', dateOn: '2027-01-17' },
    { taskId: 'm2', name: 'Solution design accepted', done: false, doneOn: null, dateOn: '2027-03-07' },
    { taskId: 'm3', name: 'Integration complete', done: false, doneOn: null, dateOn: '2027-04-30' },
  ];

  it('the first time, the most recent milestone done and the most recent past its date', () => {
    expect(reviewsDue({ today: '2027-03-10', milestones, made: [] }).map((r) => [r.taskId, r.occasion, r.on])).toEqual([
      ['kickoff', 'done', '2027-01-17'],
      ['m2', 'passed', '2027-03-07'],
    ]);
  });

  it('not for one delivered and waiting for its party, which was not missed (E168)', () => {
    const waits = milestones.map((m) => (m.taskId === 'm2' ? { ...m, delivered: true } : m));
    expect(reviewsDue({ today: '2027-03-10', milestones: waits, made: [] }).map((r) => r.taskId)).toEqual(['kickoff']);
  });

  it('after that, each one done or passed since, and never again one already prepared, deleted or not', () => {
    const made = [
      { taskId: 'kickoff', occasion: 'done' as const, on: '2027-01-17' },
      { taskId: 'm2', occasion: 'passed' as const, on: '2027-03-07' },
    ];
    expect(reviewsDue({ today: '2027-03-10', milestones, made })).toEqual([]);
    const later = milestones.map((m) => (m.taskId === 'm2' ? { ...m, done: true, doneOn: '2027-03-21' } : m));
    expect(reviewsDue({ today: '2027-05-03', milestones: later, made }).map((r) => [r.taskId, r.occasion])).toEqual([
      ['m2', 'done'],
      ['m3', 'passed'],
    ]);
  });

  it('keeps the date each had beside the day it was done', () => {
    const late = milestones.map((m) => (m.taskId === 'kickoff' ? { ...m, doneOn: '2027-01-21' } : m));
    expect(reviewsDue({ today: '2027-03-10', milestones: late, made: [] }).map((r) => [r.on, r.due])).toEqual([
      ['2027-01-21', '2027-01-17'],
      ['2027-03-07', '2027-03-07'],
    ]);
  });

  it('says which one the next review waits for: the first still ahead, neither done nor delivered', () => {
    expect(nextReviewed(milestones, '2027-03-10')?.taskId).toBe('m3');
    expect(nextReviewed(milestones, '2027-01-12')?.taskId).toBe('m2');
    expect(nextReviewed(milestones.map((m) => (m.taskId === 'm3' ? { ...m, delivered: true } : m)), '2027-03-10')).toBeNull();
  });
});
