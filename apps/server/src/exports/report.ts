/**
 * A report as exported (docs/reports-and-sponsor.md sections 12.1 to 12.4 and 12.7): a title and its
 * period, lines under them, and a list of blocks (headings, paragraphs, figures, lists, tables and
 * charts) in one language, or in English and Arabic block by block for "both side by side". Report
 * composition maps a report's content onto this; this module turns it into files:
 *
 * - PDF from the report's paper (exports/paper), the sheet its page in the app and its live link show;
 *   it carries a chosen template's branding;
 * - Word in Almodeer's own layout, through the same ExportDoc pipeline as every other export
 *   (`exportDocOf`), side by side on A4 across for both languages;
 * - PowerPoint, one slide per heading, two columns for both languages (`reportDeck`);
 * - an organisation's Word or PowerPoint template, filled (reportTemplates.ts).
 *
 * Every chart is drawn by `drawReportChart` at the width its place gives. Figures edited by hand carry
 * their note, and sources their end notes, only where the composition gives them: exports to our own
 * side do, a client's export does not (section 12.4).
 */
import { type PptxBlock, type PptxDeck, type PptxParagraph, type PptxSlide, writePptx } from '@almodeer/documents';
import { interpolate, lineDirection, messages, type Locale } from '@almodeer/i18n';
import { paperPdf } from './paper/pdf';
import { namesOn, paperVersions, type PaperVersion } from './paper/versions';
import { directedRuns, officeSvg, renderDocx, renderDocxPair, withPngs, type ExportBlock, type ExportBranding, type ExportDoc, type PdfRenderer } from './render';
import { CHART_FIELD, CHART_WIDTH, drawReportChart, type ReportChart } from './reportCharts';
import { audienceMayCarry, type BlockField, type ReportAudience, type TextField } from './reportFields';

export interface ReportFigure {
  label: string;
  value: string;
  /** Set when a manager changed the figure by hand: the value Almodeer computed, and who changed it. */
  edited: { computed: string; by: string } | null;
  /** Where the figure came from, in words, printed as an end note; null where the export carries no sources. */
  source: string | null;
}

export type ReportBlock =
  | { type: 'heading'; text: string }
  | { type: 'paragraph'; text: string; field?: 'summary' }
  | { type: 'figures'; figures: ReportFigure[]; field?: BlockField }
  | { type: 'list'; items: string[]; field?: BlockField }
  | { type: 'table'; header: string[]; rows: string[][]; field?: BlockField }
  | { type: 'chart'; chart: ReportChart };

export interface ReportVersion {
  language: Locale;
  title: string;
  /** "25 February to 10 March 2027": printed as "Period: …". */
  period: string;
  /** Lines under the title and period, worded: "Prepared on 10 March 2027", "Approved by Layla Haddad on 10 March 2027". */
  meta: string[];
  blocks: ReportBlock[];
  footer: string;
  /** The text of each template field this version fills (section 12.6), in its language. */
  fields: Partial<Record<TextField, string>>;
}

export interface ReportLogo {
  data: Uint8Array;
  type: 'png' | 'jpeg';
  width: number;
  height: number;
  alt: string;
}

export interface ReportDocument {
  audience: ReportAudience;
  /** One version, or the English then the Arabic for both side by side, with the same blocks in the same order. */
  versions: [ReportVersion] | [ReportVersion, ReportVersion];
  /** The papers its approval covers, one for each version; none for a report approved before there were any, whose blocks are set on the sheet instead. */
  papers?: PaperVersion[];
  /** The paper must be one page, as the sponsor's is. */
  onePage?: boolean;
  /** The organisation's logo, when one is uploaded: it heads Almodeer's layouts and fills {{org.logo}}. */
  logo: ReportLogo | null;
}

export type ReportFormat = 'pdf' | 'docx' | 'pptx';

export const REPORT_MEDIA_TYPES: Record<ReportFormat, string> = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
};

/** The field a block fills in a template, if any. */
export function blockField(block: ReportBlock): string | null {
  if (block.type === 'chart') return CHART_FIELD[block.chart.kind];
  if (block.type === 'heading') return null;
  return block.field ?? null;
}

