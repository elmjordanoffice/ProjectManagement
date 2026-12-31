import { strFromU8, unzipSync } from 'fflate';
import { afterAll, describe, expect, it } from 'vitest';
import { readDocxLayout } from '@almodeer/documents';
import type { ReportPaper } from '@almodeer/domain';
import type { ContentBlock, ListBlock, ReportContent } from '../../reports/content';
import { titleIn } from '../../reports/frozen';
import { layoutReport, reportTitle } from '../../reports/layout';
import { heightOf, ONE_PAGE, ONE_PAGE_ACROSS, roomOf, wordSheetFor } from '../../reports/measure';
import { papersOf } from '../../reports/onPaper';
import { clientSample, corrected, sponsorSample } from '../../reports/paperSample';
import { PdfRenderer } from '../render';
import type { PaperDress } from './html';
import { paperDocx } from './word';

const pdf = new PdfRenderer();
afterAll(() => pdf.stop());

const DRESS: PaperDress = { organisation: 'Sarab Systems', project: 'Qamar patient portal', logo: null, accent: null, header: null, footer: null };
const papers = (c: ReportContent) => papersOf(c, (['en', 'ar'] as const).map((locale) => layoutReport(c, { locale, title: titleIn(c, reportTitle('en', c.reportKind, c.date, null), locale) })));
const file = async (of: ReportPaper[], one = false, dress: Partial<PaperDress> = {}) => {
  const bytes = new Uint8Array(await paperDocx(of.map((paper) => ({ paper, approved: 'Approved by Layla Haddad on 10 March 2027' })), { ...DRESS, ...dress }, one, pdf));
  const parts = unzipSync(bytes);
  return { layout: readDocxLayout(bytes), parts, xml: strFromU8(parts['word/document.xml']!) };
};
const plain = (text: string) => text.replace(/[\u200e\u200f\u2066-\u2069]/g, '').replace(/\s+/g, ' ');
/** The words set as a heading of one level, in the order they come. */
const headings = (xml: string, level: number) =>
  xml
    .split('<w:p>')
    .filter((p) => p.includes(`<w:pStyle w:val="Heading${level}"/>`))
    .map((p) => plain([...p.split('</w:p>')[0]!.matchAll(/<w:t[^>]*>([^<]*)</g)].map((m) => m[1]).join('')));
/** The file without its tables: what stands in one, Word leaves out of its list of headings. */
const outsideTables = (xml: string): string => {
  const less = xml.replace(/<w:tbl>(?:(?!<w:tbl>)[\s\S])*?<\/w:tbl>/g, '');
  return less === xml ? xml : outsideTables(less);
};
const list = (blocks: ContentBlock[], key: ContentBlock['key']) => blocks.find((b) => b.key === key) as ListBlock;
const long = (name: string) => `${name} for the outpatient clinics, the pharmacies and the emergency departments of every hospital in the cluster`;

