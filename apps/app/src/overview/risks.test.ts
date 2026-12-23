import { describe, expect, it } from 'vitest';
import { emptyFields, type RegisterKind } from '@almodeer/domain';
import { ar, en, openRisksSentence } from '@almodeer/i18n';
import { mapRisks } from '../registers/compute';
import type { Entry } from '../registers/data';
import { issueLines, todayRisks } from './risks';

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

const TODAY = '2027-03-10';

describe('the risks and issues on the managers’ Today (docs/spaces-and-registers.md section 4)', () => {
  it('lists the three open risks that most need attention, the most serious first, by the register’s own rule', () => {
    const r = todayRisks([
      risk('integration', 3, 3),
      risk('annex', 3, 4, { number: 2, needsAttention: true }),
      risk('testing', 4, 4, { number: 1, needsAttention: true }),
      risk('hosting', 3, 4, { number: 3, needsAttention: true }),
      risk('unowned', 2, 2, { number: 6, owner: null, needsAttention: true }),
      risk('closed', 5, 5, { open: false, status: 'closed', needsAttention: false }),
    ], TODAY);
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
    ], TODAY);
    expect(r.top).toEqual([]);
    expect(r.open.map((e) => e.id)).toEqual(['integration']);
    expect(r.issues).toMatchObject({ total: 2, open: 1, late: 1, unanswered: 0 });
  });

  it('titles the map with every risk on it, and says which list holds no issue', () => {
    const entries = [risk('testing', 4, 4, { needsAttention: true }), risk('integration', 3, 3)];
    const r = todayRisks(entries, TODAY);
    const title = openRisksSentence({ m: en, locale: 'en' }, { total: 2, open: r.open.length, attention: r.attention.length });
    expect(title).toBe('2 risks are open; 1 needs attention.');
    // The title's first number is the map's own count.
    expect(mapRisks(r.open, 5).placed).toHaveLength(2);
    // With nothing in the log, beside the contract's own open issues, each line names its list.
    expect(issueLines(en, 'en', { log: r.issues, contract: 4 })).toEqual({ log: { text: 'The issue log has no open issue.', open: false }, contract: { text: '4 open contract issues', open: true } });
    expect(issueLines(ar, 'ar', { log: r.issues, contract: 0 })).toEqual({ log: { text: 'لا مشكلة مفتوحة في سجل المشكلات.', open: false }, contract: { text: 'لا مسائل مفتوحة في العقد.', open: false } });
    expect(issueLines(en, 'en', { log: { ...r.issues, total: 1, open: 1, late: 1, unanswered: 1 }, contract: undefined })).toEqual({ log: { text: '1 open issue, past its date. No one owns it.', open: true }, contract: null });
  });

  it('reads nothing from an empty register', () => {
    expect(todayRisks([], TODAY)).toMatchObject({ open: [], attention: [], top: [], issues: { total: 0, open: 0, late: 0 } });
  });
});
