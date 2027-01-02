/**
 * Organisation templates for reports (docs/reports-and-sponsor.md section 12.6), on the server side:
 * checking an upload against the fields Almodeer fills, with each refusal worded for the reader;
 * checking the organisation's logo; filling a chosen template from a report; and the branding a
 * Word template gives the PDF, which is always printed in Almodeer's own layout (section 12.7).
 *
 * A template field the report does not carry, or its audience may never receive, is filled as left
 * out: its paragraph or text box goes, and a slide left with no field is dropped.
 */
import { fillPlainText, fillTemplate, imageInfo, readTemplate, type FieldPlace, type FillText, type FillValue, type TemplateInfo } from '@almodeer/documents';
import { interpolate, lineDirection, messages, type Locale } from '@almodeer/i18n';
import { officeSvg, type PdfRenderer } from './render';
import { assertAudience, brandingOf, type ReportBlock, type ReportDocument, type ReportVersion } from './report';
import { CHART_FIELD, drawReportChart } from './reportCharts';
import { audienceMayCarry, fieldKind, splitField, type TextField } from './reportFields';

export type TemplateProblem =
  | { kind: 'pdf' | 'encrypted' | 'macros' | 'too_large' | 'unsupported' | 'unreadable' | 'no_fields' }
  | { kind: 'unknown_field'; field: string }
  | { kind: 'not_alone'; field: string; place: FieldPlace };

/** A template's languages: both side by side when it holds `.en` and `.ar` fields, one of them when only that one, otherwise any one. */
export type TemplateLanguages = 'en' | 'ar' | 'both' | 'one';

export type TemplateCheck = { ok: true; info: TemplateInfo; fields: string[]; languages: TemplateLanguages } | { ok: false; problems: TemplateProblem[] };

/** Checks an uploaded template: its format by content, then every field against the fields Almodeer fills. `read`: what was read of it, where it was read apart. */
export function checkTemplate(bytes: Uint8Array, read = readTemplate(bytes)): TemplateCheck {
  if ('refused' in read) return { ok: false, problems: [{ kind: read.refused }] };
  if (read.fields.length === 0) return { ok: false, problems: [{ kind: 'no_fields' }] };
  const problems: TemplateProblem[] = [];
  const unknown = new Set<string>();
  for (const f of read.fields) {
    const kind = fieldKind(f.name);
    if (!kind) {
      if (!unknown.has(f.name)) problems.push({ kind: 'unknown_field', field: `{{${f.name}}}` });
      unknown.add(f.name);
    } else if (kind !== 'text' && !f.alone) problems.push({ kind: 'not_alone', field: `{{${f.name}}}`, place: f.place });
  }
  if (problems.length > 0) return { ok: false, problems };
  const fields = [...new Set(read.fields.map((f) => f.name))];
  const has = (language: 'en' | 'ar') => fields.some((f) => splitField(f).language === language);
  const languages: TemplateLanguages = has('en') && has('ar') ? 'both' : has('en') ? 'en' : has('ar') ? 'ar' : 'one';
  return { ok: true, info: read, fields, languages };
}

/** Why a template was refused, in the reader's language. */
export function templateProblemWords(problem: TemplateProblem, locale: Locale): string {
  const t = messages(locale).reportFiles.templates;
  switch (problem.kind) {
    case 'pdf':
      return t.pdf;
    case 'encrypted':
      return t.encrypted;
    case 'macros':
      return t.macros;
    case 'too_large':
      return t.tooLarge;
    case 'unsupported':
      return t.unsupported;
    case 'unreadable':
      return t.unreadable;
    case 'no_fields':
      return t.noFields;
    case 'unknown_field':
      return interpolate(t.unknownField, { field: problem.field });
    case 'not_alone': {
      const place = problem.place.part === 'page' || problem.place.part === 'slide' ? interpolate(t.place[problem.place.part], { n: problem.place.number }) : t.place[problem.place.part];
      return interpolate(t.notAlone, { field: problem.field, place });
    }
  }
}

export const MAX_LOGO_BYTES = 1024 * 1024;

export type LogoProblem = { kind: 'not_image' } | { kind: 'too_large' } | { kind: 'size'; size: number };

/** Checks the organisation's logo by its content: PNG or JPEG, at most 1 MB, 64 to 2,000 pixels on its longer side. */
export function checkLogo(bytes: Uint8Array): { ok: true; type: 'png' | 'jpeg'; width: number; height: number } | { ok: false; problem: LogoProblem } {
  if (bytes.byteLength > MAX_LOGO_BYTES) return { ok: false, problem: { kind: 'too_large' } };
  const info = imageInfo(bytes);
  if (!info) return { ok: false, problem: { kind: 'not_image' } };
  const longer = Math.max(info.width, info.height);
  if (longer < 64 || longer > 2000) return { ok: false, problem: { kind: 'size', size: longer } };
  return { ok: true, ...info };
}

export function logoProblemWords(problem: LogoProblem, locale: Locale): string {
  const t = messages(locale).reportFiles.logo;
  if (problem.kind === 'size') return interpolate(t.size, { size: problem.size });
  return problem.kind === 'too_large' ? t.tooLarge : t.notImage;
}

