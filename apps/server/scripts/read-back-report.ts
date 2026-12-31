/**
 * Reads report files downloaded from the app back against the report they were exported from, made
 * as the export route makes them (docs/reports-and-sponsor.md section 18.3, journeys C2 and C4). A
 * file in Almodeer's own layout is read back whole: every block's text, in its direction and its
 * language's column, no field left in braces, and each drawing one of the report's own charts. A file
 * filled from an organisation template is read back against the values the template is filled with,
 * and says which fields its audience left out; a PDF printed with a template says whether every page
 * carries the template's header, and whether the logo heads it.
 *
 * Usage: tsx scripts/read-back-report.ts <manifest.json>. The manifest names the person the files were
 * exported as, in their organisation, and each file: { userId, orgId, files: [{ path, report, format,
 * language, template }] }, template being the id of the organisation template chosen, or null. Prints
 * one line of JSON: for each file, its problems (none when it passed) and what it shows. Development
 * and CI only, with the server's DATABASE_URL, FILE_STORAGE_DIR and FILE_ENCRYPTION_KEY.
 */
import { readFileSync } from 'node:fs';
import { createDb, createPool, withContext } from '@almodeer/db';
import { readDocxLayout, readPdf, readPptx } from '@almodeer/documents';
import type { ReportLanguage } from '@almodeer/domain';
import { reportDocument } from '../src/delivery/document';
import { frozenContent, frozenLogo, readReport, readTemplates, reportFacts } from '../src/delivery/load';
import { DATE_MARKS } from '../src/exports/paper/word';
import { expectedCharts, expectedTexts, isDrawing, readBackDocx, readBackPdf, readBackPptx, readBackTemplate, timesSaid, type Drawing, type ReadBackProblem } from '../src/exports/readBack';
import { renderReport, type ReportDocument, type ReportFormat } from '../src/exports/report';
import { fillReportTemplate, templateBranding } from '../src/exports/reportTemplates';
import { PdfRenderer } from '../src/exports/render';
import { LocalEncryptedStore } from '../src/files';
import { todayOf } from '../src/living/load';

interface Manifest {
  userId: string;
  orgId: string;
  files: { path: string; report: string; format: ReportFormat; language: ReportLanguage; template: string | null }[];
}

interface ReadBack {
  path: string;
  problems: ReadBackProblem[];
  /** The fields of the template the report's audience left out, emptied or dropped. */
  omitted?: string[];
  /** A PowerPoint file's slide titles, in order; null for a slide with no title. */
  slides?: (string | null)[];
  /** A Word file's header lines. */
  headers?: string[];
  /** A PDF printed with a template: the header text, and whether every page carries it and the logo heads it. */
  header?: { text: string | null; everyPage: boolean; logo: boolean };
}

if (process.env.NODE_ENV === 'production') throw new Error('The read-back check is for development and CI only.');
function need(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}
if (!process.argv[2]) throw new Error('Name the manifest: tsx scripts/read-back-report.ts <manifest.json>');
const manifest = JSON.parse(readFileSync(process.argv[2], 'utf8')) as Manifest;
const pool = createPool(need('DATABASE_URL'), 2);
const db = createDb(pool);
const files = new LocalEncryptedStore(need('FILE_STORAGE_DIR'), need('FILE_ENCRYPTION_KEY'));
const pdf = new PdfRenderer(process.env.CHROMIUM_PATH);

/** Drawings in a file that are not among the report's own charts: a ring, or anything else drawn. */
const stray = (drawings: readonly { svg: string | null; png: Uint8Array | null }[], charts: readonly Drawing[]): ReadBackProblem[] => [
  ...drawings.filter((d) => !charts.some((c) => isDrawing(d, c))).map(() => ({ kind: 'chart' as const, language: null, text: 'A drawing that is not one of the report’s charts' })),
  ...(drawings.length === charts.length ? [] : [{ kind: 'chart' as const, language: null, text: `${drawings.length} drawings for ${charts.length} charts` }]),
];

async function readBack(file: Manifest['files'][number], doc: ReportDocument, template: Uint8Array | null): Promise<ReadBack> {
  const bytes = new Uint8Array(readFileSync(file.path));
  const base = { path: file.path };
  if (template && file.format !== 'pdf') {
    const { values } = await fillReportTemplate(template, doc, pdf);
    const omitted = Object.entries(values)
      .filter(([, v]) => v.kind === 'omit')
      .map(([name]) => name);
    const problems = readBackTemplate({ format: file.format, bytes }, values, doc.versions[0].language);
    if (file.format === 'pptx') return { ...base, problems, omitted, slides: readPptx(bytes).map((s) => s.title) };
    return { ...base, problems, omitted, headers: readDocxLayout(bytes).headers.flat().map((p) => p.text) };
  }
  const texts = expectedTexts(doc, file.format);
  const charts = await expectedCharts(doc, file.format, pdf);
  // The organisation's logo is a picture of its own, and so are the marks on a Word file's line of dates.
  const { logo } = doc;
  const drawings = <P extends { svg: string | null; png: Uint8Array | null }>(pictures: readonly P[]) => pictures.filter((p) => !logo || !isDrawing(p, { svg: null, png: logo.data }));
  if (file.format === 'docx') return { ...base, problems: [...readBackDocx(bytes, texts, charts), ...stray(drawings(readDocxLayout(bytes).pictures).filter((p) => p.svg === null || !DATE_MARKS.includes(p.svg)), charts)] };
  if (file.format === 'pptx') return { ...base, problems: [...readBackPptx(bytes, texts, charts), ...stray(drawings(readPptx(bytes).flatMap((s) => s.pictures)), charts)] };
  // The page Chromium printed is the same for the same report and branding; the PDF itself must hold every text.
  const branding = template ? await templateBranding(template, doc, pdf) : undefined;
  const html = (await renderReport(doc, 'pdf', pdf, branding)).html!;
  const problems = [...(await readBackPdf(bytes, html, texts, charts, { pair: doc.versions.length > 1 })), ...stray([...html.matchAll(/<svg[\s\S]*?<\/svg>/g)].map((m) => ({ svg: m[0], png: null })), charts)];
  if (!branding) return { ...base, problems };
  const read = await readPdf(bytes, { runningLines: true });
  const everyPage = !('refused' in read) && branding.header !== null && timesSaid(read.paragraphs, branding.header) === read.pageCount;
  return { ...base, problems, header: { text: branding.header, everyPage, logo: branding.logo !== null && html.includes('data:image/') } };
}

try {
  const results: ReadBack[] = [];
  for (const file of manifest.files) {
    const { doc, template } = await withContext(db, { userId: manifest.userId, orgId: manifest.orgId }, async (tx) => {
      const row = await readReport(tx, file.report);
      if (!row) throw new Error(`No report ${file.report} for this reader`);
      const facts = await reportFacts(tx, row, await todayOf(tx, row.project_id, process.env.ALMODEER_TODAY));
      const content = frozenContent(row);
      const chosen = file.template ? (await readTemplates(tx, { id: file.template }))[0] : null;
      if (file.template && !chosen) throw new Error(`No template ${file.template}`);
      return {
        doc: reportDocument(content, facts, file.language, await frozenLogo(files, content.logo, facts.names.organisation)),
        template: chosen ? await files.get(chosen.file_key) : null,
      };
    });
    results.push(await readBack(file, doc, template));
  }
  console.log(JSON.stringify(results));
} finally {
  await pdf.stop();
  await pool.end();
}
