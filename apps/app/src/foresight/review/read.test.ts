import type { ReviewFact, ReviewFacts } from '@almodeer/domain';
import { describe, expect, it } from 'vitest';
import { becameOf, chosenOf, daysOff, firstRows, firstToOpen, signRows, spanOf } from './read';

const fact = (id: string, eventOn: string, over: Partial<ReviewFact> = {}): ReviewFact => ({ id, kind: 'overdue_no_sign', record: { kind: 'task', id, name: id }, signOn: null, eventOn, ...over });
const milestone = { taskId: 'm', name: 'Solution design accepted', occasion: 'passed' as const, on: '2027-03-07', due: '2027-03-07' };
const review = (early: ReviewFact[], late: ReviewFact[], milestoneOpen = true) => ({ today: '2027-03-10', preparedOn: '2027-03-10', milestoneOpen, facts: { milestone, from: '2027-01-21', to: '2027-03-07', early, late, decisions: [], lastHabit: null } });

const ux = fact('ux', '2027-02-10', { kind: 'low_checkin', confidence: 'at_risk', signOn: '2027-03-04' });
const risk = fact('r', '2027-02-20', { kind: 'risk_before', record: { kind: 'risk', id: 'r', name: 'r' }, signOn: '2027-01-25' });

describe('what the picture of first signs is drawn from', () => {
  it('holds what was caught early and late in the order of their dates, each with its sign and how far it stood from its date', () => {
    const rows = signRows(review([risk], [fact('m', '2027-03-07', { kind: 'contract_date_missed' }), ux]));
    expect(rows.map((r) => [r.fact.id, r.came, r.sign, r.late, r.milestone, r.open])).toEqual([
      ['ux', false, { on: '2027-03-04', kind: 'at_risk', days: 22 }, null, false, false],
      ['r', true, { on: '2027-01-25', kind: 'risk', days: -26 }, null, false, false],
      ['m', false, null, { on: '2027-03-10', days: 3 }, true, true],
    ]);
    expect(signRows(review([], [fact('m', '2027-03-07')], false))[0]!.open).toBe(false);
  });

  it('counts how late a thing without a sign was up to the day the review was prepared, and never for an issue, which was not due', () => {
    const issue = fact('i', '2027-02-24', { kind: 'issue_no_risk', record: { kind: 'issue', id: 'i', name: 'i' } });
    expect(signRows({ ...review([], [fact('doc', '2027-02-14'), issue]), preparedOn: '2027-03-08' }).map((r) => r.late)).toEqual([{ on: '2027-03-08', days: 22 }, null]);
  });

  it('calls a sign the review kept without its kind no more than the first', () => {
    expect(signRows(review([], [fact('a', '2027-02-14', { kind: 'contract_date_missed', signOn: '2027-02-10' })]))[0]!.sign!.kind).toBe('first');
  });

  it('opens with the milestone and the rows that had a sign where there are many, still in the order of their dates', () => {
    const many = Array.from({ length: 12 }, (_, i) => fact(`t${i}`, `2027-02-${String(i + 1).padStart(2, '0')}`));
    const rows = signRows(review([], [...many, ux, fact('m', '2027-03-07')]));
    const shown = firstRows(rows).map((r) => r.fact.id);
    expect(shown).toHaveLength(8);
    expect(shown).toContain('ux');
    expect(shown.at(-1)).toBe('m');
    // One more than it holds is shown rather than asked for.
    expect(firstRows(rows.slice(0, 9))).toHaveLength(9);
  });

  it('runs from the first date’s two weeks to today, and stops at the last day it knows of once today is far away', () => {
    const rows = signRows(review([], [ux, fact('m', '2027-03-07')]));
    expect(spanOf(rows, '2027-03-10')).toEqual({ from: '2027-01-27', to: '2027-03-10', now: true });
    expect(spanOf(rows, '2027-06-10')).toEqual({ from: '2027-01-27', to: '2027-03-10', now: false });
  });
});

describe('what became of a milestone', () => {
  const of = (one: ReviewFacts['milestone'], milestoneOpen = false) => {
    const { facts, today } = review([], []);
    return becameOf({ today, milestoneOpen, facts: { ...facts, milestone: one } });
  };

  it('passed its date, or came late, early or on it', () => {
    expect(of(milestone, true)).toEqual({ is: 'passed', n: 3 });
    const done = { ...milestone, occasion: 'done' as const, due: '2027-01-17' };
    expect(of({ ...done, on: '2027-01-21' })).toEqual({ is: 'late', n: 4 });
    expect(of({ ...done, on: '2027-01-14' })).toEqual({ is: 'early', n: 3 });
    expect(of({ ...done, on: '2027-01-17' })).toEqual({ is: 'met' });
  });

  it('says no number of days once it was reached after all', () => {
    expect(of(milestone)).toEqual({ is: 'missed' });
  });

  it('was only reached, where the review was prepared before its date was kept', () => {
    expect(of({ taskId: 'm', name: 'm', occasion: 'done', on: '2027-01-21' })).toEqual({ is: 'reached' });
    expect(daysOff({ occasion: 'done', milestoneDue: null, milestoneOn: '2027-01-21' })).toBeNull();
    expect(daysOff({ occasion: 'done', milestoneDue: '2027-01-17', milestoneOn: '2027-01-21' })).toBe(4);
  });
});

describe('which review opens, and what is kept on it', () => {
  const one = (id: string, read: boolean) => ({ id, read, milestoneTaskId: null, milestone: id, occasion: 'done' as const, milestoneOn: '2027-01-21', milestoneDue: null, preparedOn: '2027-01-21' });

  it('is the newest not yet read, or else the newest', () => {
    expect(firstToOpen([one('a', true), one('b', false), one('c', false)])!.id).toBe('b');
    expect(firstToOpen([one('a', true), one('b', true)])!.id).toBe('a');
    expect(firstToOpen([])).toBeNull();
  });

  it('knows Deputy’s habit from one in the reader’s own words', () => {
    const suggestion = { state: 'done' as const, habit: 'Ask early.', reasoning: null, facts: [], fixed: null, handWritten: false };
    expect(chosenOf({ habitKey: 'record_outcomes', habitOwn: null, suggestion })).toBe('record_outcomes');
    expect(chosenOf({ habitKey: null, habitOwn: 'Ask early.', suggestion })).toBe('suggested');
    expect(chosenOf({ habitKey: null, habitOwn: 'Ask late.', suggestion })).toBe('own');
    expect(chosenOf({ habitKey: null, habitOwn: null, suggestion })).toBeNull();
  });
});