describe('a report’s paper as a Word file', { timeout: 60_000 }, () => {
  const [client, sponsor] = [papers(clientSample()), papers(sponsorSample())];

  it('is read by whoever hears it as by whoever sees it: one title, a heading for each part, and a table with a name, a head and no joined cells', async () => {
    const { layout, xml } = await file([sponsor.en!], true);
    expect(headings(xml, 1)).toEqual(['One page for Omar Saleh, sponsor']);
    expect(headings(xml, 2)).toEqual(['What we need from you', 'The dates', 'What could make it worse']);
    // Before the tables, where Word's list of headings finds them.
    expect(headings(outsideTables(xml), 2)).toEqual(headings(xml, 2));
    expect(headings(xml, 3)).toEqual(['Finish', 'Cost']);
    const [letterhead, ...tables] = layout.tables;
    expect(letterhead!.name).toBe('Sarab Systems');
    expect(tables.map((t) => [t.name, plain(t.description)])).toEqual([
      ['What we need from you', 'By; What is needed; Asked for'],
      ['The finish and the cost', 'Finish; Cost'],
      ['The dates', 'Contract; Work; Earliest, if the rest goes to plan'],
      ['What could make it worse', 'Review by; Risk; Likelihood, impact'],
    ]);
    for (const table of layout.tables) {
      expect(table.head, table.name).not.toBeNull();
      expect(new Set(table.rows.map((r) => r.length)).size, table.name).toBe(1);
    }
    expect(xml).not.toMatch(/<w:(?:gridSpan|vMerge|vanish)\b/);
    // The marks on the line of dates are said by the words beside them.
    expect(layout.pictures.length).toBeGreaterThan(0);
    expect(layout.pictures.every((p) => p.alt === '')).toBe(true);
    expect(xml.match(/<adec:decorative [^>]*val="1"/g)).toHaveLength(layout.pictures.length);
  });

  it('runs Arabic from the right, with an English name on the line in its own direction', async () => {
    const { layout, xml } = await file([client.ar!]);
    expect(layout.tables.every((t) => t.rtl)).toBe(true);
    expect(layout.paragraphs.filter((p) => p.text).every((p) => p.rtl)).toBe(true);
    const row = layout.paragraphs.find((p) => p.text.includes('Solution design accepted') && p.text.includes('لم'))!;
    expect(row.runs.filter((r) => r.text.trim()).map((r) => [plain(r.text), r.rtl])).toEqual([
      ['Solution design accepted', false],
      ['لم يُنجَز بعد', true],
    ]);
    expect(headings(xml, 1)).toEqual(['تقرير التقدّم إلى Qamar Health Cluster']);
  });

  it('carries its letters, in the weights it is set in', async () => {
    const { parts } = await file([client.en!]);
    expect(Object.keys(parts).filter((n) => n.endsWith('.odttf'))).toHaveLength(4);
    const fonts = strFromU8(parts['word/fontTable.xml']!);
    expect([...fonts.matchAll(/<w:font w:name="([^"]+)"/g)].map((m) => m[1])).toEqual(['Inter', 'IBM Plex Sans Arabic']);
    expect(fonts.match(/<w:embedRegular /g)).toHaveLength(2);
    expect(fonts.match(/<w:embedBold /g)).toHaveLength(2);
    expect(strFromU8(parts['word/settings.xml']!)).toContain('<w:embedTrueTypeFonts');
  });

  it('gives a pale colour to the line and not to words', async () => {
    const pale = (await file([client.en!], false, { accent: 'F5D76E' })).xml;
    expect(pale).toMatch(/<w:top w:val="single" w:color="F5D76E"/);
    expect(pale).not.toContain('<w:color w:val="F5D76E"/>');
    expect((await file([client.en!], false, { accent: '0F6E6E' })).xml).toContain('<w:color w:val="0F6E6E"/>');
  });

  it('sets the two languages side by side, each part level with its other half and read after it', async () => {
    const { layout, xml } = await file([client.en!, client.ar!]);
    const at = (words: string) => layout.paragraphs.findIndex((p) => plain(p.text).includes(words));
    const order = ['Progress report to Qamar Health Cluster', 'تقرير التقدّم إلى', 'What we need from you', 'ما نحتاجه منكم', 'Where the work stands', 'أين وصل العمل'].map(at);
    expect(order.every((n) => n >= 0)).toBe(true);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    // The headings of a part share a line over its two halves, where Word's list of headings finds both.
    expect(headings(xml, 2)).toEqual(['What we need from you ما نحتاجه منكم', 'Where the work stands أين وصل العمل', 'A risk to the work خطر على العمل']);
    expect(headings(outsideTables(xml), 2)).toEqual(headings(xml, 2));
    expect(xml).toMatch(/<w:pgSz [^>]*w:orient="landscape"/);
    expect(xml).not.toMatch(/<w:(?:gridSpan|vMerge)\b/);
  });

  it('numbers the pages of a longer one, repeats the heads of its columns, and gives Word each part’s heading to go to', async () => {
    const longer = papers(clientSample((s, blocks) => (list(blocks, 'milestones').rows.push(...Array.from({ length: 40 }, (_, i) => s.row('milestones', `y${i}`, `Handover to clinic ${i + 1}`, { due: `2027-${String(9 + (i % 4)).padStart(2, '0')}-10` }))), blocks)));
    const { layout, parts, xml } = await file([longer.en!]);
    const foot = strFromU8(parts['word/footer1.xml']!);
    expect(foot).toContain('PAGE');
    expect(foot).toContain('NUMPAGES');
    expect(layout.tables.find((t) => t.name === 'Where the work stands')!.head!.map((c) => c.text)).toEqual(['Contract', 'Work', 'Clause']);
    // Before its table, where Word's list of headings finds it.
    expect(xml).toMatch(/Where the work stands<\/w:t><\/w:r><\/w:p><w:tbl>/);
    expect(strFromU8((await file([client.en!])).parts['word/footer1.xml']!)).not.toContain('NUMPAGES');
  });

  it('says under its heading that it was corrected, and which version it replaces', async () => {
    const { layout, xml } = await file(corrected([client.en!, client.ar!]));
    const said = layout.paragraphs.map((p) => plain(p.text));
    expect(said).toContain('Corrected on 10 March 2027. This version replaces the one of 3 March.');
    expect(said).toContain('نسخة مصحّحة في 10 مارس 2027، تحلّ محل نسخة 3 مارس.');
    expect(plain(xml.replace(/<[^>]+>/g, ' ')).indexOf('Corrected on')).toBeLessThan(plain(xml.replace(/<[^>]+>/g, ' ')).indexOf('What we need from you'));
  });

  it('keeps the sponsor’s to one page by its own reckoning, with long names, many dates and many risks', () => {
    const heavy = papers(
      sponsorSample((s, blocks) => {
        list(blocks, 'milestones').rows.push(...['2027-10-03', '2027-11-07', '2027-12-05'].map((due, i) => s.row('milestones', `x${i}`, long(`Handover ${i + 1}`), { due })));
        for (const key of ['milestones', 'needs_from_sponsor'] as const) for (const r of list(blocks, key).rows.slice(0, 4)) r.name = long(r.name);
        const from = list(blocks, 'risks').rows[1]!;
        list(blocks, 'risks').rows = Array.from({ length: 9 }, (_, i) => ({ ...from, id: `r${i}`, name: long(`Risk ${i + 1}`) }));
        return blocks;
      }),
    );
    for (const of of [[sponsor.en!], [sponsor.ar!]]) expect(wordSheetFor(of, true).sheet.text).toBe(ONE_PAGE.text);
    for (const of of [[heavy.en!], [heavy.ar!], heavy.both ? [heavy.both.en, heavy.both.ar] : [heavy.en!, heavy.ar!]]) {
      const { sheet, single } = wordSheetFor(of, true);
      expect(single).toBe(true);
      expect(heightOf(of, sheet, true)).toBeLessThan(roomOf(sheet));
      // With as many words as this its letters are a little smaller than the printed page's, and never by more than a sixth.
      expect(sheet.text).toBeGreaterThan(((of.length === 2 ? ONE_PAGE_ACROSS : ONE_PAGE).text * 5) / 6);
      // Corrected since, it says so in a line more, and is still one page, in letters that nobody can tell from those.
      const again = wordSheetFor(corrected(of), true);
      expect(again.single).toBe(true);
      expect(heightOf(corrected(of), again.sheet, true)).toBeLessThan(roomOf(again.sheet));
      expect(again.sheet.text).toBeGreaterThan(sheet.text * 0.96);
    }
  });
});
