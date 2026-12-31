import { describe, expect, it } from 'vitest';
import type { Matter } from '@almodeer/domain';
import { afterOf, askedOf, onlyOwes, partyLead, sidesOf, whoToAsk, type Between, type Owe, type Owed, type Sides } from './party';

const TODAY = '2027-03-10';
const owe = (name: string, due: string, more: Partial<Owe> = {}): Owe => ({ taskId: name, name, due, agreed: false, otherDue: null, kept: false, doneOn: null, overdue: false, waitsToStart: false, needs: 0, heldUpBy: [], freed: null, percentComplete: 0, version: 1, owners: [], ...more });
const owed = (name: string, due: string, more: Partial<Owed> = {}): Owed => ({ taskId: name, name, due, agreed: false, otherDue: null, kept: false, doneOn: null, needsYou: false, ...more });
const sides = (youOwe: Owe[], youAreOwed: Owed[] = []): Sides => ({ youOwe, youAreOwed, undated: [] });

const REVIEW = owe('Client review of the design', '2027-02-28', { agreed: true, waitsToStart: true, needs: 2 });
const DATA = owe('Anonymised test data', '2027-05-23', { agreed: true });
const ACCEPTED = owed('Solution design accepted', '2027-03-07', { needsYou: true });
const answer = { kind: 'answer', key: 'answer:1', parts: ['answer:1:1'], state: 'open', on: '2027-04-01', delivery: { id: '1', taskId: 't', taskName: 'Solution design accepted', round: 1, deliveredOn: '2027-03-18', reviewDue: '2027-04-01', version: 1, things: ['Solution design document'], reviewDays: 10, silenceAccepts: true } } as Matter;
const lead = (of: Sides, matters: Matter[] = [], settled = false) => partyLead(of, TODAY, matters, () => settled);

describe('what a guest’s page leads with', () => {
  it('puts a delivery that waits for their answer before anything they owe, and lets go of it once it is answered', () => {
    expect(lead(sides([REVIEW, DATA]), [answer])).toEqual({ kind: 'answer', n: 1 });
    expect(lead(sides([REVIEW, DATA]), [answer], true).kind).toBe('ours');
  });

  it('says their own work is late, and never that ours is', () => {
    const late = owe('Hosting ready', '2027-03-01', { overdue: true });
    const own = { kind: 'own', key: `own:${late.taskId}`, state: 'late', on: late.due, parts: [], commitment: { taskId: late.taskId }, askedBy: null, askedOn: null } as unknown as Matter;
    expect(lead(sides([late, DATA]), [own])).toEqual({ kind: 'past', late: [late] });
    const said = { ...late, owners: [{ personId: 'p', confidence: null, checkedOn: TODAY, expectedOn: '2027-03-15' }] } as unknown as Owe;
    expect(lead(sides([said, DATA])).kind).toBe('past');
    // Put off, it lets the next date lead, and is never passed over as if nothing were left.
    expect(lead(sides([late, DATA]))).toMatchObject({ kind: 'next', next: DATA });
    expect(lead(sides([late]))).toEqual({ kind: 'rest' });
    // Both of the pieces that go before the review are late, and so is what comes after it: the page says it waits.
    expect(lead(sides([REVIEW, DATA], [ACCEPTED]))).toEqual({ kind: 'ours', next: REVIEW });
  });

  it('leads with a date that is far off, whether or not something comes before it', () => {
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

  it('asks about their late work and what they were asked about, once each and in the order they need it', () => {
    const about = (kind: 'own' | 'asked', p: Owe) => ({ kind, key: `own:${p.taskId}`, parts: [], state: 'open', on: p.due }) as unknown as Matter;
    const other = { kind: 'answer', key: 'answer:d1', parts: [], state: 'open', on: null } as unknown as Matter;
    expect(askedOf(sides([REVIEW, DATA]), [about('asked', DATA), other, about('own', REVIEW)])).toEqual([DATA, REVIEW]);
    expect(askedOf(sides([REVIEW]), [about('asked', DATA), other])).toEqual([]);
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
    expect(lead(sides([], [accepted]), [answer], true)).toEqual({ kind: 'clear' });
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
