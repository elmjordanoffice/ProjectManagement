/**
 * Reports exported in Almodeer's own layout (docs/reports-and-sponsor.md section 1, item 2): the
 * sample report as PDF, Word and PowerPoint, each in English, Arabic and both side by side, nine
 * files, each read back with the readers of packages/documents. Every block's text is found in its
 * language and direction, no field is left in braces, and each chart in a file is the SVG that
 * packages/charts draws from the same data, or in an Office file with Arabic in it the picture of that SVG.
 */
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { afterAll, describe, expect, it } from 'vitest';
import { budgetForecastSvg, finishForecastSvg, isoOfDay, milestoneTrackSvg } from '@almodeer/charts';
import { countPdfImages, readDocxLayout, readPdf, readPptx } from '@almodeer/documents';
import { formatDate, formatMoneyMinor } from '@almodeer/i18n';
import { sampleReport, sampleVersion } from '../../test/fixtures/sample-report';
import { readBackDocx, readBackReport, expectedCharts, expectedTexts, timesSaid } from './readBack';
import { paperVersions, type PaperVersion } from './paper/versions';
import { PdfRenderer } from './render';
import { assertAudience, renderReport, type ReportDocument, type ReportFormat } from './report';
import { CHART_WIDTH, type ReportChart } from './reportCharts';

const pdf = new PdfRenderer();
afterAll(() => pdf.stop());

const LANGUAGES = ['en', 'ar', 'both'] as const;
const FORMATS: ReportFormat[] = ['pdf', 'docx', 'pptx'];

describe('the nine files of one report', { timeout: 180_000 }, () => {
  for (const languages of LANGUAGES) {
    for (const format of FORMATS) {
      it(`${format.toUpperCase()} in ${languages === 'both' ? 'both languages side by side' : languages === 'en' ? 'English' : 'Arabic'} reads back with every block's text in its direction, no braces and the same charts`, async () => {
        const report = sampleReport(languages);
        const file = await renderReport(report, format, pdf);
        expect(file.bytes.length).toBeGreaterThan(1000);
        expect(await readBackReport({ format, ...file }, report, pdf)).toEqual([]);
      });
    }
  }
});

/** The sample's charts drawn straight by packages/charts, as the app's visuals draw them, without the export module in between. */
function chartsByHand(language: 'en' | 'ar', width: number): string[] {
  const version = sampleVersion(language, 'sponsor');
  const dir = language === 'ar' ? 'rtl' : 'ltr';
  const month = (day: number) => formatDate(language, isoOfDay(day), 'month');
  return version.blocks.flatMap((b) => {
    if (b.type !== 'chart') return [];
    const c: ReportChart = b.chart;
    if (c.kind === 'forecast') return [finishForecastSvg({ today: c.today, earliest: c.earliest, likely: c.likely, contract: c.contract, width, words: c.words, month, title: c.title, dir }).svg];
    if (c.kind === 'budget') return [budgetForecastSvg({ plannedMinor: c.plannedMinor, spentMinor: c.spentMinor, earnedMinor: c.earnedMinor, forecastMinor: c.forecastMinor, width, words: c.words, title: c.title, dir }).svg];
    if (c.kind === 'milestones') return [milestoneTrackSvg({ milestones: c.milestones, today: c.today, contractDate: c.contractDate, width, words: c.words, month, title: c.title, dir }).svg];
    return [];
  });
}