/**
 * Refuses a report that carries what its audience may never receive (section 12.3): the budget for
 * the team, what the project manager needs from the sponsor for a client. Composition leaves these
 * out; this keeps a mistake there from reaching a file.
 */
export function assertAudience(report: ReportDocument): void {
  for (const v of report.versions) {
    for (const b of v.blocks) {
      const field = blockField(b);
      if (field && !audienceMayCarry(report.audience, field)) throw new Error(`A ${report.audience} report cannot carry ${field}`);
    }
    for (const [field, value] of Object.entries(v.fields)) {
      if (value && !audienceMayCarry(report.audience, field)) throw new Error(`A ${report.audience} report cannot carry ${field}`);
    }
  }
  for (const { paper } of report.papers ?? []) {
    for (const key of paper.parts.flatMap((p) => p.blocks)) if (!audienceMayCarry(report.audience, key)) throw new Error(`A ${report.audience} report's paper cannot carry ${key}`);
  }
  const [en, ar] = report.versions;
  if (ar) {
    if (en.language !== 'en' || ar.language !== 'ar') throw new Error('Both side by side takes the English version, then the Arabic one');
    if (en.blocks.map((b) => b.type).join() !== ar.blocks.map((b) => b.type).join()) throw new Error('The two languages do not have the same blocks');
  }
}

/** Each figure with a source gets the next end-note number, in the order the figures come. */
function noteNumbers(v: ReportVersion): Map<ReportFigure, number> {
  const numbers = new Map<ReportFigure, number>();
  for (const b of v.blocks) if (b.type === 'figures') for (const f of b.figures) if (f.source) numbers.set(f, numbers.size + 1);
  return numbers;
}

/** The note beside a figure edited by hand, in the version's language. */
export const editedNote = (language: Locale, edited: NonNullable<ReportFigure['edited']>) => interpolate(messages(language).reportFiles.editedNote, { name: edited.by, value: edited.computed });

/** The period line under the title. */
export const periodLine = (v: ReportVersion) => interpolate(messages(v.language).reportFiles.period, { period: v.period });

/**
 * A version as an ExportDoc for Word and PDF: a section per heading, figures with their notes and
 * end-note numbers, charts drawn at `chartWidth`, and the end notes as a last section.
 */
export function exportDocOf(v: ReportVersion, options: { chartWidth: number; landscape: boolean; branding: ExportBranding | null }): ExportDoc {
  const notes = noteNumbers(v);
  const sections: ExportDoc['sections'] = [];
  let current: ExportDoc['sections'][number] = { heading: '', blocks: [] };
  const push = (b: ExportBlock) => current.blocks.push(b);
  for (const b of v.blocks) {
    switch (b.type) {
      case 'heading':
        if (current.heading || current.blocks.length > 0) sections.push(current);
        current = { heading: b.text, blocks: [] };
        break;
      case 'paragraph':
        push({ type: 'paragraph', text: b.text, sources: null });
        break;
      case 'list':
        push({ type: 'list', items: b.items.map((text) => ({ text, sources: null })) });
        break;
      case 'table':
        push({ type: 'table', header: b.header, rows: b.rows });
        break;
      case 'figures':
        push({ type: 'figures', rows: b.figures.map((f) => ({ label: f.label, value: f.value, note: f.edited ? editedNote(v.language, f.edited) : null, ref: notes.get(f) ?? null })) });
        break;
      case 'chart': {
        const drawn = drawReportChart(b.chart, options.chartWidth, v.language);
        push({ type: 'visual', svg: drawn.svg, alt: b.chart.alt, width: drawn.width, height: drawn.height });
        break;
      }
    }
  }
  if (current.heading || current.blocks.length > 0) sections.push(current);
  if (notes.size > 0) {
    sections.push({ heading: messages(v.language).reportFiles.sources, blocks: [{ type: 'list', items: [...notes].map(([f, n]) => ({ text: `[${n}] ${f.source}`, sources: null })) }] });
  }
  return { language: v.language, title: v.title, meta: [periodLine(v), ...v.meta], sections, footer: v.footer, landscape: options.landscape, branding: options.branding };
}

// ---------------------------------------------------------------------------------------------
// PowerPoint.