// ---------------------------------------------------------------------------------------------
// Filling.

const fillText = (text: string, v: ReportVersion): FillText => ({ text, rtl: lineDirection(text, v.language === 'ar' ? 'rtl' : 'ltr') === 'rtl' });

/** The version a field fills from: its own language's for a `.en` or `.ar` field, the first otherwise. */
function versionFor(report: ReportDocument, name: string): ReportVersion | null {
  const { language } = splitField(name);
  return language ? (report.versions.find((v) => v.language === language) ?? null) : report.versions[0];
}

/** The block of a version that fills a field. */
function blockFor(v: ReportVersion, base: string): ReportBlock | undefined {
  return v.blocks.find((b) => (b.type === 'chart' ? CHART_FIELD[b.chart.kind] === base : b.type !== 'heading' && b.field === base));
}

/** The text a version gives a text field: its own words, or for the summary its summary paragraph. */
function textFor(v: ReportVersion, base: string): string | null {
  const own = v.fields[base as TextField];
  if (own) return own;
  const block = blockFor(v, base);
  return block?.type === 'paragraph' ? block.text : null;
}

/** The size a logo is placed at in a template: 60 pixels high, at most 240 wide. */
function logoSize(width: number, height: number): { width: number; height: number } {
  const scale = Math.min(60 / height, 240 / width);
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

/**
 * Every field of a template with its value from the report. Charts are drawn at the width of their
 * place in the template, and their PNG fallbacks rendered by Chromium.
 */
export async function templateValues(info: TemplateInfo, report: ReportDocument, pdf: PdfRenderer): Promise<Record<string, FillValue>> {
  const values: Record<string, FillValue> = {};
  for (const field of info.fields) {
    if (values[field.name]) continue;
    const { base } = splitField(field.name);
    const v = versionFor(report, field.name);
    const kind = fieldKind(field.name);
    if (!v || !kind || !audienceMayCarry(report.audience, base)) {
      values[field.name] = { kind: 'omit' };
      continue;
    }
    if (kind === 'text') {
      const text = textFor(v, base);
      values[field.name] = text ? { kind: 'text', ...fillText(text, v) } : { kind: 'omit' };
      continue;
    }
    if (base === 'org.logo') {
      values[field.name] = report.logo ? { kind: 'image', png: report.logo.data, svg: null, ...logoSize(report.logo.width, report.logo.height), alt: report.logo.alt } : { kind: 'omit' };
      continue;
    }
    const block = blockFor(v, base);
    if (!block) {
      values[field.name] = { kind: 'omit' };
      continue;
    }
    switch (block.type) {
      case 'chart': {
        const drawn = drawReportChart(block.chart, field.room, v.language);
        values[field.name] = { kind: 'image', png: new Uint8Array(await pdf.png(drawn.svg, drawn.width, drawn.height)), svg: officeSvg(drawn.svg), width: drawn.width, height: drawn.height, alt: block.chart.alt };
        break;
      }
      case 'list':
        values[field.name] = { kind: 'list', items: block.items.map((i) => fillText(i, v)) };
        break;
      case 'table':
        values[field.name] = { kind: 'table', header: block.header.map((h) => fillText(h, v)), rows: block.rows.map((r) => r.map((c) => fillText(c, v))), rtl: v.language === 'ar' };
        break;
      case 'figures':
        values[field.name] = { kind: 'table', header: [], rows: block.figures.map((f) => [fillText(f.label, v), fillText(f.value, v)]), rtl: v.language === 'ar' };
        break;
      case 'paragraph':
        values[field.name] = { kind: 'list', items: [fillText(block.text, v)] };
        break;
    }
  }
  return values;
}

/** Fills a chosen Word or PowerPoint template from a report: a .docx, or a .pptx for a .pptx or .potx. */
export async function fillReportTemplate(template: Uint8Array, report: ReportDocument, pdf: PdfRenderer): Promise<{ bytes: Uint8Array; values: Record<string, FillValue> }> {
  assertAudience(report);
  const check = checkTemplate(template);
  if (!check.ok) throw new Error(`The template cannot be filled: ${check.problems.map((p) => p.kind).join(', ')}`);
  const values = await templateValues(check.info, report, pdf);
  const language = report.versions[0].language;
  const bytes = fillTemplate(template, values, { continued: (title) => interpolate(messages(language).reportFiles.continued, { title }) });
  return { bytes, values };
}

/**
 * The branding a chosen template gives the PDF (section 12.7): the organisation's logo, the template's
 * accent colour, and the plain text of a Word template's first header and footer with its fields
 * filled. The PDF keeps Almodeer's own layout and bundled faces.
 */
export async function templateBranding(template: Uint8Array, report: ReportDocument, pdf: PdfRenderer) {
  const check = checkTemplate(template);
  if (!check.ok) throw new Error(`The template cannot be used: ${check.problems.map((p) => p.kind).join(', ')}`);
  const values = await templateValues({ ...check.info, fields: check.info.fields.filter((f) => fieldKind(f.name) === 'text') }, report, pdf);
  const plain = (text: string | null) => (text ? fillPlainText(text, values) || null : null);
  return brandingOf(report, { accent: check.info.accent, header: plain(check.info.header), footer: plain(check.info.footer) });
}