describe('one chart set', { timeout: 120_000 }, () => {
  it('puts in Word the very SVG packages/charts draws from the same data, with its PNG fallback', async () => {
    const file = await renderReport(sampleReport('en'), 'docx', pdf);
    const pictures = readDocxLayout(file.bytes).pictures;
    expect(pictures.map((p) => p.svg)).toEqual(chartsByHand('en', CHART_WIDTH.page));
    expect(pictures.every((p) => p.png && p.png.length > 1000)).toBe(true);
  });

  it('puts a drawing with Arabic in it into Word and PowerPoint as its picture alone, three points for each it is placed at, for no program that opens the file may set its letters', async () => {
    const of = (language: 'en' | 'ar', width: number) => chartsByHand(language, width).map((svg) => ({ svg, width, height: Number(/height="([\d.]+)"/.exec(svg)![1]) }));
    const word = readDocxLayout((await renderReport(sampleReport('ar'), 'docx', pdf)).bytes).pictures;
    const deck = readPptx((await renderReport(sampleReport('ar'), 'pptx', pdf)).bytes).flatMap((s) => s.pictures);
    for (const [pictures, drawings] of [[word, of('ar', CHART_WIDTH.page)], [deck, of('ar', CHART_WIDTH.slide)]] as const) {
      expect(pictures).toHaveLength(drawings.length);
      for (const [i, { svg, width, height }] of drawings.entries()) {
        expect(pictures[i]!.svg).toBeNull();
        const png = Buffer.from(pictures[i]!.png!);
        expect(png.readUInt32BE(16)).toBe(width * 3);
        expect(png.equals(await pdf.png(svg, width, height))).toBe(true);
      }
    }
    // Side by side, each keeps to its own: the English ones as they were, the Arabic ones as pictures.
    const both = readDocxLayout((await renderReport(sampleReport('both'), 'docx', pdf)).bytes).pictures;
    expect(both.flatMap((p) => p.svg ?? [])).toEqual(chartsByHand('en', CHART_WIDTH.pageColumn));
    expect(both.filter((p) => p.svg === null)).toHaveLength(chartsByHand('ar', CHART_WIDTH.pageColumn).length);
  });

  it('finds an Arabic picture that shows something else', async () => {
    const report = sampleReport('ar');
    const file = await renderReport(report, 'docx', pdf);
    const other = sampleReport('ar');
    const forecast = other.versions[0].blocks.find((b) => b.type === 'chart' && b.chart.kind === 'forecast')!;
    if (forecast.type === 'chart' && forecast.chart.kind === 'forecast') forecast.chart.likely = '2027-12-09';
    const problems = readBackDocx(file.bytes, [], await expectedCharts(other, 'docx', pdf));
    expect(problems).toEqual([{ kind: 'chart', language: 'ar', text: forecast.type === 'chart' ? forecast.chart.alt : '' }]);
  });

  it('puts in PowerPoint the same drawings at the slide’s width, and in each column at the column’s width', async () => {
    const one = readPptx((await renderReport(sampleReport('en'), 'pptx', pdf)).bytes);
    expect(one.flatMap((s) => s.pictures.map((p) => p.svg))).toEqual(chartsByHand('en', CHART_WIDTH.slide));
    const both = readPptx((await renderReport(sampleReport('both'), 'pptx', pdf)).bytes);
    expect(both.flatMap((s) => s.pictures.flatMap((p) => p.svg ?? []))).toEqual(chartsByHand('en', CHART_WIDTH.slideColumn));
    expect(both.flatMap((s) => s.pictures.filter((p) => p.svg === null))).toHaveLength(chartsByHand('ar', CHART_WIDTH.slideColumn).length);
  });

  it('prints in the PDF the same SVG, in the page Chromium prints', async () => {
    const file = await renderReport(sampleReport('en'), 'pdf', pdf);
    for (const svg of chartsByHand('en', CHART_WIDTH.page)) expect(file.html).toContain(svg);
  });
});

describe('the pictures of the drawings', { timeout: 120_000 }, () => {
  it('draws each at its own size when many are asked for at once, and one that can’t be drawn holds up none after it', async () => {
    const box = (width: number) => `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="10"><rect width="${width}" height="10"/></svg>`;
    const widths = [20, 0, 40, 60, 80, 100];
    const drawn = await Promise.allSettled(widths.map((width) => pdf.png(box(width), width, width ? 10 : 0)));
    expect(drawn.map((d) => (d.status === 'fulfilled' ? d.value.readUInt32BE(16) / 2 : null))).toEqual([20, null, 40, 60, 80, 100]);
  });
});

describe('the read-back check', { timeout: 120_000 }, () => {
  it('finds a block left out, a field left in braces and a chart drawn from other data', async () => {
    const report = sampleReport('en');
    const file = await renderReport(report, 'docx', pdf);
    const files = unzipSync(file.bytes);
    const doc = strFromU8(files['word/document.xml']!)
      .replace('Project kick-off was completed on 17 January 2027.', '{{summary}}')
      .replace(/Scope disputes because Annex A is missing\./, 'Something else.');
    files['word/document.xml'] = strToU8(doc);
    const changed = zipSync(files);
    const other: ReportDocument = sampleReport('en');
    const forecast = other.versions[0].blocks.find((b) => b.type === 'chart' && b.chart.kind === 'forecast')!;
    if (forecast.type === 'chart' && forecast.chart.kind === 'forecast') forecast.chart.likely = '2027-12-09';
    const problems = readBackDocx(changed, expectedTexts(report, 'docx'), await expectedCharts(other, 'docx', pdf));
    expect(problems).toContainEqual({ kind: 'braces', language: null, text: expect.stringContaining('{{summary}}') });
    expect(problems).toContainEqual({ kind: 'missing', language: 'en', text: 'Scope disputes because Annex A is missing.' });
    expect(problems).toContainEqual({ kind: 'chart', language: 'en', text: forecast.type === 'chart' ? forecast.chart.alt : '' });
  });

  it('reads a side-by-side PDF by its columns, so an Arabic line that opens with an English name is found in the Arabic', async () => {
    const report = sampleReport('both');
    report.versions[0].blocks.push({ type: 'list', items: ['Solution design accepted: due 7 March 2027 (Annex B, M2). Late.'], field: 'milestones.next' });
    report.versions[1]!.blocks.push({ type: 'list', items: ['\u2068Solution design accepted\u2069: الاستحقاق 7 مارس 2027 (\u2068Annex B, M2\u2069). متأخر.'], field: 'milestones.next' });
    const file = await renderReport(report, 'pdf', pdf);
    expect(await readBackReport({ format: 'pdf', ...file }, report, pdf)).toEqual([]);
  });

  it('finds an Arabic paragraph printed left to right', async () => {
    const report = sampleReport('ar');
    const file = await renderReport(report, 'docx', pdf);
    const files = unzipSync(file.bytes);
    // Every paragraph's own direction taken out, as a writer that ignored direction would leave it.
    files['word/document.xml'] = strToU8(strFromU8(files['word/document.xml']!).replace(/<w:bidi\/>/g, '').replace(/<w:rtl\/>/g, ''));
    const problems = readBackDocx(zipSync(files), expectedTexts(report, 'docx'), []);
    expect(problems.some((p) => p.kind === 'direction' && p.text === sampleVersion('ar', 'sponsor').title)).toBe(true);
  });
});

