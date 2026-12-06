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
import { describe, expect, it } from 'vitest';
import { findQuote, parseDocument, MAX_BYTES, type ParseResult, type ParsedDocument } from './index';
import { formatNumber } from './docx';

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
    expect(doc.passages.map((p) => p.clauseRef)).toEqual([null, '١-١', '١-٢', '٢-١', '٢-٢']);
    expect(doc.passages[0]).toMatchObject({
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
      ['1.1', 'Definitions'],
      ['1.2', 'Definitions'],
      ['2.1', 'Delivery'],
    ]);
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
