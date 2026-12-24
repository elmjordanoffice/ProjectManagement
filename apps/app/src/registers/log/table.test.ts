import { describe, expect, it } from 'vitest';
import { emptyFields, type RegisterKind } from '@almodeer/domain';
import type { Entry } from '../data';
import { contractDuties } from './duties';
import { filtersFrom, kept, onMap, stateOrder, tableOf, tableShowFrom, type FilterId } from './table';

const TODAY = '2027-03-10';
const yousef = { id: 'yousef', name: 'Yousef Karim', onProject: true };

function entry(id: string, kind: RegisterKind, over: Partial<Entry> = {}, fields: Record<string, unknown> = {}): Entry {
  return {
    id, kind, number: Number(id.slice(1)), label: id, title: id, description: null, owner: yousef, named: [], verifier: kind === 'assumption' ? yousef : null, onPerson: null,
    status: 'open', open: true, raisedOn: '2027-03-01', reviewOn: null, lastReviewedOn: null, closedOn: null, note: null, fields: { ...emptyFields(kind), ...fields }, refs: [],
    state: 'confirmed', origin: 'manager', why: null, sharing: 'internal', version: 1, tags: [], scope: 'project', dueOn: null, pastItsDate: false, asksIfHeld: false, needsAttention: null, canSetStatus: true, ...over,
  } as Entry;
}

const hosting = entry('R3', 'risk', { needsAttention: true, title: 'Hosting is not approved' }, { likelihood: 3, impact: 4, response: 'Ask for it now.' });
const slips = entry('R1', 'risk', { needsAttention: false }, { likelihood: 3, impact: 3, response: 'Stubs.' });
const carried = entry('R4', 'risk', { needsAttention: false }, { likelihood: 'high', impact: 'medium' });
const unrated = entry('R5', 'risk', { needsAttention: false });
const over = entry('R2', 'risk', { open: false, status: 'closed', needsAttention: false }, { likelihood: 1, impact: 1 });
const sponsor = entry('A1', 'assumption', { dueOn: '2027-01-10', pastItsDate: true, verifier: null, owner: null });
const access = entry('A2', 'assumption', { dueOn: '2027-03-01', pastItsDate: true });
const approval = entry('D1', 'dependency', { dueOn: '2027-03-15', owner: null });
const draft = entry('I0', 'issue', { state: 'draft', number: null, label: null });
const all = [hosting, slips, over, sponsor, access, approval];
const ids = (of: readonly Entry[]) => of.map((e) => e.id);
const left = (on: FilterId[], find = '') => ids(kept(all, new Set(on), find, (e) => [e.title, e.label ?? '']));

describe('the log’s full table', () => {
  it('opens on the kind the list was showing, and on everything where it held two', () => {
    expect(['risks', 'assumptions', 'relied', 'dependency', 'confirm', undefined].map(tableShowFrom)).toEqual(['risk', 'assumption', 'all', 'dependency', 'confirm', 'all']);
  });

  it('turns on the filters an address names, and no other', () => {
    expect([undefined, 'past', 'closed,past', 'late,owner'].map((by) => [...filtersFrom(by)])).toEqual([[], ['past'], ['past', 'closed'], ['owner']]);
  });

  it('leaves what every filter and the words looked for leave', () => {
    expect(left([])).toEqual(['R3', 'R1', 'A1', 'A2', 'D1']);
    expect(left(['closed'])).toEqual(['R3', 'R1', 'R2', 'A1', 'A2', 'D1']);
    expect(left(['past'])).toEqual(['A1', 'A2']);
    expect(left(['past', 'owner'])).toEqual(['A1']);
    expect(left([], ' HOSTING ')).toEqual(['R3']);
  });

  it('groups the rows by kind in their own order, and counts drafts apart', () => {
    const rows = kept(all, new Set(), '', () => []);
    const table = tableOf('all', rows, [draft]);
    expect(table.groups.map((g) => [g.id, ...ids(g.entries)])).toEqual([['confirm', 'I0'], ['risk', 'R1', 'R3'], ['assumption', 'A1', 'A2'], ['dependency', 'D1']]);
    expect(table.counts).toEqual({ all: 5, risk: 2, assumption: 2, issue: 0, dependency: 1, confirm: 1 });
    expect(tableOf('issue', rows, [draft]).groups.map((g) => g.id)).toEqual(['confirm']);
    expect(tableOf('confirm', rows, [draft]).groups.map((g) => g.id)).toEqual(['confirm']);
    expect(tableOf('risk', rows, [draft]).groups.map((g) => g.id)).toEqual(['risk']);
  });

  it('puts what is latest first, then what needs attention, what is open and what is closed', () => {
    expect(ids([over, slips, hosting, access, sponsor].sort((a, b) => stateOrder(a, TODAY) - stateOrder(b, TODAY)))).toEqual(['A1', 'A2', 'R3', 'R1', 'R2']);
  });
});

describe('the risk map', () => {
  it('places the open risks rated on five points, and keeps the others apart', () => {
    const map = onMap({ entries: [...all, carried, unrated] });
    expect(map.placed.map((p) => [p.e.id, p.likelihood, p.impact])).toEqual([['R3', 3, 4], ['R1', 3, 3]]);
    expect([ids(map.three), ids(map.unrated)]).toEqual([['R4'], ['R5']]);
  });
});

describe('what the contract has others owe us', () => {
  const row = (label: string, owedBy: string, on: string | null, mark: { status: string } | null = null) => ({ label, owedBy, rule: { id: label }, fact: null, occurrence: on ? { on, mark } : null }) as unknown as Parameters<typeof contractDuties>[0][number];

  it('names each once with its next date, in date order, and says late only of a day that passed with nothing recorded', () => {
    const rows = [row('Test data', 'client', null), row('Name a sponsor', 'client', '2027-01-10', { status: 'done' }), row('Design handover', 'us', '2027-03-01'), row('Environment', 'other', '2027-05-13'), row('Access', 'client', '2027-03-01'), row('Access', 'client', '2027-04-01')];
    expect(contractDuties(rows, TODAY).map((d) => [d.label, d.on, d.mark])).toEqual([['Name a sponsor', '2027-01-10', 'done'], ['Access', '2027-03-01', 'late'], ['Environment', '2027-05-13', null], ['Test data', null, null]]);
  });
});
