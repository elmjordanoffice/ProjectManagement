/**
 * A report's frozen content as its files and live link page lay it out (document.ts): Deputy drafts
 * a report's points in each language on its own, so the two lists can differ in length, and each
 * language shows the points it holds.
 */
import { describe, expect, it } from 'vitest';
import { FrozenReportContent } from '@almodeer/domain';
import { reportDocument, ReportWordsMissing, type ReportFacts } from './document';

const facts: ReportFacts = {
  kind: 'client_progress',
  audience: 'client',
  language: 'both',
  title: 'Progress report 1',
  periodFrom: '2027-02-25',
  periodTo: '2027-03-10',
  dated: '2027-03-11',
  preparedBy: 'Layla Haddad',
  approvedBy: 'Layla Haddad',
  approvedOn: '2027-03-10',
  corrected: null,
  names: { organisation: 'Sarab Systems', project: 'Qamar patient portal', code: 'QPP', client: 'Qamar Health Cluster', manager: 'Layla Haddad', sponsor: 'Omar Saleh' },
};

const content = (items: { en?: string; ar?: string }[]) =>
  FrozenReportContent.parse({
    kind: 'report',
    title: { en: 'Progress report 1', ar: 'تقرير التقدّم 1' },
    blocks: [
      {
        key: 'summary',
        heading: { en: 'Summary', ar: 'الملخص' },
        parts: [
          { type: 'paragraph', text: { en: 'The design is with Qamar for review.', ar: 'التصميم لدى قمر للمراجعة.' }, field: 'summary' },
          { type: 'list', items },
        ],
      },
    ],
    figures: {},
    entries: [],
    includedOnPurpose: [],
  });

const listsOf = (doc: ReturnType<typeof reportDocument>) => doc.versions.map((v) => v.blocks.flatMap((b) => (b.type === 'list' ? [b.items] : [])));

describe('points drafted in each language on its own', () => {
  it('shows each language the points it holds, side by side and alone', () => {
    const points = content([
      { en: 'Project kick-off was completed on 17 January 2027.', ar: 'أُنجز انطلاق المشروع في 17 يناير 2027.' },
      { en: 'Solution design accepted was due on 7 March 2027 and is not yet accepted.' },
    ]);
    expect(listsOf(reportDocument(points, facts, 'both', null))).toEqual([
      [['Project kick-off was completed on 17 January 2027.', 'Solution design accepted was due on 7 March 2027 and is not yet accepted.']],
      [['أُنجز انطلاق المشروع في 17 يناير 2027.']],
    ]);
    expect(listsOf(reportDocument(points, facts, 'ar', null))).toEqual([[['أُنجز انطلاق المشروع في 17 يناير 2027.']]]);
  });

  it('draws no list in a language that holds none of its points', () => {
    const doc = reportDocument(content([{ en: 'Section 5 waits for the interface specification.' }]), facts, 'both', null);
    expect(listsOf(doc)).toEqual([[['Section 5 waits for the interface specification.']], []]);
  });

  it('writes the sums of a report as they stood when it was approved, however the app writes them now', () => {
    const doc = reportDocument(content([{ en: 'SAR 406,500.00 is spent.', ar: 'صُرف 406,500.00 ريال.' }]), facts, 'both', null);
    expect(listsOf(doc)).toEqual([[['SAR 406,500.00 is spent.']], [['صُرف 406,500.00 ريال.']]]);
  });

  it('says in each language that it replaces a version somebody may have read, also where a template has only its period', () => {
    const doc = reportDocument(content([{ en: 'One.', ar: 'واحد.' }]), { ...facts, corrected: { on: '2027-03-10', earlier: '2027-03-10' } }, 'both', null);
    expect(doc.versions.map((v) => v.corrected)).toEqual(['Corrected on 10 March 2027. This version replaces the one given earlier that day.', 'نسخة مصحّحة في 10 مارس 2027، تحلّ محل النسخة السابقة في اليوم نفسه.']);
    for (const v of doc.versions) expect(v.fields['report.period']).toBe(`${v.period}. ${v.corrected}`);
    expect(reportDocument(content([{ en: 'One.', ar: 'واحد.' }]), facts, 'both', null).versions.map((v) => v.corrected)).toEqual([null, null]);
  });

  it('still refuses a language the report is not in', () => {
    expect(() => reportDocument(content([]), { ...facts, language: 'en' }, 'ar', null)).toThrow(ReportWordsMissing);
  });
});