/** A paragraph in the direction of its own text, an isolated part in its own as a run of its own. */
export function slideParagraph(text: string, base: 'ltr' | 'rtl', extra: Partial<PptxParagraph> = {}): PptxParagraph {
  return { runs: directedRuns(text, base), rtl: lineDirection(text, base) === 'rtl', ...extra };
}

/** The slide blocks of a version's blocks, its charts' PNGs looked up by their SVG. */
function slideBlocks(blocks: readonly ReportBlock[], v: ReportVersion, chartWidth: number, pngs: ReadonlyMap<string, Uint8Array>, notes: Map<ReportFigure, number>): PptxBlock[] {
  const base = v.language === 'ar' ? 'rtl' : 'ltr';
  const out: PptxBlock[] = [];
  for (const b of blocks) {
    switch (b.type) {
      case 'heading':
        break;
      case 'paragraph':
        out.push({ type: 'text', paragraphs: [slideParagraph(b.text, base)] });
        break;
      case 'list':
        out.push({ type: 'text', paragraphs: b.items.map((item) => slideParagraph(item, base, { bullet: true })) });
        break;
      case 'table':
        out.push({ type: 'table', header: b.header.map((h) => slideParagraph(h, base)), rows: b.rows.map((r) => r.map((c) => slideParagraph(c, base))), rtl: base === 'rtl' });
        break;
      case 'figures':
        out.push({
          type: 'text',
          paragraphs: b.figures.flatMap((f) => {
            const ref = notes.get(f);
            const label = slideParagraph(`${f.label}: `, base);
            // The value is a run of its own, in its own direction, so an amount reads right in either language.
            const line: PptxParagraph = {
              ...label,
              runs: [...label.runs, { text: f.value, rtl: lineDirection(f.value, base) === 'rtl', bold: true }, ...(ref ? [{ text: ` [${ref}]`, rtl: label.rtl }] : [])],
            };
            return f.edited ? [line, slideParagraph(editedNote(v.language, f.edited), base, { size: 12, color: '5B5B66' })] : [line];
          }),
        });
        break;
      case 'chart': {
        const drawn = drawReportChart(b.chart, chartWidth, v.language);
        out.push({ type: 'image', svg: officeSvg(drawn.svg), png: pngs.get(drawn.svg)!, width: drawn.width, height: drawn.height, alt: b.chart.alt, rtl: base === 'rtl' });
        break;
      }
    }
  }
  return out;
}

/** The charts a deck draws, each at the width its column gives, so their PNGs can be made first. */
export function deckCharts(report: ReportDocument): { svg: string; width: number; height: number }[] {
  const width = report.versions.length > 1 ? CHART_WIDTH.slideColumn : CHART_WIDTH.slide;
  return report.versions.flatMap((v) => v.blocks.flatMap((b) => (b.type === 'chart' ? [drawReportChart(b.chart, width, v.language)] : [])));
}

/**
 * The report as a deck in Almodeer's own layout: a title slide with the period and the lines under
 * the title, then a slide for each heading with its blocks, then the end notes. Both languages share
 * each slide in two columns, English on the left, the title naming both.
 */
