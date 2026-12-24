import { describe, expect, it } from 'vitest';
import { commitmentPageWords } from '@almodeer/i18n';
import type { PlanTask } from '../../plan/data';
import type { Commitment, CommitmentsData } from '../data';
import { counted, countOf, isShown, listState, piecesOf, standing, type Bit } from './view';

const TODAY = '2027-03-10';
const owner = (personId: string, said: Partial<Commitment['owners'][number]> = {}) => ({ personId, confidence: null, checkedOn: null, note: null, expectedOn: null, stale: false, recordedBy: null, ...said }) as Commitment['owners'][number];
const commitment = (taskId: string, facts: Partial<Commitment> = {}) =>
  ({
    taskId,
    name: taskId,
    row: 1,
    milestone: false,
    start: '2027-03-15',
    finish: '2027-04-25',
    due: '2027-04-25',
    otherDue: null,
    inProgressSince: null,
    percentComplete: 0,
    kept: false,
    doneOn: null,
    overdue: false,
    lateBy: 0,
    heldUp: false,
    reasons: [],
    owners: [owner('tariq')],
    waitsFor: [],
    waitsOn: [],
    waitedOnBy: [],
    downstream: 0,
    owedToPartyId: null,
    ...facts,
  }) as unknown as Commitment;
const task = (id: string, facts: Partial<PlanTask> = {}) => ({ id, row: 1, name: id, summary: false, milestone: false, status: 'not_started', expected: null, due: null, deadlines: [], owedToPartyId: null, late: false, start: '2027-03-15', finish: '2027-04-25', doneOn: null, percentComplete: 0, assignees: [], ...facts }) as unknown as PlanTask;

const data = (commitments: Commitment[], me = 'layla') =>
  ({
    today: TODAY,
    myPersonId: me,
    commitments,
    people: [
      { id: 'layla', name: 'Layla Haddad', partyId: 'us', partyName: 'Sarab Systems', partyKind: 'internal', roleTitle: 'Project manager', hasAccount: true, onProject: true },
      { id: 'tariq', name: 'Tariq Habib', partyId: 'us', partyName: 'Sarab Systems', partyKind: 'internal', roleTitle: 'Software engineer', hasAccount: false, onProject: true },
      { id: 'salma', name: 'Salma Rahman', partyId: 'qamar', partyName: 'Qamar Health Cluster', partyKind: 'client', roleTitle: null, hasAccount: true, onProject: true },
    ],
    parties: [
      { id: 'us', name: 'Sarab Systems', kind: 'internal' },
      { id: 'qamar', name: 'Qamar Health Cluster', kind: 'client' },
    ],
  }) as unknown as CommitmentsData;

const manager = { manages: true, dated: false };
const en = commitmentPageWords('en', TODAY);
const ar = commitmentPageWords('ar', TODAY);
const read = (bits: readonly Bit[]) => bits.map((bit) => bit.words).join('');
const one = (facts: Partial<Commitment>, plan: Partial<PlanTask> = {}, reader = manager, me = 'layla') => piecesOf(data([commitment('build', facts)], me), [task('build', plan)], reader).byId.get('build')!;

describe('what the page reads of the record', () => {
  const worried = { reasons: ['at_risk'] as Commitment['reasons'], owners: [owner('tariq', { confidence: 'at_risk', checkedOn: '2027-03-01', note: 'We need the hardware.' })] };

  it('gives an owner’s word to the project manager and to its owner, and to nobody else', () => {
    expect(one(worried).word).toMatchObject({ owner: 'Tariq Habib', confidence: 'at_risk', note: 'We need the hardware.' });
    expect(one(worried, {}, { manages: false, dated: false }, 'tariq').word?.confidence).toBe('at_risk');
    expect(one(worried, {}, { manages: false, dated: false }, 'salma').word).toBeNull();
  });

  it('tells a sponsor why a piece is at risk by its dates alone', () => {
    const sponsor = { manages: false, dated: true };
    expect(one(worried, {}, sponsor)).toMatchObject({ state: 'open', reason: null, word: null });
    expect(one({ reasons: ['at_risk', 'lands_late'], lateBy: 7 }, {}, sponsor)).toMatchObject({ state: 'risk', reason: null, plannedAfter: 7 });
  });

  it('shows what a party is owed that nobody has yet, and leaves our own company out', () => {
    const { parties } = piecesOf(data([commitment('review', { owners: [owner('salma')] })]), [task('review'), task('handover', { owedToPartyId: 'qamar', due: '2027-03-01', late: true })], manager);
    expect(parties.map((p) => p.id)).toEqual(['qamar']);
    expect(parties[0]!.they.map((p) => p.id)).toEqual(['review']);
    expect(parties[0]!.we[0]).toMatchObject({ id: 'handover', owners: [], state: 'late', lateBy: 9 });
  });

  it('counts what is open, late and at risk, and finds the same ones by the list’s words', () => {
    const { all } = piecesOf(data([commitment('a', { overdue: true, lateBy: 3, reasons: ['overdue'] }), commitment('b', { reasons: ['stuck_today'] }), commitment('c'), commitment('d', { kept: true })]), [], manager);
    expect(countOf(all)).toEqual({ open: 3, late: 1, risk: 1 });
    expect((['all', 'late', 'risk', 'open', 'kept'] as const).map((show) => all.filter((c) => isShown(c, show)).map((c) => c.id).join(''))).toEqual(['abcd', 'a', 'b', 'c', 'd']);
  });
});

