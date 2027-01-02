import { describe, expect, it } from 'vitest';
import { commitmentPageWords } from '@almodeer/i18n';
import type { PlanTask } from '../../plan/data';
import type { Commitment, CommitmentsData } from '../data';
import { countOf, isShown, landsLate, listLines, listsOf, listState, piecesOf, standing, type Bit } from './view';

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

const data = (commitments: Commitment[], me = 'layla', told: CommitmentsData['told'] = []) =>
  ({
    today: TODAY,
    myPersonId: me,
    commitments,
    told,
    people: [
      { id: 'layla', name: 'Layla Haddad', partyId: 'us', partyName: 'Sarab Systems', partyKind: 'internal', roleTitle: 'Project manager', hasAccount: true, onProject: true, told: true },
      { id: 'tariq', name: 'Tariq Habib', partyId: 'us', partyName: 'Sarab Systems', partyKind: 'internal', roleTitle: 'Software engineer', hasAccount: false, onProject: true, told: false },
      { id: 'salma', name: 'Salma Rahman', partyId: 'qamar', partyName: 'Qamar Health Cluster', partyKind: 'client', roleTitle: null, hasAccount: true, onProject: true, told: false },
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

describe('whose lists the page shows', () => {
  const of = (sponsor: boolean, me: string, asked: string | null = null) => listsOf(piecesOf(data([commitment('build')], me), [task('build')], manager), { sponsor, managerPersonId: 'layla', asked });

  it('names the reader first, also where they have promised nothing', () => {
    expect(of(false, 'layla')).toEqual({ own: 'layla', who: 'layla', cast: ['layla', 'tariq'] });
    expect(of(false, 'tariq')).toEqual({ own: 'tariq', who: 'tariq', cast: ['tariq'] });
  });

  it("gives a sponsor the project manager's, and whoever asks for somebody else's those", () => {
    expect(of(true, 'salma')).toEqual({ own: 'layla', who: 'layla', cast: ['layla', 'tariq'] });
    expect(of(false, 'layla', 'tariq').who).toBe('tariq');
  });
});

describe('what the page reads of the record', () => {
  const worried = { reasons: ['at_risk'] as Commitment['reasons'], owners: [owner('tariq', { confidence: 'at_risk', checkedOn: '2027-03-01', note: 'We need the hardware.' })] };

  it('gives an owner’s word to the project manager and to its owner, and to nobody else', () => {
    expect(one(worried).word).toMatchObject({ owner: 'Tariq Habib', confidence: 'at_risk', note: 'We need the hardware.' });
    expect(one(worried, {}, { manages: false, dated: false }, 'tariq').word?.confidence).toBe('at_risk');
    expect(one(worried, {}, { manages: false, dated: false }, 'salma').word).toBeNull();
  });

  it('reads the day it is expected from its owner’s word, and from the day that was given to the reader, while that is still to come', () => {
    const word = (expectedOn: string) => ({ owners: [owner('tariq', { confidence: 'will_miss', checkedOn: '2027-03-09', expectedOn })] });
    expect([one(word('2027-04-30')).expected, one(word('2027-03-09')).expected, one({ ...word('2027-04-30'), kept: true }).expected]).toEqual(['2027-04-30', null, null]);
    // Yousef is given the day of what he waits for, and not how sure Tariq is.
    const given = piecesOf(data([commitment('build')], 'yousef', [{ taskId: 'build', expectedOn: '2027-04-30' }]), [task('build')], { manages: false, dated: false }).byId.get('build')!;
    expect(given).toMatchObject({ expected: '2027-04-30', word: null });
  });

  it('tells a sponsor why a piece is at risk by its dates alone', () => {
    const sponsor = { manages: false, dated: true };
    expect(one(worried, {}, sponsor)).toMatchObject({ state: 'open', reason: null, word: null });
    expect(one({ reasons: ['at_risk', 'lands_late'], lateBy: 7 }, {}, sponsor)).toMatchObject({ state: 'risk', reason: null, plannedAfter: 7 });
  });

  it('shows what a party is owed that nobody has yet, and leaves our own company out', () => {
    const { parties, unowned } = piecesOf(data([commitment('review', { owners: [owner('salma')] })]), [task('review'), task('handover', { owedToPartyId: 'qamar', due: '2027-03-01', late: true })], manager);
    expect(unowned.map((p) => p.id)).toEqual(['handover']);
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
  it('says in red how many days after its date the plan has it end, also after another reason', () => {
    const c = one({ due: '2027-04-18', reasons: ['lands_late'], lateBy: 7 });
    expect(read(standing(en, c))).toBe('Due 18 Apr, planned 25 Apr, 7 days late');
    expect(standing(en, c).at(-1)).toMatchObject({ tone: 'late', strong: true });
    expect(listState(en, c)).toMatchObject({ first: { words: 'At risk' }, under: [[{ words: 'Planned 25 Apr' }, {}, { words: '7 days late', tone: 'late' }]] });
    const both = one({ due: '2027-04-18', reasons: ['stuck_today', 'lands_late'], lateBy: 7 }, { expected: '2027-05-30' });
    expect(read(standing(en, both, { brief: true }))).toBe('Its owner is stuck, as of today’s stand-up, lands 30 May, 42 days late');
    // Where it lands has a column of its own in the list.
    expect(listState(en, both)).toMatchObject({ first: { words: 'At risk' }, under: [[{ words: 'Its owner is stuck, as of today’s stand-up' }]] });
  });

  it('says in the list that it is at risk before it says why, and gives its owner’s own words where there are some', () => {
    const under = (facts: Partial<Commitment>) => listState(en, one({ reasons: ['at_risk'], ...facts })).under.map(read);
    expect(under({ owners: [owner('tariq', { confidence: 'at_risk', checkedOn: '2027-03-01', note: 'We need the hardware.' })] })).toEqual(['“We need the hardware.”']);
    expect(under({ owners: [owner('tariq', { confidence: 'at_risk', checkedOn: '2027-03-01' })] })).toEqual(['Its owner says so']);
    expect(listState(en, one({ reasons: ['held_up'], heldUp: true, waitsFor: held.waitsFor }))).toMatchObject({ first: { words: 'At risk' } });
    // A phone's list has no columns, so its row says where that lands too; what isn't at risk stays one line.
    expect(listLines(en, one({ reasons: ['held_up'], heldUp: true, waitsFor: held.waitsFor }, { expected: '2027-05-30' })).map(read)).toEqual(['At risk', 'Waits for Write the design', 'Lands 30 May, 35 days late']);
    expect(listLines(en, one({}, { expected: '2027-05-30' })).map(read)).toEqual(['Due 25 Apr, lands 30 May, 35 days late']);
  });

  const held = { overdue: true, lateBy: 17, reasons: ['overdue', 'held_up'] as Commitment['reasons'], heldUp: true, waitsFor: [{ taskId: 'x', name: 'Write the design' }, { taskId: 'y', name: 'Draw the screens' }] as unknown as Commitment['waitsFor'] };

  it('says how late it is and what it waits for', () => {
    const c = one(held);
    expect(read(standing(en, c))).toBe('17 days late, waits for Write the design and Draw the screens');
    expect(read(standing(en, c, { brief: true }))).toBe('17 days late, waits for Write the design');
    expect(standing(en, c)[0]).toMatchObject({ tone: 'late', strong: true });
    expect(listState(en, c)).toMatchObject({ first: { words: '17 days late', tone: 'late' }, under: [[{ words: 'Waits for Write the design' }]] });
  });

  it('says in the table what else is known of late work: the day its owner gave, how far it is, and their words', () => {
    const said = { owners: [owner('tariq', { confidence: 'will_miss' as const, checkedOn: '2027-03-09', expectedOn: '2027-04-30', note: 'We need the hardware.' })], percentComplete: 60 };
    const plain = (bits: Parameters<typeof read>[0]) => read(bits).replace(/[\u2068\u2069]/g, '');
    expect(listState(en, one({ ...held, ...said })).under.map(plain)).toEqual(['Waits for Write the design', 'Expected on 30 Apr', '60% done', '“We need the hardware.”']);
    expect(listLines(en, one({ ...held, ...said })).map(plain)).toEqual(['17 days late', 'Waits for Write the design', 'Expected on 30 Apr', '60% done', '“We need the hardware.”']);
  });

  it('gives the contract’s own day where that is a day off, of what somebody has and of what nobody has yet', () => {
    const off = { on: '2027-05-15', by: '2027-05-13', holiday: false };
    const dated = { due: '2027-05-13', finish: '2027-05-13' };
    const said = (c: Parameters<typeof standing>[1]) => read(standing(en, c)).replace(/\u00a0/g, ' ');
    expect([said(one({ ...dated, off })), said(one(dated))]).toEqual(['Due 15 May (a Saturday, so by 13 May)', 'Due 13 May']);
    const free = (over: Partial<PlanTask>) => piecesOf(data([]), [task('site', { ...dated, owedToPartyId: 'qamar', ...over })], manager).unowned[0]!;
    expect([said(free({ off })), said(free({ off: null }))]).toEqual(['Due 15 May (a Saturday, so by 13 May)', 'Due 13 May']);
  });

  it('says in red how far past its date it lands, and against each date while the contract gives two', () => {
    const c = one({}, { expected: '2027-05-30' });
    expect(read(standing(en, c))).toBe('Due 25 Apr, lands 30 May, 35 days late');
    expect(standing(en, c, { brief: true })).toEqual(standing(en, c));
    expect(standing(en, c).at(-1)).toMatchObject({ words: '35 days late', tone: 'late', strong: true });
    expect(read(standing(ar, c))).toContain('متأخرة 35 يومًا');
    expect(read(standing(ar, one({ milestone: true }, { expected: '2027-05-30' })))).toContain('متأخر 35 يومًا');
    expect(landsLate(en, one({ otherDue: '2027-05-02' }, { expected: '2027-05-30' }))).toBe('28 or 35 days late');
    // What is late already is said as that, and what lands before its date isn't late.
    expect(landsLate(en, one({ overdue: true, lateBy: 3, reasons: ['overdue'] }, { expected: '2027-05-30' }))).toBeNull();
    expect(read(standing(en, one({}, { expected: '2027-04-20' })))).toBe('Due 25 Apr, lands 20 Apr');
  });

  it('says a day it keeps once, and no day for work that owes none', () => {
    expect(read(standing(en, one({}, { expected: '2027-04-25' })))).toBe('Due 25 Apr');
    expect(read(standing(en, one({ inProgressSince: '2027-03-01' }, { status: 'in_progress' })))).toBe('Under way');
  });
});
