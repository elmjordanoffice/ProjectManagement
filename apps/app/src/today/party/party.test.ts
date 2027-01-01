import { describe, expect, it } from 'vitest';
import { afterOf, dueFrom, hasContract, marksOf, namedIn, nextDay, onlyOwes, partyLead, sidesOf, wentLiveOn, whoToAsk, type Between, type Owe, type Owed, type Sides } from './party';

const TODAY = '2027-03-10';
const owe = (name: string, due: string, more: Partial<Owe> = {}): Owe => ({ taskId: name, name, due, agreed: false, otherDue: null, kept: false, doneOn: null, overdue: false, waitsToStart: false, needs: 0, heldUpBy: [], freed: null, percentComplete: 0, version: 1, owners: [], ...more });
const owed = (name: string, due: string, more: Partial<Owed> = {}): Owed => ({ taskId: name, name, due, agreed: false, otherDue: null, kept: false, doneOn: null, needsYou: false, ...more });
const sides = (youOwe: Owe[], youAreOwed: Owed[] = []): Sides => ({ youOwe, youAreOwed, undated: [] });

const REVIEW = owe('Client review of the design', '2027-02-28', { agreed: true, waitsToStart: true, needs: 2 });
const DATA = owe('Anonymised test data', '2027-05-23', { agreed: true });
const ACCEPTED = owed('Solution design accepted', '2027-03-07', { needsYou: true });
const lead = (of: Sides) => partyLead(of, TODAY);

describe('what a guest’s page is about once nothing waits for them', () => {
  it('says their review waits for ours, and never that ours is late', () => {
    // Both of the pieces that go before the review are late, and so is what comes after it: the page says it waits.
    expect(lead(sides([REVIEW, DATA], [ACCEPTED]))).toEqual({ kind: 'ours', next: REVIEW });
  });

  it('goes on to the next date once late work of theirs was put off or answered, and never passes over it as if nothing were left', () => {
    const late = owe('Hosting ready', '2027-03-01', { overdue: true });
    expect(lead(sides([late, DATA]))).toMatchObject({ kind: 'next', next: DATA });
    expect(lead(sides([late]))).toEqual({ kind: 'rest' });
    const said = { ...late, owners: [{ personId: 'p', confidence: null, checkedOn: TODAY, expectedOn: '2027-03-15' }] } as unknown as Owe;
    expect(lead(sides([said]))).toEqual({ kind: 'rest' });
  });

  it('is about a date that is far off, whether or not something comes before it', () => {
    const far = owe('Production environment ready', '2027-05-13', { waitsToStart: true, needs: 1 });
    expect(lead(sides([far]))).toEqual({ kind: 'first', next: far });
    expect(lead(sides([owe('Done before', '2027-02-01', { kept: true }), DATA])).kind).toBe('next');
  });

  it('says nothing is asked of them, or that all of it is done', () => {
    expect(lead(sides([])).kind).toBe('clear');
    expect(lead(sides([owe('Done', '2027-02-01', { kept: true })])).kind).toBe('done');
    expect(lead({ ...sides([owe('Done', '2027-02-01', { kept: true })]), undated: [{ taskId: 'x', name: 'x', mine: true, kept: false }] }).kind).toBe('clear');
    // It waits for somebody who isn't on our side, and its day has gone by: that is no date to lead with.
    expect(lead(sides([owe('Waits for a third party', '2027-03-01', { waitsToStart: true })])).kind).toBe('clear');
  });
});

describe('the day beside what is finished', () => {
  const live = (on: string | null, done = true) => ({ contract: '2026-09-30', live: { done, on } });
  const goLive = owed('Go-live', '2026-09-30', { kept: true, doneOn: '2026-10-28' });
  it('is the day it came for go-live, which the project’s own line says as well', () => {
    expect(wentLiveOn(goLive, live('2026-10-28'))).toBe('2026-10-28');
    expect(wentLiveOn({ ...goLive, due: '2026-09-15', otherDue: '2026-09-30' }, live('2026-10-28'))).toBe('2026-10-28');
  });

  it('stays the agreed one for anything else of ours, so that nobody is told how late it was', () => {
    expect(wentLiveOn(owed('Training', '2026-08-30', { kept: true, doneOn: '2026-10-28' }), live('2026-10-28'))).toBeNull();
    expect(wentLiveOn({ ...goLive, doneOn: '2026-10-20' }, live('2026-10-28'))).toBeNull();
    expect(wentLiveOn({ ...goLive, kept: false, doneOn: null }, live(null, false))).toBeNull();
    expect(wentLiveOn(goLive, undefined)).toBeNull();
  });
});

