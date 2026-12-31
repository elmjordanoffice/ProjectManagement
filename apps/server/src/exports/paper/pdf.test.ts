import { afterAll, describe, expect, it } from 'vitest';
import { readPdf } from '@almodeer/documents';
import type { ReportPaper } from '@almodeer/domain';
import type { ContentBlock, ListBlock, ReportContent } from '../../reports/content';
import { titleIn } from '../../reports/frozen';
import { layoutReport, reportTitle } from '../../reports/layout';
import { papersOf } from '../../reports/onPaper';
import { clientSample, corrected, sponsorSample } from '../../reports/paperSample';
import { readBackPdf, textsOn } from '../readBack';
import { PdfRenderer } from '../render';
import { pagesIn, paperPdf } from './pdf';

const pdf = new PdfRenderer();
afterAll(() => pdf.stop());

const DRESS = { organisation: 'Sarab Systems', project: 'Qamar patient portal', logo: null, accent: null, header: null, footer: null };
const papers = (c: ReportContent) => papersOf(c, (['en', 'ar'] as const).map((locale) => layoutReport(c, { locale, title: titleIn(c, reportTitle('en', c.reportKind, c.date, null), locale) })));
const print = async (of: ReportPaper[], one: boolean) => (await paperPdf(of.map((paper) => ({ paper, approved: 'Approved by Layla Haddad on 10 March 2027' })), DRESS, one, pdf)).bytes;
const ways = (c: ReportContent): ReportPaper[][] => {
  const { en, ar, both } = papers(c);
  return [[en!], [ar!], both ? [both.en, both.ar] : [en!, ar!]];
};
const list = (blocks: ContentBlock[], key: ContentBlock['key']) => blocks.find((b) => b.key === key) as ListBlock;
const long = (name: string) => `${name} for the outpatient clinics, the pharmacies and the emergency departments of every hospital in the cluster`;

// The browser that prints is offline and refuses every address (PdfRenderer), so whatever a paper needs comes with it.
describe('a report’s paper as a PDF', () => {
  it('is one page in English, in Arabic and with both on one sheet, small, tagged, and set in letters that it carries', async () => {
    for (const [sample, one] of [[clientSample(), false], [sponsorSample(), true]] as const) {
      for (const of of ways(sample)) {
        const file = await print(of, one);
        expect(pagesIn(file)).toBe(1);
        expect(file.length).toBeLessThan(150_000);
        const raw = file.toString('latin1');
        expect(raw).toContain('/StructTreeRoot');
        expect(raw).toMatch(new RegExp(`/Lang \\(${of[0]!.language}`));
        const faces = new Set([...raw.matchAll(/\/BaseFont \/([^\s/]+)/g)].map((m) => m[1]!));
        // Six letters and a plus before a face's name say that only the letters used are in the file.
        expect([...faces].filter((f) => !/^[A-Z]{6}\+(?:Inter|IBMPlexSansArabic)/.test(f))).toEqual([]);
        expect([...faces].some((f) => f.includes('Inter'))).toBe(true);
        expect([...faces].some((f) => f.includes('IBMPlexSansArabic'))).toBe(of.some((p) => p.language === 'ar'));
      }
    }
  }, 60_000);

  it('gives its headings back as the words they are, on any machine that prints it', async () => {
    for (const [sample, one] of [[clientSample(), false], [sponsorSample(), true]] as const) {
      const { en } = papers(sample);
      const told = await readPdf(new Uint8Array(await print([en!], one)));
      if (!('paragraphs' in told)) throw new Error(JSON.stringify(told));
      const read = told.paragraphs.map((p) => p.text).join('\n');
      const headings = en!.parts.flatMap((p) => ('heading' in p && p.heading ? [p.heading] : []));
      expect(headings.length).toBeGreaterThan(0);
      for (const heading of [en!.title, ...headings]) expect(read).toContain(heading);
    }
  }, 60_000);

  it('holds every word that it shows, as a reader copies or searches it: its days, clauses and amounts with their digits, a name in the other language in its own order, and the heads of columns that only a screen reader says', async () => {
    for (const [sample, one] of [[clientSample(), false], [sponsorSample(), true]] as const) {
      for (const of of ways(sample).map(corrected)) {
        const versions = of.map((paper) => ({ paper, approved: null }));
        const { bytes, html } = await paperPdf(versions, DRESS, one, pdf);
        const texts = textsOn(versions);
        expect(texts.length).toBeGreaterThan(30 * of.length);
        expect(texts.map((t) => t.text)).toContain(of[0]!.language === 'ar' ? 'نسخة مصحّحة في 10 مارس 2027، تحلّ محل نسخة 3 مارس.' : 'Corrected on 10 March 2027. This version replaces the one of 3 March.');
        expect([sample.reportKind, of.map((p) => p.language), await readBackPdf(new Uint8Array(bytes), html, texts, [], { pair: of.length > 1 })]).toEqual([sample.reportKind, of.map((p) => p.language), []]);
      }
    }
  }, 60_000);

  it('keeps the sponsor’s to one page with long names, many dates and many risks', async () => {
    const heavy = sponsorSample((s, blocks) => {
      list(blocks, 'milestones').rows.push(...['2027-10-03', '2027-11-07', '2027-12-05'].map((due, i) => s.row('milestones', `x${i}`, long(`Handover ${i + 1}`), { due })));
      for (const key of ['milestones', 'needs_from_sponsor'] as const) for (const r of list(blocks, key).rows.slice(0, 4)) r.name = long(r.name);
      const from = list(blocks, 'risks').rows[1]!;
      list(blocks, 'risks').rows = Array.from({ length: 9 }, (_, i) => ({ ...from, id: `r${i}`, name: long(`Risk ${i + 1}`) }));
      return blocks;
    });
    // Also where the day it was corrected takes a line of its own.
    for (const of of ways(heavy)) for (const it of [of, corrected(of)]) expect(pagesIn(await print(it, true))).toBe(1);
  }, 60_000);

  it('numbers the pages of a longer one and says on each after the first whose it is', async () => {
    const longer = clientSample((s, blocks) => (list(blocks, 'milestones').rows.push(...Array.from({ length: 40 }, (_, i) => s.row('milestones', `y${i}`, `Handover to clinic ${i + 1}`, { due: `2027-${String(9 + (i % 4)).padStart(2, '0')}-10` }))), blocks));
    const file = await print([papers(longer).en!], false);
    const read = await readPdf(new Uint8Array(file), { runningLines: true });
    if ('refused' in read) throw new Error(read.refused);
    expect(read.pageCount).toBeGreaterThan(1);
    const pages = Array.from({ length: read.pageCount }, (_, i) => read.paragraphs.filter((p) => p.pageStart === i + 1).map((p) => p.text).join('\n'));
    pages.forEach((text, i) => expect(text).toContain(`${i + 1} of ${pages.length}`));
    expect(pages[1]).toContain('Progress report to Qamar Health Cluster');
    // The heads of the columns come again with the rows that go on.
    expect(pages[1]).toMatch(/Contract[\s\S]*Clause/);
  }, 60_000);
});
