/**
 * Whether the words over a report say that its lines have changed since: of a draft alone. What was approved or sent keeps its words,
 * and is never said to have changed because the app has come to write a sum or a word in another way.
 */
import { describe, expect, it } from 'vitest';
import type { ContentFigure, ReportContent, Words } from './content';
import { deputyLines, layoutReport, withoutLeftOut } from './layout';
import { wordsView } from './wordsView';

const amount = (minor: string): ContentFigure => ({ value: minor, edited: false, unit: 'amount', from: { measure: 'budget_summary' }, computedValue: minor, editedBy: null });

/** Deputy's words as it drafted them, with the sums as the app wrote them that day. */
const drafted = (linesKey: string | null): Words => ({
  summary: { text: 'SAR 406,500.00 is spent.', refs: ['E1'], origin: 'deputy', by: null },
  points: [],
  slides: [],
  kept: 1,
  dropped: 0,
  handWritten: false,
  linesKey,
});

const report = (spent: string, linesKey: string | null): ReportContent => ({
  kind: 'report',
  reportKind: 'monthly',
  audience: 'sponsor',
  language: 'both',
  period: { from: '2027-02-10', to: '2027-03-10' },
  date: '2027-03-10',
  composedOn: '2027-03-10',
  milestoneTaskId: null,
  blocks: [{ key: 'budget', case: 'too_early', currency: 'SAR', digits: 2, figures: { total: 'budget.total', spent: 'budget.spent', workDone: 'budget.work' } }],
  figures: { 'budget.total': amount('360000000'), 'budget.spent': amount(spent), 'budget.work': amount('37440000') },
  entries: [],
  includedOnPurpose: [],
  removed: [],
  words: { en: drafted(linesKey), ar: drafted(linesKey) },
});

const laidOf = (content: ReportContent) => (['en', 'ar'] as const).map((locale) => layoutReport(content, { locale, title: 'Monthly report' }));
/** The fingerprint of lines that wrote the same sums in another way. */
const EARLIER = 'f'.repeat(64);

describe('the words over a report', () => {
  it('say of a draft that its lines have changed since, once a figure is another', () => {
    const key = deputyLines(report('40650000', null), laidOf(report('40650000', null))[0]!).key;
    const same = report('40650000', key);
    expect(wordsView(same, laidOf(same), { draft: true }).en?.stale).toBe(false);
    const other = report('50650000', key);
    expect(wordsView(other, laidOf(other), { draft: true }).en?.stale).toBe(true);
  });

  it('say so of nothing that was approved or sent, and keep the words as they were', () => {
    const approved = report('40650000', EARLIER);
    for (const outside of [false, true]) {
      const shown = wordsView(approved, laidOf(approved).map(withoutLeftOut), { draft: false, outside });
      expect([shown.en?.stale, shown.ar?.stale]).toEqual([false, false]);
      expect(shown.en?.summary?.text).toBe('SAR 406,500.00 is spent.');
    }
  });
});
