/**
 * Exported documents keep a quote in the other language in its own order: an English clause in an
 * Arabic payment request is a run of its own, left to right, in Word, and keeps its isolate marks in
 * the page Chromium prints to PDF.
 */
import { strFromU8, unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { isolate, textDirection } from '@almodeer/i18n';
import { directedRuns, isolatedParts, renderDocx, renderHtml, type ExportDoc } from './render';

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

describe('a table whose rows stand in groups', () => {
  const header = ['Name', 'Kind'];
  const rows = [['User guide', 'File'], ['Acceptance certificate', 'Signed copy'], ['Payment request 1', 'Letter']];
  const table = (over?: { at: number; words: string }[]): ExportDoc => ({ ...doc, language: 'en', title: 'Files', sections: [{ heading: 'What was handed over', blocks: [{ type: 'table', header, rows, ...(over ? { over } : {}) }] }] });
  const grouped = table([{ at: 0, words: 'To use' }, { at: 2, words: 'Bills & payments' }]);
  const heads = [
    { words: 'To use', before: 'User guide' },
    { words: 'Bills &amp; payments', before: 'Payment request 1' },
  ];

  it('says each group across the whole table, over the first of its rows, in the page that is printed', () => {
    const html = renderHtml(grouped);
    for (const { words, before } of heads) expect(html).toContain(`<tr class="over"><th scope="colgroup" colspan="2" dir="ltr">${words}</th></tr><tr><td dir="ltr">${before}</td>`);
    expect(html.match(/class="over"/g)).toHaveLength(2);
    expect(renderHtml(table())).not.toContain('class="over"');
  });

  it('says the same in Word', async () => {
    const rowsOf = async (d: ExportDoc) => {
      const xml = strFromU8(unzipSync(new Uint8Array(await renderDocx(d)))['word/document.xml']!);
      return [...xml.matchAll(/<w:tr>(.*?)<\/w:tr>/g)].map(([, row]) => ({ words: [...row!.matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g)].map((t) => t[1]), across: /<w:gridSpan w:val="2"\/>/.test(row!) }));
    };
    const plain = await rowsOf(table());
    expect(plain.map((r) => r.words)).toEqual([header, ...rows]);
    expect(plain.some((r) => r.across)).toBe(false);
    expect((await rowsOf(grouped)).filter((r) => r.words.length)).toEqual([
      { words: header, across: false },
      { words: ['To use'], across: true },
      { words: rows[0], across: false },
      { words: rows[1], across: false },
      { words: ['Bills &amp; payments'], across: true },
      { words: rows[2], across: false },
    ]);
  });
});
