/** The scorer, on hand-written readings (test fixtures, not model output). */
import { describe, expect, it } from 'vitest';
import type { VerifiedFinding, VerifiedItem } from '@almodeer/ai';
import { fieldScore, resolveCites, scoreContract, shortfalls, summarise, textScore, type ScoredPassage, type Thresholds } from './score';
import type { ExpectedFinding, ExpectedItem } from './types';

const passages: ScoredPassage[] = [
  { id: 'p1', clauseRef: '2.2', text: 'The Provider shall deliver a migration plan within ten (10) business days of the start date.' },
  { id: 'p2', clauseRef: '4.1', text: 'The hosted environment shall be available 99.9% of each calendar month.' },
  { id: 'p3', clauseRef: 'A.1', text: 'Availability target: 99.5% per calendar month.' },
  { id: 'p4', clauseRef: null, text: 'This Agreement is made on 4 March 2027.' },
  { id: 'p5', clauseRef: '٢-١', text: 'يلتزم المقاول بتسليم خطة العمل خلال عشرة أيام.' },
];

const cite = (passageId: string) => ({ passageId, documentId: 'd', quote: 'x', start: 0, end: 1 });
const item = (kind: VerifiedItem['kind'], fields: Record<string, unknown>, at: string[]) => ({ kind, fields, citations: at.map(cite), needsConfirmation: null }) as unknown as VerifiedItem;

describe('matching fields', () => {
  it('compares texts by the words that carry meaning, in English and Arabic', () => {
    expect(textScore('Migration plan', 'The migration plan document')).toBe(1);
    expect(textScore('Migration plan', 'Monthly service report')).toBe(0);
    expect(textScore('خطة العمل', 'تسليم خطة عمل المشروع')).toBe(1);
  });

  it('numbers, dates and codes must agree exactly; a null means none may be given', () => {
    expect(fieldScore({ amount: 120000, currency: 'SAR' }, { amount: 120000, currency: 'sar', trigger: 'x' })).toBe(1);
    expect(fieldScore({ amount: 120000 }, { amount: 12000 })).toBe(0);
    expect(fieldScore({ dueDate: '2027-06-30' }, { dueDate: '2027-06-29' })).toBe(0);
    expect(fieldScore({ dueDate: null }, { dueDate: '2027-06-29' })).toBe(0);
    expect(fieldScore({ owedBy: 'client' }, { owedBy: 'supplier' })).toBe(0);
  });

  it('finds passages by clause reference or by a phrase', () => {
    expect(resolveCites(['2.2', '~made on 4 March'], passages)).toEqual(new Set(['p1', 'p4']));
    expect(resolveCites(['٢-١'], passages)).toEqual(new Set(['p5']));
  });
});

describe('scoring a contract', () => {
  const expected: { items: ExpectedItem[]; findings: ExpectedFinding[] } = {
    items: [
      { kind: 'deliverable', fields: { title: 'Migration plan', dueDate: null }, cites: ['2.2'] },
      { kind: 'acceptance_criterion', fields: { criterion: 'Availability of 99.9% each month' }, cites: ['4.1'] },
      { kind: 'milestone', fields: { title: 'Agreement signed' }, cites: ['~made on 4 March'], optional: true },
    ],
    findings: [
      { kind: 'contradiction', cites: ['4.1', 'A.1'], about: 'availability' },
      { kind: 'gap', cites: ['2.2'], about: 'acceptance of the plan' },
    ],
  };

  it('counts matches, misses, extras, citations on the wrong passage and rejected items', () => {
    const score = scoreContract(
      expected,
      {
        items: [
          item('deliverable', { title: 'The migration plan', description: null, dueDate: null, dueRule: 'within ten business days' }, ['p1']),
          item('acceptance_criterion', { deliverable: null, criterion: 'Availability 99.9% of each calendar month', measurable: true }, ['p3']),
          item('milestone', { title: 'Agreement signed', date: '2027-03-04', dateRule: null }, ['p4']),
          item('scope', { statement: 'Hosting', boundary: 'included' }, ['p2']),
        ],
        findings: [{ kind: 'contradiction', severity: 'high', title: 't', explanation: 'e', citations: [cite('p2'), cite('p3')] }] as VerifiedFinding[],
        rejected: [
          { subject: 'penalty', reason: 'quote_not_found', raw: {} },
          { subject: 'citation', reason: 'quote_too_short', raw: {} },
        ],
      },
      passages,
    );
    expect(score.kinds.deliverable).toEqual({ expected: 1, found: 1, matched: 1 });
    expect(score.kinds.acceptance_criterion).toEqual({ expected: 1, found: 1, matched: 1 });
    // The optional milestone is neither expected nor counted as extra.
    expect(score.kinds.milestone).toEqual({ expected: 0, found: 0, matched: 0 });
    expect(score.kinds.scope).toEqual({ expected: 0, found: 1, matched: 0 });
    expect(score.citedCorrectly).toBe(1);
    expect(score.rejectedItems).toBe(1);
    expect(score.findings).toEqual({ expected: 2, matched: 1, found: 1 });
    expect(score.missedFindings).toEqual(['acceptance of the plan']);

    const summary = summarise([score]);
    expect(summary.precision).toBeCloseTo(2 / 3);
    expect(summary.recall).toBe(1);
    expect(summary.citationAccuracy).toBeCloseTo(1 / 3);
    expect(summary.findingRecall).toBe(0.5);
  });

  it('a contradiction found on one passage only does not count', () => {
    const score = scoreContract(
      { items: [], findings: [expected.findings[0]!] },
      { items: [], findings: [{ kind: 'contradiction', severity: 'high', title: 't', explanation: 'e', citations: [cite('p2')] }] as VerifiedFinding[], rejected: [] },
      passages,
    );
    expect(score.findings.matched).toBe(0);
  });

  it('reports each shortfall against the thresholds and the baseline', () => {
    const t: Thresholds = { precision: 0.85, recall: 0.8, citationAccuracy: 0.95, findingRecall: 0.6, kindRecall: 0.6, minExpectedForKind: 1 };
    const score = summarise([]);
    expect(shortfalls(score, t)).toEqual([]);
    const worse = { ...score, precision: 0.8 };
    expect(shortfalls(worse, t, score)).toEqual(['precision 0.800 is below the threshold 0.850', 'precision fell from 1.000 to 0.800']);
  });
});
