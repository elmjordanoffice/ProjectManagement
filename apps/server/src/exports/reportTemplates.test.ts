/**
 * Organisation templates (docs/reports-and-sponsor.md sections 12.6 and 12.7, fixtures of section
 * 18.2): the Sarab Systems Word and PowerPoint fixtures checked and filled from the sample report and
 * read back; the PDF and the unknown-field fixtures refused with their reasons; and a PDF made with
 * the Word template chosen printed in Almodeer's layout with the template's logo, colour, header and
 * footer.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { afterAll, describe, expect, it } from 'vitest';
import { countPdfImages, readDocxLayout, readPdf, readPptx } from '@almodeer/documents';
import { sampleReport } from '../../test/fixtures/sample-report';
import { readBackReport, readBackTemplate, timesSaid } from './readBack';
import { PdfRenderer } from './render';
import { renderReport, type ReportLogo } from './report';
import { drawReportChart } from './reportCharts';
import { checkLogo, checkTemplate, fillReportTemplate, logoProblemWords, templateBranding, templateProblemWords } from './reportTemplates';

const here = path.dirname(fileURLToPath(import.meta.url));
const fixture = (name: string) => new Uint8Array(readFileSync(path.join(here, '../../../e2e/fixtures/templates', name)));

const pdf = new PdfRenderer();
afterAll(() => pdf.stop());

const LOGO: ReportLogo = { data: fixture('sarab-logo.png'), type: 'png', width: 600, height: 200, alt: 'Sarab Systems' };

describe('checking an uploaded template', () => {
  it('accepts the Word fixture and lists its fields, the one typed in two formats among them', () => {
    const check = checkTemplate(fixture('sarab-report.docx'));
    if (!check.ok) throw new Error(JSON.stringify(check.problems));
    expect(check.info.format).toBe('docx');
    expect(check.fields.sort()).toEqual(['chart.forecast', 'milestones.next', 'org.logo', 'project.name', 'report.period', 'report.title', 'risks.top', 'status.sentence', 'summary']);
    expect(check.languages).toBe('one');
    expect(check.info.header).toBe('Sarab Systems: {{report.title}}');
    expect(check.info.accent).toBe('0F6E6E');
  });

  it('accepts the PowerPoint fixture with its title slide and four field slides', () => {
    const check = checkTemplate(fixture('sarab-steering.pptx'));
    if (!check.ok) throw new Error(JSON.stringify(check.problems));
    expect(check.info.format).toBe('pptx');
    expect(check.fields).toEqual(['project.name', 'report.date', 'chart.milestones', 'risks.top', 'decisions', 'budget.forecast']);
  });

  it('refuses the PDF fixture with the reason, in English and Arabic', () => {
    const check = checkTemplate(fixture('sarab-report.pdf'));
    expect(check).toEqual({ ok: false, problems: [{ kind: 'pdf' }] });
    if (check.ok) return;
    expect(templateProblemWords(check.problems[0]!, 'en')).toBe(
      'PDF templates cannot be filled reliably. Upload the Word or PowerPoint file the PDF was made from. PDFs are then printed in Almodeer’s own layout, with your logo, your template’s colours and its header and footer.',
    );
    expect(templateProblemWords(check.problems[0]!, 'ar')).toBe(
      'لا يمكن تعبئة قوالب PDF بصورة موثوقة. ارفع ملف Word أو PowerPoint الذي صُنع منه. وتُطبع ملفات PDF عندئذٍ بالتنسيق المعتمد في التطبيق، مع شعار مؤسستك وألوان قالبك وترويسته وتذييله.',
    );
  });

  it('refuses the unknown-field fixture by the name it does not know', () => {
    const check = checkTemplate(fixture('sarab-unknown.docx'));
    expect(check).toEqual({ ok: false, problems: [{ kind: 'unknown_field', field: '{{project.margin}}' }] });
    if (check.ok) return;
    expect(templateProblemWords(check.problems[0]!, 'en')).toBe('{{project.margin}} is not a field Almodeer fills.');
    expect(templateProblemWords(check.problems[0]!, 'ar')).toBe('{{project.margin}} ليس حقلًا يملؤه التطبيق.');
  });

  it('refuses a list field that shares its paragraph, naming the page', () => {
    const files = unzipSync(fixture('sarab-report.docx'));
    files['word/document.xml'] = strToU8(strFromU8(files['word/document.xml']!).replace('<w:t xml:space="preserve">{{risks.top}}</w:t>', '<w:t xml:space="preserve">Risks: {{risks.top}}</w:t>'));
    const check = checkTemplate(zipSync(files));
    expect(check).toEqual({ ok: false, problems: [{ kind: 'not_alone', field: '{{risks.top}}', place: { part: 'page', number: 1 } }] });
    if (!check.ok) expect(templateProblemWords(check.problems[0]!, 'en')).toBe('{{risks.top}} must stand alone in its paragraph or text box, on page 1.');
  });
});

describe('filling the Word fixture', { timeout: 120_000 }, () => {
  it('fills every field for the sponsor, keeps the header text, and reads back with nothing left in braces', async () => {
    const report = sampleReport('en', 'sponsor', LOGO);
    const { bytes, values } = await fillReportTemplate(fixture('sarab-report.docx'), report, pdf);
    expect(readBackTemplate({ format: 'docx', bytes }, values, 'en')).toEqual([]);
    const layout = readDocxLayout(bytes);
    expect(layout.headers.flat().map((p) => p.text)).toEqual(['Sarab Systems: Monthly report']);
    expect(layout.footers.flat().map((p) => p.text)).toEqual(['Fictional template made by hand for Almodeer’s tests. Sarab Systems is a fictional vendor.']);
    expect(layout.paragraphs.find((p) => p.text.startsWith('Period'))!.text).toBe('Period: 1 to 10 March 2027');
    // The logo, then the forecast drawn at the page's text width, the exact SVG packages/charts gives.
    const forecast = report.versions[0].blocks.find((b) => b.type === 'chart' && b.chart.kind === 'forecast');
    if (forecast?.type !== 'chart') throw new Error('no forecast');
    expect(layout.pictures.map((p) => p.alt)).toEqual(['Sarab Systems', forecast.chart.alt]);
    const check = checkTemplate(fixture('sarab-report.docx'));
    const room = check.ok ? check.info.fields.find((f) => f.name === 'chart.forecast')!.room : 0;
    expect(layout.pictures[1]!.svg).toBe(drawReportChart(forecast.chart, room, 'en').svg);
  });

  it('removes for a client what the client report does not carry, in Arabic, each value in its direction', async () => {
    const report = sampleReport('ar', 'client', LOGO);
    const { bytes, values } = await fillReportTemplate(fixture('sarab-report.docx'), report, pdf);
    expect(values['status.sentence']).toEqual({ kind: 'omit' });
    expect(values['chart.forecast']).toEqual({ kind: 'omit' });
    expect(readBackTemplate({ format: 'docx', bytes }, values, 'ar')).toEqual([]);
    const layout = readDocxLayout(bytes);
    expect(layout.pictures.map((p) => p.alt)).toEqual(['Sarab Systems']);
    expect(layout.headers.flat()[0]!.runs).toEqual([
      { text: 'Sarab Systems: ', rtl: false, lang: null },
      { text: 'تقرير التقدّم للعميل', rtl: true, lang: null },
    ]);
    const summary = layout.paragraphs.find((p) => p.text.startsWith('اكتمل'))!;
    expect(summary.rtl).toBe(true);
  });
});

describe('filling the PowerPoint fixture', { timeout: 120_000 }, () => {
  it('drops the budget forecast slide for a client audience and fills the rest', async () => {
    const report = sampleReport('en', 'client', LOGO);
    const { bytes, values } = await fillReportTemplate(fixture('sarab-steering.pptx'), report, pdf);
    expect(values['budget.forecast']).toEqual({ kind: 'omit' });
    expect(readBackTemplate({ format: 'pptx', bytes }, values, 'en')).toEqual([]);
    const slides = readPptx(bytes);
    expect(slides.map((s) => s.title)).toEqual(['Qamar patient portal', 'Milestones', 'Top risks', 'Decisions for the committee']);
    expect(slides[0]!.paragraphs.map((p) => p.text)).toContain('Steering committee, 10 March 2027');
    expect(slides[2]!.tables[0]!.rows[1]!.map((c) => c.text)).toEqual(['The testing release is planned for the wrong one of its two dates.', 'Likely and major', 'Layla Haddad']);
    const milestones = report.versions[0].blocks.find((b) => b.type === 'chart');
    if (milestones?.type !== 'chart') throw new Error('no chart');
    expect(slides[1]!.pictures[0]!.svg).toBe(values['chart.milestones']!.kind === 'image' ? values['chart.milestones']!.svg : null);
    expect(slides[1]!.pictures[0]!.alt).toBe(milestones.chart.alt);
  });

  it('keeps the budget forecast slide for the sponsor, and fills a .potx into a presentation', async () => {
    const files = unzipSync(fixture('sarab-steering.pptx'));
    files['[Content_Types].xml'] = strToU8(strFromU8(files['[Content_Types].xml']!).replace('presentationml.presentation.main+xml', 'presentationml.template.main+xml'));
    const report = sampleReport('ar', 'sponsor', LOGO);
    const { bytes, values } = await fillReportTemplate(zipSync(files), report, pdf);
    expect(strFromU8(unzipSync(bytes)['[Content_Types].xml']!)).toContain('presentationml.presentation.main+xml');
    expect(readBackTemplate({ format: 'pptx', bytes }, values, 'ar')).toEqual([]);
    const slides = readPptx(bytes);
    expect(slides.map((s) => s.title)).toContain('Budget forecast');
    // The template's one drawing, of the milestones, is a picture alone here too, since its words are Arabic.
    expect(slides.flatMap((s) => s.pictures).filter((p) => p.alt !== 'Sarab Systems').map((p) => [p.svg, p.png!.length > 1000])).toEqual([[null, true]]);
    expect(slides[0]!.paragraphs[0]).toMatchObject({ text: 'بوابة قمر للمرضى', rtl: true });
  });
});

describe('a PDF made with the Word template chosen', { timeout: 120_000 }, () => {
  it('is Almodeer’s layout carrying the template’s logo, colour and the plain text of its header and footer', async () => {
    const report = sampleReport('en', 'sponsor', LOGO);
    const branding = await templateBranding(fixture('sarab-report.docx'), report, pdf);
    expect(branding).toEqual({ logo: LOGO, accent: '0F6E6E', header: 'Sarab Systems: Monthly report', footer: 'Fictional template made by hand for Almodeer’s tests. Sarab Systems is a fictional vendor.' });
    const file = await renderReport(report, 'pdf', pdf, branding);
    expect(file.html).toContain('.foot div{border-top:.5mm solid #0F6E6E!important}');
    const read = await readPdf(file.bytes, { runningLines: true });
    if ('refused' in read) throw new Error('refused');
    expect(timesSaid(read.paragraphs, 'Sarab Systems: Monthly report')).toBe(read.pageCount);
    expect(await countPdfImages(file.bytes)).toBeGreaterThanOrEqual(1);
    expect(await readBackReport({ format: 'pdf', ...file }, report, pdf)).toEqual([]);
  });
});

describe('the organisation’s logo', () => {
  it('accepts the fixture wordmark and refuses what is not a PNG or JPEG, too large or the wrong size', async () => {
    expect(checkLogo(LOGO.data)).toEqual({ ok: true, type: 'png', width: 600, height: 200 });
    expect(checkLogo(fixture('sarab-report.pdf'))).toEqual({ ok: false, problem: { kind: 'not_image' } });
    expect(checkLogo(new Uint8Array(1024 * 1024 + 1))).toEqual({ ok: false, problem: { kind: 'too_large' } });
    const small = new Uint8Array(await pdf.png('<svg xmlns="http://www.w3.org/2000/svg" width="20" height="10"/>', 20, 10));
    // Chromium renders the fallback at twice the size: 40 by 20, under the 64 the longer side needs.
    const check = checkLogo(small);
    expect(check).toEqual({ ok: false, problem: { kind: 'size', size: 40 } });
    if (!check.ok) expect(logoProblemWords(check.problem, 'en')).toBe('The logo must be between 64 and 2,000 pixels on its longer side. This one is 40 pixels.');
  });
});