export function reportDeck(report: ReportDocument, pngs: ReadonlyMap<string, Uint8Array>): PptxDeck {
  const versions = report.versions;
  const chartWidth = versions.length > 1 ? CHART_WIDTH.slideColumn : CHART_WIDTH.slide;
  const notes = versions.map(noteNumbers);
  // Each version cut at its headings: the blocks before the first heading go on the title slide.
  const parts = versions.map((v) => {
    const out: { heading: string | null; blocks: ReportBlock[] }[] = [{ heading: null, blocks: [] }];
    for (const b of v.blocks) {
      if (b.type === 'heading') out.push({ heading: b.text, blocks: [] });
      else out[out.length - 1]!.blocks.push(b);
    }
    return out;
  });
  const continuation = new Map<PptxParagraph, PptxParagraph>();
  const titled = (texts: string[]): PptxParagraph => {
    const title = titleParagraph(texts, versions);
    continuation.set(title, titleParagraph(texts.map((t, i) => interpolate(messages(versions[i]!.language).reportFiles.continued, { title: t })), versions));
    return title;
  };
  const slides: PptxSlide[] = [];
  slides.push({
    title: titled(versions.map((v) => v.title)),
    columns: versions.map((v, i) => [
      { type: 'text' as const, paragraphs: [periodLine(v), ...v.meta].map((line) => slideParagraph(line, v.language === 'ar' ? 'rtl' : 'ltr', { size: 18 })) },
      ...slideBlocks(parts[i]![0]!.blocks, v, chartWidth, pngs, notes[i]!),
    ]),
  });
  for (let s = 1; s < parts[0]!.length; s++) {
    slides.push({
      title: titled(versions.map((_, i) => parts[i]![s]!.heading ?? '')),
      columns: versions.map((v, i) => slideBlocks(parts[i]![s]!.blocks, v, chartWidth, pngs, notes[i]!)),
    });
  }
  if (notes.some((n) => n.size > 0)) {
    slides.push({
      title: titled(versions.map((v) => messages(v.language).reportFiles.sources)),
      columns: versions.map((v, i) => [{ type: 'text' as const, paragraphs: [...notes[i]!].map(([f, n]) => slideParagraph(`[${n}] ${f.source}`, v.language === 'ar' ? 'rtl' : 'ltr', { size: 12 })) }]),
    });
  }
  const logo = report.logo ? { svg: null, png: report.logo.data, width: report.logo.width, height: report.logo.height, alt: report.logo.alt } : null;
  return { title: versions.map((v) => v.title).join(' · '), slides, continued: (t) => continuation.get(t) ?? t, logo };
}

/** A slide's title in one language, or both joined, each part in its own direction. */
function titleParagraph(texts: string[], versions: readonly ReportVersion[]): PptxParagraph {
  if (texts.length === 1) return slideParagraph(texts[0]!, versions[0]!.language === 'ar' ? 'rtl' : 'ltr');
  return { runs: texts.flatMap((t, i) => [...(i > 0 ? [{ text: ' · ', rtl: false }] : []), { text: t, rtl: lineDirection(t, versions[i]!.language === 'ar' ? 'rtl' : 'ltr') === 'rtl' }]), rtl: false };
}

// ---------------------------------------------------------------------------------------------
// Files.

export interface RenderedReport {
  bytes: Uint8Array;
  /** The page Chromium printed, for a PDF; the read-back checks its charts against fresh drawings. */
  html: string | null;
}

/** The organisation's logo as an ExportDoc's branding, with a template's colour, header and footer when one is chosen. */
export function brandingOf(report: ReportDocument, template: { accent: string | null; header: string | null; footer: string | null } | null): ExportBranding | null {
  if (!report.logo && !template) return null;
  return { logo: report.logo, accent: template?.accent ?? null, header: template?.header ?? null, footer: template?.footer ?? null };
}

/**
 * Writes a report in Almodeer's own layout. `branding` carries a chosen template's colour, header and
 * footer onto the PDF; Word and PowerPoint in Almodeer's layout show the logo only.
 */
export async function renderReport(report: ReportDocument, format: ReportFormat, pdf: PdfRenderer, branding: ExportBranding | null = brandingOf(report, null)): Promise<RenderedReport> {
  assertAudience(report);
  const pair = report.versions.length > 1;
  if (format === 'pptx') {
    const charts = deckCharts(report);
    const pngs = new Map<string, Uint8Array>();
    for (const c of charts) if (!pngs.has(c.svg)) pngs.set(c.svg, new Uint8Array(await pdf.png(c.svg, c.width, c.height)));
    return { bytes: writePptx(reportDeck(report, pngs)), html: null };
  }
  if (format === 'docx') {
    const docs = report.versions.map((v) => exportDocOf(v, { chartWidth: pair ? CHART_WIDTH.pageColumn : CHART_WIDTH.page, landscape: pair, branding: brandingOf(report, null) }));
    const drawn = await Promise.all(docs.map((d) => withPngs(d, pdf)));
    const bytes = pair ? await renderDocxPair(drawn[0]!, drawn[1]!) : await renderDocx(drawn[0]!);
    return { bytes: new Uint8Array(bytes), html: null };
  }
  const dress = { ...namesOn(report), logo: report.logo, accent: branding?.accent ?? null, header: branding?.header ?? null, footer: branding?.footer ?? null };
  const { bytes, html } = await paperPdf(paperVersions(report), dress, report.onePage ?? false, pdf);
  return { bytes: new Uint8Array(bytes), html };
}