describe('a milestone delivered and waiting for its party', () => {
  const m2 = { milestone: true, owedToPartyId: 'qamar', due: '2027-03-07', delivered: { on: '2027-03-09', daysAfter: 2, to: 'party' as const } };

  it('is open and on track, in a group of its own, and says the day and whom it waits for', () => {
    const c = one(m2);
    expect(c).toMatchObject({ state: 'open', group: 'delivered', lateBy: 0, lands: null, reason: null, word: null });
    expect(countOf([c])).toEqual({ open: 1, late: 0, risk: 0 });
    expect(['all', 'delivered', 'open', 'late'].map((show) => isShown(c, show as 'all'))).toEqual([true, true, false, false]);
    const said = 'Delivered on 9 Mar, 2 days after its date, waiting for Qamar Health Cluster';
    expect([read(standing(en, c)), read(standing(en, c, { brief: true })), listState(en, c).first.words].map((x) => x.replace(/[\u2068\u2069]/g, '').replace(/\u00a0/g, ' '))).toEqual([said, said, said]);
    expect(standing(en, c)[0]!.tone).toBeUndefined();
  });

  it('is what the next piece waits for by its party’s answer', () => {
    const c = one({ waitsToStart: true, waitsFor: [{ taskId: 'm2', name: 'Solution design accepted', owners: ['layla'], delivered: { on: '2027-03-09', daysAfter: 2, to: 'client' } }] as unknown as Commitment['waitsFor'] });
    expect(listState(en, c).first.words).toBe('Waits for the client’s answer on Solution design accepted');
  });

  it('is told so where nobody on our side has it', () => {
    const { parties } = piecesOf(data([]), [task('handover', { owedToPartyId: 'qamar', milestone: true, due: '2027-03-01', delivered: { on: '2027-03-01', daysAfter: 0, to: 'party' } })], manager);
    expect(parties[0]!.we[0]).toMatchObject({ group: 'delivered', state: 'open', delivered: { on: '2027-03-01', party: 'Qamar Health Cluster' } });
  });
});

describe('how a piece stands, in words', () => {
  it('opens with a capital where the plan has it end after its date and nothing else is said', () => {
    const c = one({ due: '2027-04-18', reasons: ['lands_late'], lateBy: 7 });
    expect(read(standing(en, c))).toBe('Planned 7 days after its date');
  });

  const held = { overdue: true, lateBy: 17, reasons: ['overdue', 'held_up'] as Commitment['reasons'], heldUp: true, waitsFor: [{ taskId: 'x', name: 'Write the design' }, { taskId: 'y', name: 'Draw the screens' }] as unknown as Commitment['waitsFor'] };

  it('says how late it is and what it waits for', () => {
    const c = one(held);
    expect(read(standing(en, c))).toBe('17 days late, waits for Write the design and Draw the screens');
    expect(read(standing(en, c, { brief: true }))).toBe('17 days late, waits for Write the design');
    expect(standing(en, c)[0]).toMatchObject({ tone: 'late', strong: true });
    expect(listState(en, c)).toMatchObject({ first: { words: '17 days late', tone: 'late' }, under: 'waits for Write the design' });
  });

  it('never says when it lands without what that rests on', () => {
    const c = one({}, { expected: '2027-05-30' });
    expect(read(standing(en, c, { ownLine: true }))).toBe('Due 25 Apr, lands 30 May\nif the rest goes to plan');
    expect(read(standing(en, c, { brief: true }))).toBe('Due 25 Apr, lands 30 May');
    expect(read(standing(ar, c, { ownLine: true }))).toContain('إن سار الباقي حسب الخطة');
  });

  it('says a day it keeps once, and no day for work that owes none', () => {
    expect(read(standing(en, one({}, { expected: '2027-04-25' })))).toBe('Due 25 Apr');
    expect(read(standing(en, one({ inProgressSince: '2027-03-01' }, { status: 'in_progress' })))).toBe('Under way');
  });

  it('gives the number in a count its weight, in both languages', () => {
    expect(counted(en.behindIt(19))).toEqual([{ words: '19', strong: true }, { words: ' wait behind it' }]);
    expect(counted(ar.behindIt(19)).find((bit) => bit.strong)?.words).toBe('19');
    expect(counted('Nothing waits')).toEqual([{ words: 'Nothing waits' }]);
  });
});
