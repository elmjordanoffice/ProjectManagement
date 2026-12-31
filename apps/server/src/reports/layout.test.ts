import { describe, expect, it } from 'vitest';
import type { ReportContent } from './content';
import { asSentence, layoutReport, own, withoutLeftOut } from './layout';

describe('a record’s name before what is said of it', () => {
  it('ends as a sentence whether or not whoever wrote it ended it', () => {
    expect(asSentence('Annex A is missing')).toBe('Annex A is missing.');
    expect(asSentence('Annex A is missing.')).toBe('Annex A is missing.');
    expect(asSentence('هل وصل الملحق؟')).toBe('هل وصل الملحق؟');
    expect(asSentence(own('ar', 'Annex A is missing.'))).toBe('\u2068Annex A is missing.\u2069');
    expect(asSentence(own('ar', 'Annex A is missing'))).toBe('\u2068Annex A is missing.\u2069');
  });
});

describe('a closure report for the sponsor', () => {
  const content = {
    reportKind: 'milestone_closure',
    audience: 'sponsor',
    language: 'both',
    period: { from: '2026-12-01', to: '2027-03-10' },
    composedOn: '2027-03-10',
    figures: {},
    words: {},
    includedOnPurpose: [],
    blocks: [
      {
        key: 'lessons',
        rows: [
          { id: 'l1', name: 'Hosting approval took seven weeks', figures: {}, tags: ['open'], nextTime: 'Ask for it in the first week' },
          { id: 'l2', name: 'Arabic test scripts came late.', figures: {}, tags: ['open'] },
        ],
      },
      { key: 'budget', case: 'no_lines', currency: 'SAR', digits: 2, figures: {} },
    ],
  } as unknown as ReportContent;

  it('gives each lesson with what to do next time, and leaves out a budget that nobody entered', () => {
    for (const locale of ['en', 'ar'] as const) {
      const laid = layoutReport(content, { locale, title: 'Closure report' });
      const plain = laid.blocks[0]!.lines.map((l) => l.text.replace(/[\u2068\u2069]/g, ''));
      expect(plain).toEqual(['Hosting approval took seven weeks. Ask for it in the first week.', 'Arabic test scripts came late.']);
      expect(withoutLeftOut(laid).blocks.map((b) => b.key)).toEqual(['lessons']);
    }
  });
});
