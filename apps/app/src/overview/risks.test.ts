import { describe, expect, it } from 'vitest';
import { emptyFields, type RegisterKind } from '@almodeer/domain';
import type { Entry } from '../registers/data';
import { todayRisks } from './risks';

const owner = { id: 'p-yousef', name: 'Yousef Karim', onProject: true };

/** An entry as the server returns it, confirmed, with only what a test names set. */
function entry(over: Partial<Entry> & { kind: RegisterKind; id: string }): Entry {
  return {
    number: 1,
    label: null,
    title: over.id,
    description: null,
    owner,
    named: [],
    status: 'open',
    open: true,
    raisedOn: '2027-03-01',
    reviewOn: null,
    lastReviewedOn: null,
    closedOn: null,
    note: null,
    fields: emptyFields(over.kind),
    refs: [],
    state: 'confirmed',
    origin: 'manager',
    why: null,
    sharing: 'internal',
    version: 1,
    dueOn: null,
    pastItsDate: false,
    needsAttention: over.kind === 'risk' ? false : null,
    canSetStatus: false,
    ...over,
  } as Entry;
}

const risk = (id: string, likelihood: number, impact: number, over: Partial<Entry> = {}) =>
  entry({ id, kind: 'risk', fields: { ...emptyFields('risk'), likelihood, impact, response: 'A response.' } as Entry['fields'], ...over });

describe('the risks and issues on the managers’ Today (docs/spaces-and-registers.md section 4)', () => {
  it('lists the three open risks that most need attention, the most serious first, by the register’s own rule', () => {
    const r = todayRisks([
      risk('integration', 3, 3),
      risk('annex', 3, 4, { number: 2, needsAttention: true }),
      risk('testing', 4, 4, { number: 1, needsAttention: true }),
      risk('hosting', 3, 4, { number: 3, needsAttention: true }),
      risk('unowned', 2, 2, { number: 6, owner: null, needsAttention: true }),
      risk('closed', 5, 5, { open: false, status: 'closed', needsAttention: false }),
    ]);
    expect(r.top.map((e) => e.id)).toEqual(['testing', 'annex', 'hosting']);
    expect(r.attention.map((e) => e.id)).toEqual(['testing', 'annex', 'hosting', 'unowned']);
    expect(r.open.map((e) => e.id)).toEqual(['testing', 'annex', 'hosting', 'unowned', 'integration']);
  });

  it('lists no risk when none needs attention, and counts the issue log’s open issues and those past their date', () => {
    const r = todayRisks([
      risk('integration', 3, 3),
      entry({ id: 'booking', kind: 'issue', pastItsDate: true }),
      entry({ id: 'resolved', kind: 'issue', open: false, status: 'resolved' }),
      entry({ id: 'interface', kind: 'dependency' }),
    ]);
    expect(r.top).toEqual([]);
    expect(r.open.map((e) => e.id)).toEqual(['integration']);
    expect(r.issues).toEqual({ open: 1, late: 1 });
  });

  it('reads nothing from an empty register', () => {
    expect(todayRisks([])).toEqual({ open: [], attention: [], top: [], issues: { open: 0, late: 0 } });
  });
});
