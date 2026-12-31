/**
 * Exported documents keep a quote in the other language in its own order: an English clause in an
 * Arabic payment request is a run of its own, left to right, in Word, and keeps its isolate marks in
 * the page Chromium prints to PDF.
 */
import { strFromU8, unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { isolate, textDirection } from '@almodeer/i18n';
import { directedRuns, directionOf, isolatedParts, renderDocx, renderHtml, type ExportDoc } from './render';

const QUOTE = '10% on signature';
const LINE = `البند 8.2: «${isolate(QUOTE)}»`;

const doc: ExportDoc = {
  language: 'ar',
  title: 'طلب دفعة رقم 2',
  meta: [],
  sections: [{ heading: 'الأساس', blocks: [{ type: 'paragraph', text: LINE, sources: null }] }],
  footer: 'أُعدّ في المدير',
  landscape: false,
};

/** The runs of a Word document's body, each with its text and whether it runs right to left. */
async function runs(bytes: Buffer): Promise<{ text: string; rtl: boolean }[]> {
  const xml = strFromU8(unzipSync(new Uint8Array(bytes))['word/document.xml']!);
  return [...xml.matchAll(/<w:r>(.*?)<\/w:r>/g)].map(([, inner]) => ({
    text: [...inner!.matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g)].map((t) => t[1]).join(''),
    rtl: /<w:rtl\/>|<w:rtl w:val="(?:true|1|on)"\/>/.test(inner!),
  }));
}

describe('a quote in the other language', () => {
  it('does not decide the direction of the line it sits in', () => {
    expect(textDirection(LINE, 'ltr')).toBe('rtl');
    expect(textDirection(`${isolate('البند')} Clause 8.2`, 'rtl')).toBe('ltr');
    // A line that is all quote falls back to the document's direction.
    expect(textDirection(isolate(QUOTE), 'rtl')).toBe('rtl');
  });

  it('is cut out of its line with the marks left out', () => {
    expect(isolatedParts(LINE)).toEqual([
      { text: 'البند 8.2: «', isolated: false },
      { text: QUOTE, isolated: true },
      { text: '»', isolated: false },
    ]);
    expect(isolatedParts('No quote here')).toEqual([{ text: 'No quote here', isolated: false }]);
  });

  it('is a left-to-right run of its own in an Arabic Word paragraph', async () => {
    const body = await runs(await renderDocx(doc));
    const line = body.findIndex((r) => r.text === QUOTE);
    expect(body.slice(line - 1, line + 2)).toEqual([
      { text: 'البند 8.2: «', rtl: true },
      { text: QUOTE, rtl: false },
      // What follows the quote opens with the line's own mark, as a file holds no isolates.
      { text: '\u200f»', rtl: true },
    ]);
    expect(body.map((r) => r.text).join('')).not.toMatch(/[\u2068\u2069]/);
  });

  it('leaves the figure that follows it to the line it stands in, in either language', () => {
    expect(directedRuns(`${isolate('Solution design accepted')}: 4 أبريل 2027`, 'rtl')).toEqual([
      { text: 'Solution design accepted', rtl: false },
      { text: '\u200f: 4 أبريل 2027', rtl: true },
    ]);
    expect(directedRuns(`${isolate('قبول تصميم الحل')}: 4 April 2027`, 'ltr')).toEqual([
      { text: 'قبول تصميم الحل', rtl: true },
      { text: '\u200e: 4 April 2027', rtl: false },
    ]);
    // Two names keep the order of the line, and a part in the line's own direction needs no mark.
    expect(directedRuns(`طلبها ${isolate('Omar')}، ${isolate('Hana')}`, 'rtl').map((r) => r.text)).toEqual(['طلبها ', 'Omar', '\u200f، ', 'Hana']);
    expect(directedRuns(`طلبها ${isolate('عمر')}، ثم اعتمدها`, 'rtl').map((r) => r.text)).toEqual(['طلبها ', 'عمر', '، ثم اعتمدها']);
  });

  it('keeps its marks in the page printed to PDF, in a right-to-left paragraph', () => {
    expect(renderHtml(doc)).toContain(`<p dir="rtl">${LINE}</p>`);
  });
});

describe('a line of an Arabic document', () => {
  it('runs right to left also where it opens with an English name, and a line that is English does not', () => {
    expect(directionOf('Integration complete هو المَعلَم التالي، وموعده 30 أبريل 2027.', 'rtl')).toBe('rtl');
    expect(directionOf('The Supplier shall deliver the portal.', 'rtl')).toBe('ltr');
    expect(directionOf(`Clause 8.2: ${isolate('عند قبول وثيقة تصميم الحل')}`, 'rtl')).toBe('ltr');
    // In an English document the words themselves decide, as before.
    expect(directionOf('HL7 هو المعيار', 'ltr')).toBe('ltr');
    expect(directionOf('يلتزم المورّد بمعيار HL7', 'ltr')).toBe('rtl');
  });
});
