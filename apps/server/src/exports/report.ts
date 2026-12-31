/**
 * A report as exported (docs/reports-and-sponsor.md sections 12.1 to 12.4 and 12.7): a title and its
 * period, lines under them, and a list of blocks (headings, paragraphs, figures, lists, tables and
 * charts) in one language, or in English and Arabic block by block for "both side by side". Report
 * composition maps a report's content onto this; this module turns it into files:
 *
 * - PDF, Word and PowerPoint from the report's paper (exports/paper), the sheet its page in the app and its
 *   live link show, the two languages side by side for both; PDF and Word carry a chosen template's branding;
 * - an organisation's Word or PowerPoint template, filled (reportTemplates.ts).
 *
 * Every chart is drawn by `drawReportChart` at the width its place gives. Figures edited by hand carry
 * their note, and sources are named, only where the composition gives them: exports to our own side do,
 * a client's export does not (section 12.4).
 */
import { interpolate, messages, type Locale } from '@almodeer/i18n';
import { paperPdf } from './paper/pdf';
import { paperPptx } from './paper/slides';
import { paperDocx } from './paper/word';
import { namesOn, paperVersions, type PaperVersion } from './paper/versions';
import type { ExportBranding, PdfRenderer } from './render';
import { CHART_FIELD, type ReportChart } from './reportCharts';
import { audienceMayCarry, type BlockField, type ReportAudience, type TextField } from './reportFields';

export interface ReportFigure {
  label: string;
  value: string;
  /** Set when a manager changed the figure by hand: the value Almodeer computed, and who changed it. */
  edited: { computed: string; by: string } | null;
  /** Where the figure came from, in words, named at the end of the paper; null where the export carries no sources. */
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
  /** That it takes the place of a version somebody may have read. */
  corrected: string | null;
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

/** The note beside a figure edited by hand, in the version's language. */
export const editedNote = (language: Locale, edited: NonNullable<ReportFigure['edited']>) => interpolate(messages(language).reportFiles.editedNote, { name: edited.by, value: edited.computed });

export interface RenderedReport {
  bytes: Uint8Array;
  /** The page Chromium printed, for a PDF; the read-back checks its charts against fresh drawings. */
  html: string | null;
}

/** The organisation's logo, with a template's colour, header and footer when one is chosen. */
export function brandingOf(report: ReportDocument, template: { accent: string | null; header: string | null; footer: string | null } | null): ExportBranding | null {
  if (!report.logo && !template) return null;
  return { logo: report.logo, accent: template?.accent ?? null, header: template?.header ?? null, footer: template?.footer ?? null };
}

/**
 * Writes a report in Almodeer's own layout. `branding` carries a chosen template's colour, header and
 * footer onto the PDF and the Word file; slides in Almodeer's layout show the logo only.
 */
export async function renderReport(report: ReportDocument, format: ReportFormat, pdf: PdfRenderer, branding: ExportBranding | null = brandingOf(report, null)): Promise<RenderedReport> {
  assertAudience(report);
  const dress = { ...namesOn(report), logo: report.logo, accent: branding?.accent ?? null, header: branding?.header ?? null, footer: branding?.footer ?? null };
  if (format === 'pptx') return { bytes: await paperPptx(paperVersions(report), dress, pdf), html: null };
  if (format === 'docx') return { bytes: new Uint8Array(await paperDocx(paperVersions(report), dress, report.onePage ?? false, pdf)), html: null };
  const { bytes, html } = await paperPdf(paperVersions(report), dress, report.onePage ?? false, pdf);
  return { bytes: new Uint8Array(bytes), html };
}
