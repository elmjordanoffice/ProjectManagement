import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  AlignmentType,
  DeletedTextRun,
  Document,
  HeadingLevel,
  InsertedTextRun,
  LevelFormat,
  Packer,
  PageBreak,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
} from 'docx';
import { strToU8, zipSync } from 'fflate';
import type { TextItem } from 'pdfjs-dist/types/src/display/api';
import { describe, expect, it } from 'vitest';
import { dateAppears, findQuote, parseDocument, segment, visualToLogical, MAX_BYTES, type ParseResult, type ParsedDocument } from './index';
import { atomsOf, drawnOrder } from './bidi';
import { formatNumber } from './docx';
import { linesOfPage, paragraphsOf, type Line } from './pdf';

const fixtures = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'test', 'fixtures');
const fixture = (name: string) => new Uint8Array(readFileSync(path.join(fixtures, name)));

function parsed(result: ParseResult): ParsedDocument {
  if (!result.ok) throw new Error(`refused: ${result.refused}`);
  return result;
}

const byRef = (doc: ParsedDocument, ref: string) => doc.passages.find((p) => p.clauseRef === ref);

describe('PDF', () => {
  it('reads an English contract into clauses with numbers, headings and pages', async () => {
    const doc = parsed(await parseDocument(fixture('contract-en.pdf')));
    expect(doc.language).toBe('en');
    expect(doc.pageCount).toBe(3);
    expect(doc.passages.map((p) => p.clauseRef)).toEqual([null, '1.1', '1.2', '2.1', '2.2', '2.3', '3.1', '3.2', 'A.1']);
    expect(byRef(doc, '1.2')).toMatchObject({ heading: 'Definitions', pageStart: 1, text: '"Business day" means a day other than a Friday, a Saturday or a public holiday.' });
    expect(byRef(doc, '2.3')?.pageStart).toBe(2);
    expect(byRef(doc, 'A.1')).toMatchObject({ heading: 'Reporting', pageStart: 3 });
  });

  it('joins wrapped lines into one paragraph and keeps lettered items inside their clause', async () => {
    const doc = parsed(await parseDocument(fixture('contract-en.pdf')));
    expect(byRef(doc, '2.1')?.text).toBe(
      "The Consultant shall review the Client's asset management practices, interview the operations teams in all four regions, and recommend an asset management framework suited to a utility of the Client's size.",
    );
    expect(byRef(doc, '3.1')?.text).toBe('The total fee is USD 180,000, payable as follows:\n\n(a) 30% on acceptance of the inception report; and\n\n(b) 70% on acceptance of the final report.');
  });

  it('drops running headers, footers and page numbers', async () => {
    const doc = parsed(await parseDocument(fixture('contract-en.pdf')));
    expect(doc.text).not.toMatch(/Page \d of \d/);
    expect(doc.text).not.toContain('Confidential');
  });

  it('keeps every passage at its exact place in the document text', async () => {
    for (const name of ['contract-en.pdf', 'contract-ar.pdf']) {
      const doc = parsed(await parseDocument(fixture(name)));
      for (const p of doc.passages) expect(doc.text.slice(p.start, p.end)).toBe(p.text);
      expect(doc.pageStarts[0]).toBe(0);
    }
  });

  it('reads an Arabic contract in reading order, with marks, ligatures, numbers and percentages intact', async () => {
    const doc = parsed(await parseDocument(fixture('contract-ar.pdf')));
    expect(doc.language).toBe('ar');
    expect(doc.passages.map((p) => p.clauseRef)).toEqual([null, null, '١-١', '١-٢', '٢-١', '٢-٢']);
    expect(doc.passages[0]).toMatchObject({ heading: null, text: 'Confidential' });
    expect(doc.passages[1]).toMatchObject({
      heading: 'عقد تقديم خدمات صيانة',
      text: 'أُبرم هذا العقد في ١ ديسمبر ٢٠٢٦ بين بلدية الواحة ("الجهة") وشركة الريان للصيانة ("المقاول").',
    });
    expect(byRef(doc, '٢-١')).toMatchObject({ heading: 'قيمة العقد', text: 'قيمة العقد الإجمالية 250,000 ريال سعودي، تُدفع على أربع دفعات ربع سنوية متساوية.' });
    expect(byRef(doc, '٢-٢')?.text).toBe('تُفرض غرامة تأخير قدرها 1.5% من قيمة الدفعة عن كل يوم تأخير، بحد أقصى 10% من قيمة العقد.');
  });

  it('lets a quote typed from the page be found in the passage it came from', async () => {
    const doc = parsed(await parseDocument(fixture('contract-ar.pdf')));
    expect(findQuote(byRef(doc, '٢-٢')!.text, 'غرامة تأخير قدرها 1.5% من قيمة الدفعة عن كل يوم تأخير').ok).toBe(true);
    expect(findQuote(byRef(doc, '١-٢')!.text, 'الاستجابة لبلاغات الأعطال الطارئة خلال أربع (4) ساعات').ok).toBe(true);
  });

  it('refuses a scan, naming the pages that are images', async () => {
    expect(await parseDocument(fixture('scan.pdf'))).toEqual({ ok: false, refused: 'scanned', pages: [1] });
    expect(await parseDocument(fixture('partly-scanned.pdf'))).toEqual({ ok: false, refused: 'scanned', pages: [2] });
  });
});