describe('figures, notes and the audience', { timeout: 60_000 }, () => {
  it('prints a figure edited by hand with the value Almodeer computed beside it, and says what the figures are from', async () => {
    const report = sampleReport('en');
    const [{ paper }] = paperVersions(report) as [PaperVersion];
    const figures = paper.parts.flatMap((p) => (p.kind === 'pieces' ? p.pieces : [])).find((p) => p.kind === 'figures');
    const sar = (minor: string) => formatMoneyMinor('en', minor, 2, 'SAR');
    const edited = `Edited by hand by Hana Aziz. Almodeer computed ${sar('37440000')}.`;
    expect(figures).toMatchObject({
      rows: [
        { label: 'Budget', value: { text: sar('360000000') }, note: null },
        { label: 'Spent', value: { text: sar('40650000') }, note: null },
        { label: 'Work done', value: { text: sar('38000000') }, note: edited },
        { label: 'If costs carry on', value: { text: sar('390865385') }, note: null },
      ],
    });
    expect(paper.notes).toHaveLength(1);
    expect(paper.notes[0]).toMatch(/budget lines and the Schedule’s progress/i);
    expect(paper.period).toBe('1 to 10 March 2027');
    for (const text of [edited, paper.notes[0]!, paper.period]) {
      expect(timesSaid(readDocxLayout((await renderReport(report, 'docx', pdf)).bytes).paragraphs, text), text).toBe(1);
      expect((await renderReport(report, 'pdf', pdf)).html!.replaceAll('&nbsp;', ' '), text).toContain(text);
    }
  });

  it('refuses a team report that carries the budget, and two languages whose blocks differ', () => {
    const team = sampleReport('en', 'sponsor');
    team.audience = 'team';
    expect(() => assertAudience(team)).toThrow('A team report cannot carry chart.budget');
    const both = sampleReport('both');
    both.versions[1]!.blocks.pop();
    expect(() => assertAudience(both)).toThrow('The two languages do not have the same blocks');
  });

  it('draws no health ring: a report can carry the forecast, budget, milestones and risk map only', () => {
    const kinds: ReportChart['kind'][] = ['forecast', 'budget', 'milestones', 'risk_map'];
    const charts = sampleReport('both').versions.flatMap((v) => v.blocks.flatMap((b) => (b.type === 'chart' ? [b.chart.kind] : [])));
    expect(charts.every((k) => kinds.includes(k))).toBe(true);
  });
});

describe('branding on the PDF', { timeout: 120_000 }, () => {
  const logo = { data: new Uint8Array(0), type: 'png' as const, width: 600, height: 200, alt: 'Sarab Systems' };

  it('runs the header and footer text on every page, sets its lines in the accent and prints the logo', async () => {
    const png = await pdf.png('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="200"><rect width="600" height="200" fill="#0F6E6E"/></svg>', 300, 100);
    const report = sampleReport('ar', 'sponsor', { ...logo, data: new Uint8Array(png) });
    const file = await renderReport(report, 'pdf', pdf, { logo: report.logo, accent: '0F6E6E', header: 'Sarab Systems: التقرير الشهري', footer: 'Fictional template made by hand for Almodeer’s tests.' });
    expect(file.html).toContain('.foot div{border-top:.5mm solid #0F6E6E!important}');
    const read = await readPdf(file.bytes, { runningLines: true });
    if ('refused' in read) throw new Error('refused');
    expect(read.pageCount).toBeGreaterThan(1);
    expect(timesSaid(read.paragraphs, 'Sarab Systems: التقرير الشهري')).toBe(read.pageCount);
    expect(timesSaid(read.paragraphs, 'Fictional template made by hand for Almodeer’s tests')).toBe(read.pageCount);
    expect(await countPdfImages(file.bytes)).toBeGreaterThanOrEqual(1);
    expect(await readBackReport({ format: 'pdf', ...file }, report, pdf)).toEqual([]);
  });

  it('keeps a light accent off the words, on the lines only', async () => {
    const report = sampleReport('en');
    const html = (await renderReport(report, 'pdf', pdf, { logo: null, accent: 'F2C94C', header: null, footer: null })).html!;
    expect(html).toContain('.foot div{border-top:.5mm solid #F2C94C!important}');
    expect(html).not.toMatch(/[{;]color:#F2C94C/);
  });
});
