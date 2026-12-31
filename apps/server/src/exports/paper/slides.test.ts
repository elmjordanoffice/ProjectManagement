import { strFromU8, unzipSync } from 'fflate';
import { afterAll, describe, expect, it } from 'vitest';
import { readPptx, SLIDE } from '@almodeer/documents';
import type { ReportPaper } from '@almodeer/domain';
import type { ContentBlock, ListBlock, ReportContent } from '../../reports/content';
import { titleIn } from '../../reports/frozen';
import { layoutReport, reportTitle } from '../../reports/layout';
import { papersOf } from '../../reports/onPaper';
import { clientSample, corrected, sponsorSample } from '../../reports/paperSample';
import { PdfRenderer } from '../render';
import type { PaperDress } from './html';
import { paperPptx } from './slides';

const pdf = new PdfRenderer();
afterAll(() => pdf.stop());

const DRESS: PaperDress = { organisation: 'Sarab Systems', project: 'Qamar patient portal', logo: null, accent: null, header: null, footer: null };
const papers = (c: ReportContent) => papersOf(c, (['en', 'ar'] as const).map((locale) => layoutReport(c, { locale, title: titleIn(c, reportTitle('en', c.reportKind, c.date, null), locale) })));
const file = async (of: ReportPaper[], dress: Partial<PaperDress> = {}) => {
  const bytes = await paperPptx(of.map((paper) => ({ paper, approved: 'Approved by Layla Haddad on 10 March 2027' })), { ...DRESS, ...dress }, pdf);
  const parts = unzipSync(bytes);
  const slides = readPptx(bytes);
  return { slides, parts, xml: slides.map((_, i) => strFromU8(parts[`ppt/slides/slide${i + 1}.xml`]!)) };
};
const plain = (text: string) => text.replace(/[\u200e\u200f\u2060\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim();
const list = (blocks: ContentBlock[], key: ContentBlock['key']) => blocks.find((b) => b.key === key) as ListBlock;
/** The lowest point any words, table or picture of a slide reaches over the line at its foot, in pixels. */
const lowest = (xml: string) => {
  const boxes = [...xml.matchAll(/<(?:a|p):off x="\d+" y="(\d+)"\/><a:ext cx="\d+" cy="(\d+)"\/><\/(?:a|p):xfrm>/g)].map((m) => [Number(m[1]) / 9525, Number(m[2]) / 9525] as const);
  return Math.max(...boxes.filter(([y]) => y < 640).map(([y, height]) => y + height));
};

describe('a report’s paper as slides', { timeout: 60_000 }, () => {
  const [client, sponsor] = [papers(clientSample()), papers(sponsorSample())];

  it('opens with what the paper opens with, goes on in its order with the dates on a slide of their own, and numbers every slide', async () => {
    const { slides } = await file([client.en!]);
    expect(slides.map((s) => s.title)).toEqual(['Progress report to Qamar Health Cluster', 'What we need from you', 'Where the work stands', 'A risk to the work']);
    const said = slides.map((s) => s.paragraphs.map((p) => plain(p.text)));
    expect(said[0]).toContain(plain(client.en!.head!));
    expect(said[0]).toContain('Approved by Layla Haddad on 10 March 2027');
    // Whose paper it is, its days and the slide's number are at the foot of each that follows, and the project's name over every one.
    for (const [i, lines] of said.entries()) {
      expect(lines).toContain('Qamar patient portal');
      expect(lines).toContain(`${i + 1} of 4`);
      if (i > 0) expect(lines).toEqual(expect.arrayContaining(['Progress report to Qamar Health Cluster', '10 January to 10 March 2027']));
    }
    // Parts that follow each other share a slide where it holds them.
    const shared = (await file([sponsor.en!])).slides;
    expect(shared.map((s) => s.title)).toEqual(['For Omar Saleh, sponsor', 'What we need from you', 'The dates', 'What could make it worse']);
    expect(shared[1]!.paragraphs.map((p) => p.text)).toContain('The finish and the cost');
  });

  it('says on its first slide that it was corrected, and which version it replaces', async () => {
    for (const of of [[client.en!], [client.ar!], [client.en!, client.ar!], [sponsor.en!]]) {
      const { slides, xml } = await file(corrected(of));
      const said = slides[0]!.paragraphs.map((p) => plain(p.text));
      for (const { language } of of) expect(said).toContain(language === 'ar' ? 'نسخة مصحّحة في 10 مارس 2027، تحلّ محل نسخة 3 مارس.' : 'Corrected on 10 March 2027. This version replaces the one of 3 March.');
      expect(slides).toHaveLength((await file(of)).slides.length);
      expect(lowest(xml[0]!)).toBeLessThanOrEqual(640);
    }
  });

  it('is nowhere called a page, in the file’s own title neither', async () => {
    for (const [of, title] of [[[sponsor.en!], 'For Omar Saleh, sponsor'], [[sponsor.ar!], 'إلى Omar Saleh، الراعي'], [[sponsor.both?.en ?? sponsor.en!, sponsor.both?.ar ?? sponsor.ar!], 'For Omar Saleh, sponsor']] as const) {
      const { slides, parts } = await file([...of]);
      expect(plain(slides[0]!.title!)).toBe(title);
      expect(slides.flatMap((s) => s.paragraphs.map((p) => p.text)).filter((t) => /\bpage\b|صفحة/i.test(t))).toEqual([]);
      expect(strFromU8(parts['docProps/core.xml']!)).not.toMatch(/\bpage\b|صفحة/i);
    }
  });

  it('is heard as it is seen: a title for each slide, a name and a head for each table, and nothing said of its lines and marks', async () => {
    const { slides, xml } = await file([sponsor.en!]);
    expect(slides.every((s) => s.title)).toBe(true);
    const tables = slides.flatMap((s) => s.tables);
    expect(tables.map((t) => [t.name, plain(t.description)])).toEqual([
      // Its columns' heads aren't printed, and are still said.
      ['What we need from you', 'By; What is needed; Asked for'],
      ['The dates', 'Contract; Work; Earliest, if the rest goes to plan'],
      ['What could make it worse', 'Review by; Risk; Likelihood, impact'],
    ]);
    expect(tables.map((t) => t.head?.map((c) => plain(c.text)) ?? null)).toEqual([null, ['Contract', 'Work', 'Earliest, if the rest goes to plan'], ['Review by', 'Risk', 'Likelihood, impact']]);
    const dates = xml[slides.findIndex((s) => s.title === 'The dates')]!;
    const drawn = [...dates.matchAll(/<p:cNvPr id="\d+" name="(?:Line|Mark|Line of dates)[^"]*"(\/>|>.*?<\/p:cNvPr>)/g)];
    expect(drawn.length).toBeGreaterThan(6);
    expect(drawn.every((m) => m[1]!.includes('adec:decorative'))).toBe(true);
  });

  it('starts an Arabic slide from the right in any program: the days at its right, beside their marks, and an English name in its own direction', async () => {
    const { slides, xml, parts } = await file([client.ar!]);
    const dates = slides.find((s) => s.title === 'أين وصل العمل')!;
    // The columns stand in the file as they are seen, for a program that doesn't turn a table round.
    expect(dates.tables[0]!.rtl).toBe(false);
    expect(dates.tables[0]!.head!.map((c) => c.text)).toEqual(['البند', 'العمل', 'العقد']);
    expect(dates.tables[0]!.rows.every((r) => r.every((c) => !c.text || c.rtl))).toBe(true);
    const mark = Number(/name="Mark \d+".*?<a:off x="(\d+)"/.exec(xml[slides.indexOf(dates)]!)![1]) / 9525;
    expect(mark).toBeGreaterThan(SLIDE.width * 0.7);
    const row = dates.paragraphs.find((p) => p.text.includes('Solution design accepted'))!;
    expect(row.runs.filter((r) => r.text.trim()).map((r) => [plain(r.text), r.rtl, r.lang])).toEqual([
      ['Solution design accepted', false, 'en-GB'],
      ['لم يُنجَز بعد', true, 'ar-SA'],
    ]);
    expect(strFromU8(parts['ppt/presentation.xml']!)).toContain(' rtl="1"');
  });

  it('sets the two languages side by side on each slide, each read through before the other', async () => {
    const { slides } = await file([client.en!, client.ar!]);
    expect(slides.map((s) => s.title)).toEqual(['Progress report to Qamar Health Cluster', 'What we need from you', 'Where the work stands', 'A risk to the work']);
    expect(slides.slice(1).map((s) => s.tables.map((t) => t.name))).toEqual([
      ['What we need from you', 'ما نحتاجه منكم'],
      ['Where the work stands', 'أين وصل العمل'],
      ['A risk to the work', 'خطر على العمل'],
    ]);
    const two = (await file([sponsor.en!, sponsor.ar!])).slides[1]!.paragraphs.map((p) => plain(p.text));
    const order = ['What we need from you', 'The finish and the cost', 'ما نحتاجه منك', 'الانتهاء والتكلفة'].map((t) => two.indexOf(t));
    // The title is read first, then the rest of its language, then the other.
    expect(order.every((n) => n >= 0)).toBe(true);
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it('cuts a long table between its rows, under its heads again and a title that says it goes on, in both languages', async () => {
    const longer = papers(clientSample((s, blocks) => (list(blocks, 'milestones').rows.push(...Array.from({ length: 40 }, (_, i) => s.row('milestones', `y${i}`, `Handover to clinic ${i + 1}`, { due: `2027-${String(9 + (i % 4)).padStart(2, '0')}-10` }))), blocks)));
    const names = (paper: ReportPaper) => paper.parts.flatMap((p) => (p.kind === 'dates' ? p.rows.map((r) => plain(r.name)) : []));
    for (const [of, title, again] of [
      [[longer.en!], 'Where the work stands', 'Where the work stands (continued)'],
      [[longer.ar!], 'أين وصل العمل', 'أين وصل العمل (تتمة)'],
      [longer.both ? [longer.both.en, longer.both.ar] : [longer.en!, longer.ar!], 'Where the work stands', 'Where the work stands (continued)'],
    ] as const) {
      const { slides, xml } = await file([...of]);
      const dates = slides.filter((s) => s.title === title || s.title === again);
      expect(dates.length).toBeGreaterThan(1);
      expect(dates.map((s) => s.title)).toEqual([title, ...dates.slice(1).map(() => again)]);
      const tables = dates.map((s) => s.tables[0]!);
      const middle = tables[0]!.head!.length === 3 ? 1 : tables[0]!.head!.findIndex((c) => ['Work', 'العمل'].includes(c.text));
      for (const t of tables) expect(t.head!.map((c) => c.text)).toEqual(tables[0]!.head!.map((c) => c.text));
      // Every row once, in the paper's order.
      const found = tables.flatMap((t) => t.rows.slice(1).map((r) => plain(r[middle]!.text)));
      const wanted = names(of[0]!);
      expect(wanted.filter((n) => found.filter((f) => f === n || f.startsWith(`${n} `)).length !== 1)).toEqual([]);
      for (const x of xml) expect(lowest(x)).toBeLessThanOrEqual(636);
    }
  });

  it('says a slide of up to three things large, from where the headline of the first starts, and one of four as the rest', async () => {
    const read = async (c: ReportContent, language: 'en' | 'ar' | 'both') => {
      const p = papers(c);
      const { slides, xml } = await file(language === 'both' ? [p.both?.en ?? p.en!, p.both?.ar ?? p.ar!] : [p[language]!]);
      /** The size in points of the letters that these words stand in, on their slide. */
      const size = (words: string) => slides.map((_, i) => xml[i]!.split('<a:p>').find((para) => plain([...para.matchAll(/<a:t>([^<]*)<\/a:t>/g)].map((t) => t[1]).join('')).startsWith(words))).flatMap((para) => (para ? [Number(/ sz="(\d+)"/.exec(para)![1]) / 100] : []))[0]!;
      /** How far down the first table of a slide starts, or the words themselves, in pixels. */
      const top = (words: string) => xml.flatMap((x) => [...x.matchAll(/<p:(sp|graphicFrame)>.*?<\/p:\1>/g)].flatMap(([box]) => (plain([...box.matchAll(/<a:t>([^<]*)<\/a:t>/g)].map((t) => t[1]).join('')).includes(words) ? [Number(/:off x="\d+" y="(\d+)"/.exec(box)![1]) / 9525] : [])))[0]!;
      return { size, top, xml };
    };
    const headline = { en: 'The solution design was due on 7 March', ar: 'كان موعد تصميم الحل', both: 'The solution design was due on 7 March' };
    for (const language of ['en', 'ar', 'both'] as const) {
      const { size, top, xml } = await read(clientSample(), language);
      const usual = size('Integration complete');
      for (const name of ['Client review of the design', 'Scope disputes because Annex A is missing']) {
        expect(size(name) / usual).toBeGreaterThan(1.6);
        // The words themselves: a row has some room over them.
        expect(Math.abs(top(name) + 24 - top(headline[language]))).toBeLessThan(16);
      }
      for (const x of xml) expect(lowest(x)).toBeLessThanOrEqual(636);
    }
    // Three risks and an open issue are four things. With one risk fewer they are three.
    const risks = (n: number) => sponsorSample((_s, blocks) => ((list(blocks, 'risks').rows = list(blocks, 'risks').rows.slice(0, n)), blocks));
    const [four, three] = [await read(risks(3), 'en'), await read(risks(2), 'en')];
    const name = 'Scope disputes because Annex A is missing';
    expect(four.size(name)).toBe(four.size('Integration complete'));
    expect(three.size(name)).toBeGreaterThan(1.3 * three.size('Integration complete'));
    // A name that would take a third line is a step smaller.
    const long = await read(clientSample((_s, blocks) => ((list(blocks, 'you_owe').rows[0]!.name = 'Client review of the design for the outpatient clinics, the pharmacies and the emergency departments'), blocks)), 'en');
    expect(long.size('Client review')).toBeLessThan((await read(clientSample(), 'en')).size('Client review'));
    expect(long.size('Client review')).toBeGreaterThan(long.size('Integration complete'));
  });

  it('puts the logo on every slide, in the file once, and the organisation’s name where it has none', async () => {
    const logo = { data: new Uint8Array(await pdf.png('<svg xmlns="http://www.w3.org/2000/svg" width="60" height="20"><rect width="60" height="20"/></svg>', 60, 20)), type: 'png' as const, width: 600, height: 200, alt: 'Sarab Systems' };
    const { slides, parts } = await file([client.en!], { logo });
    for (const s of slides) expect(s.pictures.map((p) => [p.alt, p.svg])).toEqual([['Sarab Systems', null]]);
    expect(Object.keys(parts).filter((n) => n.startsWith('ppt/media/'))).toHaveLength(1);
    const bare = await file([client.en!]);
    for (const s of bare.slides) expect(s.paragraphs.map((p) => p.text)).toContain('Sarab Systems');
  });

  it('gives a pale colour to the line and not to words', async () => {
    const colours = async (accent: string) => {
      const { xml } = await file([client.en!], { accent });
      return { line: xml.join('').includes(`<a:lnT w="22225" cap="flat" cmpd="sng"><a:solidFill><a:srgbClr val="${accent}"/>`), words: new RegExp(`<a:rPr [^>]*><a:solidFill><a:srgbClr val="${accent}"/>`).test(xml.join('')) };
    };
    expect(await colours('F5D76E')).toEqual({ line: true, words: false });
    expect(await colours('0F6E6E')).toEqual({ line: true, words: true });
  });
});