describe('refusals', () => {
  it('refuses files that are not PDF or Word, old Word files, broken files and files over the size limit', async () => {
    expect(await parseDocument(new TextEncoder().encode('just some text'))).toEqual({ ok: false, refused: 'unsupported' });
    expect(await parseDocument(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]))).toEqual({ ok: false, refused: 'unsupported' });
    expect(await parseDocument(new TextEncoder().encode('%PDF-1.7 broken'))).toEqual({ ok: false, refused: 'unreadable' });
    expect(await parseDocument(new Uint8Array([0x50, 0x4b, 0x03, 0x04, 1, 2, 3]))).toEqual({ ok: false, refused: 'unreadable' });
    expect(await parseDocument(new Uint8Array(MAX_BYTES + 1))).toEqual({ ok: false, refused: 'too_large' });
  });
});

const clauses = {
  reference: 'clauses',
  levels: [
    { level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.START },
    { level: 1, format: LevelFormat.DECIMAL, text: '%1.%2', alignment: AlignmentType.START },
    { level: 2, format: LevelFormat.LOWER_LETTER, text: '(%3)', alignment: AlignmentType.START },
  ],
};

type NumberingConfig = ConstructorParameters<typeof Document>[0]['numbering'];

async function docx(children: (Paragraph | Table)[], numbering: NonNullable<NumberingConfig>['config'] = [clauses]): Promise<Uint8Array> {
  const doc = new Document({ numbering: { config: numbering }, sections: [{ children }] });
  return new Uint8Array(await Packer.toBuffer(doc));
}