describe('the line of the project a guest sees', () => {
  const release = owed('Release', '2027-06-15', { otherDue: '2027-06-22' });
  it('comes to their own next day where they have one, and otherwise to the next of ours that hasn’t gone by', () => {
    const of = sides([DATA], [owed('Kick-off', '2027-01-17', { kept: true }), ACCEPTED, release]);
    expect(nextDay(of, DATA, TODAY)).toEqual({ piece: DATA, mine: true });
    // One of ours whose day has passed is left out without a word on it.
    expect(nextDay(of, null, TODAY)).toEqual({ piece: release, mine: false });
    expect(nextDay(sides([], [ACCEPTED]), null, TODAY)).toBeNull();
  });
  it('has the days of both sides up to go-live, with both days where the contract gives two, and says of none that it is late', () => {
    const marks = marksOf(sides([DATA], [ACCEPTED, release, owed('Handover', '2027-09-26')]), '2027-08-31');
    expect(marks).toEqual([
      { id: DATA.taskId, on: DATA.due, or: null, name: DATA.name, done: false },
      { id: ACCEPTED.taskId, on: ACCEPTED.due, or: null, name: ACCEPTED.name, done: false },
      { id: 'Release', on: '2027-06-15', or: '2027-06-22', name: 'Release', done: false },
    ]);
    expect(marksOf(sides([], [owed('Handover', '2027-09-26')]), null)).toHaveLength(1);
  });
  it('has a day off of the contract’s on its own day, and says both days of it', () => {
    const off = { on: '2027-05-15', by: '2027-05-13', holiday: false };
    const hosting = owe('Hosting', '2027-05-13', { off });
    expect(marksOf(sides([hosting]), '2027-08-31')[0]!.on).toBe('2027-05-15');
    expect(dueFrom(hosting, TODAY)).toEqual({ on: '2027-05-13', off });
    expect(dueFrom(owe('Hosting', '2027-05-13'), TODAY)).toEqual({ on: '2027-05-13' });
    // Of two days, the one that hasn't passed is said alone.
    expect(dueFrom(owed('Design', '2027-03-07', { otherDue: '2027-03-14' }), TODAY)).toEqual({ on: '2027-03-14' });
  });
  it('says that a day is the contract’s only to whoever can read it there', () => {
    const off = { on: '2027-05-15', by: '2027-05-13', holiday: false };
    // The contract is the client's; a vendor may have the annex that gives their day, or neither.
    expect([hasContract([{ kind: 'contract', access: 'content' }]), hasContract([{ kind: 'contract', access: 'metadata' }, { kind: 'annex', access: 'content' }]), hasContract([])]).toEqual([true, false, false]);
    expect([namedIn(owe('Hosting', '2027-05-13'), true), namedIn(owe('Hosting', '2027-05-13', { off }), false), namedIn(owe('Hosting', '2027-05-13'), false)]).toEqual([true, true, false]);
    // A day first agreed is none of the contract's, whoever reads it.
    expect(namedIn(DATA, true)).toBe(false);
  });
});

describe('the way from what they need to what follows', () => {
  it('names what comes after their part', () => {
    const release = owed('Release', '2027-06-15');
    expect(afterOf(sides([REVIEW, DATA], [owed('Kick-off', '2027-01-17', { kept: true }), ACCEPTED, release]), REVIEW)).toEqual(ACCEPTED);
  });

  it('names nothing that could be waiting for another piece of theirs', () => {
    expect(afterOf(sides([REVIEW, DATA], [owed('Testing complete', '2027-08-03', { needsYou: true })]), REVIEW)).toBeNull();
  });
});

describe('a delivery that waits', () => {
  it('is neither asked of them again nor counted among the days to come', () => {
    const handed = owe('Hosting ready', '2027-03-12', { delivered: { on: null, daysAfter: null, answerBy: null } });
    expect(lead(sides([handed]))).toEqual({ kind: 'clear' });
    expect(lead(sides([handed, DATA]))).toMatchObject({ next: DATA });
    const accepted = owed('Solution design accepted', '2027-03-20', { needsYou: true, delivered: { on: TODAY, daysAfter: 0, answerBy: '2027-03-24' } });
    expect(afterOf(sides([REVIEW], [accepted, owed('Release', '2027-06-15')]), REVIEW)).toBeNull();
    // Put off, it still waits for them: the page says nothing else does.
    expect(lead(sides([], [accepted]))).toEqual({ kind: 'rest' });
    expect(nextDay(sides([], [accepted]), null, TODAY)).toBeNull();
  });
});

it('needs no line of time for the one piece the page is about, unless that line says more', () => {
  const only = (of: Sides, shown: Owe | null = DATA) => onlyOwes(of, shown);
  expect(only(sides([DATA]))).toBe(true);
  // Something else on either side, dated or not, one that is done, or a tile about nothing.
  for (const of of [sides([DATA, REVIEW]), sides([DATA, owe('Kick-off', '2027-01-17', { kept: true })]), sides([DATA], [ACCEPTED]), { ...sides([DATA]), undated: [{ taskId: 'x', name: 'x', mine: true, kept: false }] }]) expect(only(of)).toBe(false);
  expect(only(sides([DATA]), null)).toBe(false);
  // Late, or with a second day the contract holds.
  for (const more of [{ overdue: true }, { otherDue: '2027-05-30' }]) expect(only(sides([{ ...DATA, ...more }]), { ...DATA, ...more })).toBe(false);
});

it('keeps a piece whose day it isn’t told apart, so no date is made up for it', () => {
  const { due: _, ...rest } = DATA;
  const between = { youOwe: [REVIEW, { ...rest, due: null }], youAreOwed: [ACCEPTED] } as Pick<Between, 'youOwe' | 'youAreOwed'>;
  expect(sidesOf(between)).toEqual({ youOwe: [REVIEW], youAreOwed: [ACCEPTED], undated: [{ taskId: DATA.taskId, name: DATA.name, mine: true, kept: false }] });
});

it('offers whoever runs the project first, and nobody of ours who has no part in it or never reads the app', () => {
  const person = (name: string, projectRole: string | null, hasAccount = true) => ({ id: name, name, roleTitle: null, email: null, hasAccount, onProject: true, projectRole });
  const parties = [
    { id: 'us', name: 'Sarab', kind: 'internal', people: [person('Dana', null), person('Hana', 'co_manager'), person('Layla', 'manager'), person('Omar', 'sponsor'), person('Tariq', 'team', false), person('Yousef', 'team')] },
    { id: 'them', name: 'Qamar', kind: 'client', people: [person('Salma', 'client_rep')] },
  ] as Parameters<typeof whoToAsk>[0];
  expect(whoToAsk(parties).map((p) => p.name)).toEqual(['Layla', 'Hana', 'Yousef']);
});