/** A Word file written by hand, for the page marks Word itself writes and the docx library does not. */
function wordXml(body: string): Uint8Array {
  const xml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}</w:body></w:document>`;
  return zipSync({ 'word/document.xml': strToU8(xml) });
}
const pages = (doc: ParsedDocument) => doc.passages.map((p) => [p.clauseRef, p.pageStart, p.pageEnd]);

describe('Word', () => {
  it('rebuilds automatic clause numbers, which are not stored as text', async () => {
    const bytes = await docx([
      new Paragraph({ text: 'Supply Agreement', heading: HeadingLevel.TITLE }),
      new Paragraph({ text: 'Definitions', heading: HeadingLevel.HEADING_1, numbering: { reference: 'clauses', level: 0 } }),
      new Paragraph({ text: '"Equipment" means the items listed in Annex A.', numbering: { reference: 'clauses', level: 1 } }),
      new Paragraph({ text: '"Site" means the Client\'s warehouse in Jeddah.', numbering: { reference: 'clauses', level: 1 } }),
      new Paragraph({ text: 'Delivery', heading: HeadingLevel.HEADING_1, numbering: { reference: 'clauses', level: 0 } }),
      new Paragraph({ text: 'The Supplier shall deliver the Equipment:', numbering: { reference: 'clauses', level: 1 } }),
      new Paragraph({ text: 'to the Site;', numbering: { reference: 'clauses', level: 2 } }),
      new Paragraph({ text: 'within sixty (60) days of the order.', numbering: { reference: 'clauses', level: 2 } }),
    ]);
    const doc = parsed(await parseDocument(bytes));
    expect(doc.passages.map((p) => [p.clauseRef, p.heading])).toEqual([
      [null, null],
      ['1.1', 'Definitions'],
      ['1.2', 'Definitions'],
      ['2.1', 'Delivery'],
    ]);
    expect(doc.passages[0]!.text).toBe('Supply Agreement');
    expect(byRef(doc, '2.1')?.text).toBe('The Supplier shall deliver the Equipment:\n\n(a) to the Site;\n\n(b) within sixty (60) days of the order.');
    expect(doc.text.startsWith('Supply Agreement\n\n1. Definitions\n\n1.1 "Equipment"')).toBe(true);
  });

  it('keeps tracked insertions, leaves out tracked deletions, and counts page breaks', async () => {
    const date = '2026-12-01T00:00:00Z';
    const bytes = await docx([
      new Paragraph({
        numbering: { reference: 'clauses', level: 1 },
        children: [
          new TextRun('The Client shall pay within '),
          new DeletedTextRun({ text: 'sixty (60)', id: 1, author: 'Client', date }),
          new InsertedTextRun({ text: 'thirty (30)', id: 2, author: 'Client', date }),
          new TextRun(' days of receipt.'),
        ],
      }),
      new Paragraph({ children: [new PageBreak()] }),
      new Paragraph({ text: 'Either party may end this Agreement on ninety (90) days written notice.', numbering: { reference: 'clauses', level: 1 } }),
    ]);
    const doc = parsed(await parseDocument(bytes));
    expect(doc.passages[0]).toMatchObject({ clauseRef: '1.1', pageStart: 1, text: 'The Client shall pay within thirty (30) days of receipt.' });
    expect(doc.passages[1]).toMatchObject({ clauseRef: '1.2', pageStart: 2 });
    expect(doc.pageCount).toBe(2);
  });

  it('cites a clause that starts a page on that page, as Word marks it', async () => {
    // Word marks where each page began when it last laid the document out, inside the first run on that page.
    const bytes = wordXml(
      [
        '<w:p><w:r><w:t>1. The Supplier shall deliver the portal.</w:t></w:r></w:p>',
        '<w:p><w:r><w:lastRenderedPageBreak/><w:t>2. The Client shall pay 30% of the fee on acceptance.</w:t></w:r></w:p>',
        '<w:p><w:r><w:t>3. Either party may end this Agreement by notice, and the notice</w:t></w:r><w:r><w:lastRenderedPageBreak/><w:t xml:space="preserve"> takes effect after ninety days.</w:t></w:r></w:p>',
        '<w:p><w:pPr><w:pageBreakBefore/></w:pPr><w:r><w:lastRenderedPageBreak/><w:t>4. The laws of the Kingdom govern this Agreement.</w:t></w:r></w:p>',
        '<w:tbl><w:tr><w:tc><w:p><w:r><w:lastRenderedPageBreak/><w:t>Go-live</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>30%</w:t></w:r></w:p></w:tc></w:tr></w:tbl>',
        '<w:sectPr/>',
      ].join(''),
    );
    const doc = parsed(await parseDocument(bytes));
    expect(pages(doc)).toEqual([
      ['1', 1, 1],
      ['2', 2, 2],
      ['3', 2, 3],
      ['4', 4, 5],
    ]);
    expect(doc.pageCount).toBe(5);
  });

  it('a continuous section break stays on the page; a new-page section starts the next one', async () => {
    // As Word writes it: how a section starts is kept in that section's own properties, which close it.
    const bytes = wordXml(
      [
        '<w:p><w:r><w:t>1. The Supplier shall deliver the portal.</w:t></w:r></w:p>',
        '<w:p><w:pPr><w:sectPr><w:cols w:space="720"/></w:sectPr></w:pPr></w:p>',
        '<w:p><w:r><w:t>2. The parties sign below.</w:t></w:r></w:p>',
        '<w:p><w:pPr><w:sectPr><w:type w:val="continuous"/><w:cols w:num="2" w:space="720"/></w:sectPr></w:pPr></w:p>',
        '<w:p><w:r><w:lastRenderedPageBreak/><w:t>3. Annex A lists the service levels.</w:t></w:r></w:p>',
        '<w:sectPr><w:type w:val="nextPage"/></w:sectPr>',
      ].join(''),
    );
    const doc = parsed(await parseDocument(bytes));
    expect(pages(doc)).toEqual([
      ['1', 1, 1],
      ['2', 1, 1],
      ['3', 2, 2],
    ]);
    expect(doc.pageCount).toBe(2);
  });

  it('reads a table row as one passage', async () => {
    const row = (cells: string[]) => new TableRow({ children: cells.map((c) => new TableCell({ children: [new Paragraph(c)] })) });
    const bytes = await docx([
      new Paragraph({ text: 'Payment schedule', heading: HeadingLevel.HEADING_1 }),
      new Table({ rows: [row(['Milestone', 'Share']), row(['Design accepted', '20%']), row(['Go-live', '30%'])] }),
    ]);
    const doc = parsed(await parseDocument(bytes));
    expect(doc.passages.map((p) => p.text)).toEqual(['Milestone | Share\n\nDesign accepted | 20%\n\nGo-live | 30%']);
    expect(doc.passages[0]?.heading).toBe('Payment schedule');
  });

  it('reads an Arabic contract with articles and Arabic numbering', async () => {
    const arabic = {
      reference: 'articles',
      levels: [
        { level: 0, format: LevelFormat.DECIMAL, text: 'المادة %1:', alignment: AlignmentType.START },
        { level: 1, format: LevelFormat.DECIMAL, text: '%1-%2', alignment: AlignmentType.START },
        { level: 2, format: LevelFormat.ARABIC_ALPHA, text: '(%3)', alignment: AlignmentType.START },
      ],
    };
    const p = (text: string, level: number) => new Paragraph({ bidirectional: true, numbering: { reference: 'articles', level }, children: [new TextRun({ text, rightToLeft: true })] });
    const bytes = await docx(
      [
        p('الغرامات', 0),
        p('إذا تأخر المقاول في التسليم يدفع غرامة قدرها 1% عن كل أسبوع:', 1),
        p('بحد أقصى 10% من قيمة العقد؛', 2),
        p('وتُخصم من المستخلصات.', 2),
      ],
      [arabic],
    );
    const doc = parsed(await parseDocument(bytes));
    expect(doc.language).toBe('ar');
    expect(doc.passages).toHaveLength(1);
    expect(doc.passages[0]).toMatchObject({
      clauseRef: '1-1',
      heading: 'الغرامات',
      text: 'إذا تأخر المقاول في التسليم يدفع غرامة قدرها 1% عن كل أسبوع:\n\n(أ) بحد أقصى 10% من قيمة العقد؛\n\n(ب) وتُخصم من المستخلصات.',
    });
  });

  it('formats numbers in every list style a contract uses', () => {
    expect([1, 4, 27].map((n) => formatNumber(n, 'lowerLetter'))).toEqual(['a', 'd', 'aa']);
    expect([4, 9, 14].map((n) => formatNumber(n, 'upperRoman'))).toEqual(['IV', 'IX', 'XIV']);
    expect([1, 2, 5].map((n) => formatNumber(n, 'arabicAbjad'))).toEqual(['أ', 'ب', 'هـ']);
    expect(formatNumber(12, 'hindiNumbers')).toBe('١٢');
    expect(formatNumber(3, 'decimalZero')).toBe('03');
  });
});

describe('segmenting', () => {
  const para = (text: string) => ({ text, pageStart: 1, pageEnd: 1 });

  it('a sentence that begins with an annex name is text, not a heading', () => {
    const doc = segment([para('4. Service levels'), para('4.1 Availability is measured as set out below.'), para('Annex A forms part of this Agreement.'), para('4.2 Reports are monthly.')], 1);
    expect(doc.passages.map((p) => p.clauseRef)).toEqual(['4.1', '4.2']);
    expect(doc.passages[0]!.text).toBe('Availability is measured as set out below.\n\nAnnex A forms part of this Agreement.');
  });

  it('letter-prefixed clauses each start a passage', () => {
    const doc = segment([para('Annex A – Service levels'), para('A.1 Availability target: 99.5%.'), para('A.2 Planned maintenance on Fridays.')], 1);
    expect(doc.passages.map((p) => [p.clauseRef, p.heading])).toEqual([
      ['A.1', 'Service levels'],
      ['A.2', 'Service levels'],
    ]);
  });

  it('a heading left at the foot of a page does not swallow the clause at the top of the next', () => {
    const line = (text: string, page: number, y: number, right = 500): Line => ({ text, page, y, left: 72, right, size: 11.5 });
    const pages = [
      { height: 842, lines: [line('3.2 The Client shall accept or reject the equipment within ten days of the tests.', 1, 120), line('4. Training', 1, 90, 160)] },
      { height: 842, lines: [line('4.1 After acceptance, the Supplier shall train the operators on site for twelve', 2, 760), line('days in total.', 2, 745, 180)] },
    ];
    const doc = segment(paragraphsOf(pages), 2);
    expect(doc.passages.map((p) => [p.clauseRef, p.heading])).toEqual([
      ['3.2', null],
      ['4.1', 'Training'],
    ]);
  });
});

describe('Arabic in PDFs', () => {
  /** pdf.js text items as [text, direction, x, baseline, width] at 11.5pt, as pdf.js reads pages Chromium printed. */
  type Item = [string, 'ltr' | 'rtl', number, number, number];
  const items = (rows: Item[]): TextItem[] =>
    rows.map(([str, dir, x, y, width]) => ({ str, dir, width, height: 11.5, transform: [11.5, 0, 0, 11.5, x, y], fontName: 'f', hasEOL: false }));
  const lines = (rows: Item[]) => linesOfPage(items(rows), 1).map((l) => l.text);

  it('puts a mark that pdf.js gives after a space on its letter, not on a line of its own', () => {
    // "مقيماً لا": the tanwin sits 5pt above the baseline and comes as " ً".
    expect(
      lines([
        ['\ufefb', 'rtl', 333.25, 479.89, 5.96],
        [' \u064b', 'ltr', 343.01, 485.07, 0],
        [' ', 'ltr', 339.21, 479.89, 5.21],
        ['\ufe8e', 'rtl', 343.12, 479.89, 3.1],
        ['\ufee4', 'rtl', 346.22, 479.89, 6.02],
        ['\ufef4', 'rtl', 352.24, 479.89, 3.56],
        ['\ufed8', 'rtl', 355.81, 479.89, 5.08],
        ['\ufee3', 'rtl', 360.89, 479.89, 5.55],
      ]),
    ).toEqual(['مقيماً لا']);
  });

  it('puts each mark on the letter it is drawn over, inside a ligature too', () => {
    // The shadda sits over the middle of its dal and the damma just inside its qaf, past the start of the next letter.
    expect(
      lines([
        ['\ufe96', 'rtl', 178.71, 607.38, 10.57],
        ['\ufee3', 'rtl', 189.28, 607.38, 5.55],
        ['\u0651', 'ltr', 196.05, 609.65, 0],
        ['\ufeaa', 'rtl', 194.83, 607.38, 6.11],
        ['\u064f', 'ltr', 201.95, 612.95, 0],
        ['\ufed7', 'rtl', 200.93, 607.38, 5.19],
      ]),
    ).toEqual(['قُدّمت']);
    // A shadda over the yeh of the yeh-noon ligature, a tanwin over the alef of lam-alef.
    expect(
      lines([
        [' \u0651', 'ltr', 134.56, 695.59, 0],
        ['\ufc94', 'rtl', 126.89, 695.13, 11.15],
        ['\ufe92', 'rtl', 138.04, 695.13, 3.56],
        ['\ufef3', 'rtl', 141.61, 695.13, 2.91],
      ]),
    ).toEqual(['يبيّن']);
    expect(
      lines([
        [' \u064b', 'ltr', 442.99, 201.99, 0],
        ['\ufefc', 'rtl', 442.9, 198.63, 6.48],
        ['\ufe9c', 'rtl', 449.38, 198.63, 3.56],
        ['\ufee4', 'rtl', 452.94, 198.63, 6.02],
        ['\ufee3', 'rtl', 458.97, 198.63, 5.55],
      ]),
    ).toEqual(['ممثلاً']);
  });

  it('keeps a mark lowered toward the next line with the letter drawn next to it', () => {
    // The tanwin of "ثمانٍ" sits 8.4pt below its baseline, nearer the next line's baseline than its own.
    expect(
      lines([
        [' \u064d', 'ltr', 291.69, 646.19, 0],
        ['ن', 'rtl', 289.33, 654.63, 7.55],
        ['\ufe8e', 'rtl', 296.88, 654.63, 3.1],
        ['\ufee4', 'rtl', 299.98, 654.63, 6.02],
        ['\ufe9b', 'rtl', 306.01, 654.63, 2.91],
        ['مدة', 'rtl', 280, 638.13, 20],
      ]),
    ).toEqual(['ثمانٍ', 'مدة']);
  });

  it('does not read kerning inside a word as a word break', () => {
    // The font sets ك 1.6pt apart from the ـأ before it, and pdf.js puts a space item in the gap.
    expect(
      lines([
        [' \u064b', 'ltr', 368.46, 509.07, 0],
        ['\ufe8e', 'rtl', 368.56, 503.88, 3.1],
        ['\ufef4', 'rtl', 371.66, 503.88, 3.56],
        ['\ufe91', 'rtl', 375.23, 503.88, 2.91],
        ['\ufe8e', 'rtl', 378.14, 503.88, 3.1],
        ['\ufe98', 'rtl', 381.24, 503.88, 3.56],
        ['\ufedb', 'rtl', 384.8, 503.88, 3.82],
        [' \u064b', 'ltr', 391.23, 509.07, 0],
        [' ', 'ltr', 388.62, 503.88, 3.62],
        ['ا', 'rtl', 391.33, 503.88, 2.58],
        ['\ufeaa', 'rtl', 393.91, 503.88, 6.11],
        ['\ufef4', 'rtl', 400.01, 503.88, 3.56],
        ['\ufedb', 'rtl', 403.58, 503.88, 3.82],
        [' ', 'ltr', 407.39, 503.88, 2.15],
        ['\ufe84', 'rtl', 409, 503.88, 3.1],
        ['\ufe97', 'rtl', 412.11, 503.88, 2.91],
      ]),
    ).toEqual(['تأكيداً كتابياً']);
  });

  it('reads the words of a line apart where the program that printed it set its letters on whole pixels', () => {
    // A space of 3 pixels at a type size of 14, beside an English name: 2.46pt at 11.5pt.
    expect(
      lines([
        ['أبريل', 'rtl', 200, 503.88, 20],
        ['30', 'ltr', 222.46, 503.88, 12],
        ['الاستحقاق', 'rtl', 236.92, 503.88, 40],
      ]),
    ).toEqual(['الاستحقاق 30 أبريل']);
  });

  it('leaves out a glyph the PDF maps to no character', () => {
    // The font draws shadda with fatha as one glyph, which the PDF maps to U+0000: those two marks are lost.
    expect(
      lines([
        ['م', 'rtl', 258.17, 607.38, 6.38],
        [' ', 'ltr', 264.55, 607.38, 1.62],
        ['\u0000', 'ltr', 265.77, 609.65, 0],
        ['\ufeaa', 'rtl', 264.55, 607.38, 6.11],
        ['\ufed8', 'rtl', 270.66, 607.38, 5.08],
        ['\u064f', 'ltr', 275.77, 610.97, 0],
        ['\ufe97', 'rtl', 275.74, 607.38, 2.91],
      ]),
    ).toEqual(['تُقدم']);
  });

  it('does not let a mark split a wrapped line into a clause of its own', () => {
    // Clause 12-3 wraps before "(60) يوماً"; the tanwin of يوماً, raised between the two lines, used to start clause 60.
    const page = linesOfPage(
      items([
        ['يستمر المقاول في تقديم الخدمات بعد انتهاء العقد مدة لا تتجاوز ستين', 'rtl', 72, 460.39, 430],
        ['12-3', 'ltr', 509.45, 460.39, 25.28],
        ['بالأسعار نفسها', 'rtl', 410, 443.89, 74],
        [' \u064b', 'ltr', 493.66, 449.07, 0],
        [' ', 'ltr', 491.06, 443.89, 3.62],
        ['\ufe8e', 'rtl', 493.77, 443.89, 3.1],
        ['\ufee3', 'rtl', 496.87, 443.89, 5.55],
        ['\ufeee', 'rtl', 502.42, 443.89, 5.17],
        ['\ufef3', 'rtl', 507.6, 443.89, 2.91],
        ['(', 'ltr', 513.22, 443.89, 3.85],
        ['60', 'ltr', 517.08, 443.89, 13.8],
        [')', 'ltr', 530.88, 443.89, 3.85],
      ]),
      3,
    );
    const doc = segment(paragraphsOf([{ height: 842, lines: page }]), 3);
    expect(doc.passages.map((p) => [p.clauseRef, p.text])).toEqual([['12-3', 'يستمر المقاول في تقديم الخدمات بعد انتهاء العقد مدة لا تتجاوز ستين (60) يوماً بالأسعار نفسها']]);
  });

  it('reads a clause reference in Western digits inside Arabic text in reading order', () => {
    const visual = (logical: string) => Array.from(logical).reverse().join('');
    // After Arabic letters "5-1" is two Arabic numbers to the bidi algorithm, drawn "1-5"; at the start of a line it is one number.
    expect(visualToLogical(`.1-5 ${visual('الواردة في البند')}`)).toBe('الواردة في البند 5-1.');
    expect(visualToLogical(`${visual('يسلم المتعهد التقرير')} 5-1`)).toBe('5-1 يسلم المتعهد التقرير');
    expect(drawnOrder(atomsOf('في البند 5-1'))).toBe(`1-5 ${visual('في البند')}`);
  });

  it('reads marks, kerned letters and clause references from a PDF Chromium printed', async () => {
    const doc = parsed(await parseDocument(fixture('marks-ar.pdf')));
    expect(doc.passages.map((p) => [p.clauseRef, p.heading, p.text])).toEqual([
      [null, null, 'عقد توريد أجهزة حاسب'],
      ['1-1', 'نطاق التوريد', 'يوفّر المورّد في الموقع طاقماً فنياً مقيماً طوال مدة العقد، ويعيّن ممثلاً عنه يتولى التنسيق مع الجهة.'],
      ['1-2', 'نطاق التوريد', 'يقدّم المورّد كتابةً تقريراً شهرياً يبيّن الأعطال وأسبابها خلال ثمانٍ وأربعين ساعة من نهاية كل شهر.'],
      ['2-1', 'التسليم والدفع', 'يسلّم المورّد الأجهزة ابتداءً من 18 أكتوبر 2027، بعد تأكيد الطلب كتابياً.'],
      ['2-2', 'التسليم والدفع', 'تُعدّ الأجهزة مقبولة متى سُلّمت كاملة وفق البند 2-1.'],
      // "يُقدَّم": the PDF maps the font's shadda-with-fatha glyph to no character.
      ['2-3', 'التسليم والدفع', 'يُحسم ضعف سعر كل جهاز لم يُقدم في موعده.'],
    ]);
    expect(dateAppears('2027-10-18', [byRef(doc, '2-1')!.text])).toBe(true);
  });
});
