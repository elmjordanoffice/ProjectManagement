/**
 * Writing an exported document: laid out first as plain blocks with headings in the chosen
 * language, then written as a .docx with the `docx` library or printed to PDF by headless Chromium,
 * which shapes Arabic correctly, with IBM Plex Sans Arabic embedded. Each paragraph and cell takes
 * its direction from its own text, so an English fact in an Arabic document, or the reverse, reads
 * correctly.
 *
 * Reports (docs/reports-and-sponsor.md section 12.7) add three things to the same pipeline: figures,
 * each with the note beside one edited by hand; branding from an organisation template (its logo,
 * its accent colour on headings when that reaches 4.5:1 against white, and the plain text of its
 * header and footer, run on every page of the PDF); and English and Arabic side by side, block by
 * block, on A4 across (`renderDocxPair`, `renderHtmlPair`).
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  HeadingLevel,
  ImageRun,
  Packer,
  PageNumber,
  PageOrientation,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import { chromium, type Browser } from 'playwright-core';
import { ISOLATE_END, ISOLATE_START, messages, textDirection, type Locale } from '@almodeer/i18n';
import { contrastRatio } from '@almodeer/tokens';

export type ExportBlock =
  | { type: 'paragraph'; text: string; sources: string | null }
  | { type: 'list'; items: { text: string; sources: string | null }[] }
  | { type: 'table'; header: string[]; rows: string[][] }
  | { type: 'note'; text: string }
  /** Label and value pairs, such as the amount and the clause it rests on. */
  | { type: 'fields'; rows: { label: string; value: string }[] }
  /** A space for each party to sign, under its heading. */
  | { type: 'signatures'; parties: { heading: string; lines: string[] }[] }
  /**
   * A visual drawn by packages/charts as SVG, the same drawing the app shows (docs/design-system.md
   * section 14.6), with its text equivalent as alternative text. Word embeds the SVG with a PNG
   * fallback made from it (`withPngs`), scaled to the page's width; a visual without one is left out
   * of the Word file.
   */
  | { type: 'visual'; svg: string; alt: string; width: number; height: number; png?: Uint8Array }
  /**
   * A report's figures: each label and value, with the note beside a figure edited by hand and the
   * number of its end note, where the export carries them (docs/reports-and-sponsor.md section 12.4).
   */
  | { type: 'figures'; rows: { label: string; value: string; note: string | null; ref: number | null }[] };

/** An organisation's branding on an export: its logo, and from a chosen template its accent colour and header and footer text. */
export interface ExportBranding {
  logo: { data: Uint8Array; type: 'png' | 'jpeg'; width: number; height: number; alt: string } | null;
  /** Six hex digits. Headings take it when it reaches 4.5:1 against white; otherwise it marks the rules only. */
  accent: string | null;
  /** Plain text run at the top and the foot of every page of the PDF. */
  header: string | null;
  footer: string | null;
}

/** Whether an accent colour is dark enough to set headings in: 4.5:1 against white. */
export const accentForHeadings = (accent: string) => contrastRatio(`#${accent}`, '#FFFFFF') >= 4.5;

export interface ExportDoc {
  language: Locale;
  title: string;
  meta: string[];
  /** Said in bold under the details, before the sections: for a Schedule baseline whose dates assume late work catches up. */
  warning?: string | null;
  sections: { heading: string; blocks: ExportBlock[] }[];
  footer: string;
  /** Printed across the page, for a table too wide to read upright (a matrix with many people). */
  landscape: boolean;
  branding?: ExportBranding | null;
}

/**
 * The direction a line of an export runs in: a leading right-to-left or Arabic letter mark decides it,
 * as Arabic amounts carry one ("‏3,600,000.00 SAR") so they sit right in Arabic text; otherwise its
 * first strong character outside an isolated part, falling back to the document's direction.
 */
export function directionOf(text: string, base: 'ltr' | 'rtl'): 'ltr' | 'rtl' {
  if (/^[\u200f\u061c]/.test(text)) return 'rtl';
  if (text.startsWith('\u200e')) return 'ltr';
  return textDirection(text, base);
}

/** Tables with more columns than this are printed in a smaller type, across the page. */
export const WIDE_TABLE = 8;

const ISOLATED = new RegExp(`${ISOLATE_START}([^${ISOLATE_START}${ISOLATE_END}]*)${ISOLATE_END}`, 'g');

/** A text cut where an isolated part starts and ends, the marks left out. */
export function isolatedParts(text: string): { text: string; isolated: boolean }[] {
  const parts: { text: string; isolated: boolean }[] = [];
  let at = 0;
  for (const found of text.matchAll(ISOLATED)) {
    if (found.index > at) parts.push({ text: text.slice(at, found.index), isolated: false });
    if (found[1]) parts.push({ text: found[1], isolated: true });
    at = found.index + found[0].length;
  }
  if (at < text.length || parts.length === 0) parts.push({ text: text.slice(at), isolated: false });
  return parts;
}

// ---------------------------------------------------------------------------------------------
// Word.

const INK = '1B1B1F';
const MUTED = '5B5B66';
const RULE = 'D4D4DC';
const HEAD_FILL = 'F1F1F4';

function run(text: string, rtl: boolean, opts: { bold?: boolean; color?: string; size?: number } = {}) {
  const size = opts.size ?? 21;
  return new TextRun({
    text,
    rightToLeft: rtl,
    bold: opts.bold,
    boldComplexScript: opts.bold,
    color: opts.color ?? INK,
    size,
    sizeComplexScript: size + 2,
    font: { ascii: 'Calibri', hAnsi: 'Calibri', cs: 'Arial' },
    language: { value: 'en-GB', bidirectional: 'ar-SA' },
  });
}

/**
 * A paragraph in its own direction. Word sets direction run by run, so an isolated part, such as an
 * English quote in an Arabic paragraph, is a run of its own in its own direction, which keeps its
 * numbers and stops in order.
 */
function para(text: string, base: 'ltr' | 'rtl', opts: { bold?: boolean; color?: string; size?: number; heading?: (typeof HeadingLevel)[keyof typeof HeadingLevel]; bullet?: boolean; before?: number; after?: number } = {}) {
  const dir = directionOf(text, base);
  return new Paragraph({
    bidirectional: dir === 'rtl',
    heading: opts.heading,
    bullet: opts.bullet ? { level: 0 } : undefined,
    spacing: { before: opts.before ?? 0, after: opts.after ?? 120 },
    children: isolatedParts(text).map((part) => run(part.text, (part.isolated ? directionOf(part.text, dir) : dir) === 'rtl', opts)),
  });
}

function sourcesPara(sources: string, base: 'ltr' | 'rtl', label: string) {
  return para(`${label}: ${sources}`, base, { color: MUTED, size: 17 });
}

function docxTable(block: Extract<ExportBlock, { type: 'table' }>, base: 'ltr' | 'rtl') {
  const border = { style: BorderStyle.SINGLE, size: 4, color: RULE };
  const borders = { top: border, bottom: border, left: border, right: border };
  const cellOf = (text: string, header: boolean) =>
    new TableCell({
      borders,
      shading: header ? { type: ShadingType.CLEAR, fill: HEAD_FILL, color: 'auto' } : undefined,
      margins: { top: 60, bottom: 60, left: 100, right: 100 },
      children: [para(text, base, { bold: header, size: 19, after: 0 })],
    });
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    visuallyRightToLeft: base === 'rtl',
    rows: [
      new TableRow({ tableHeader: true, children: block.header.map((h) => cellOf(h, true)) }),
      ...block.rows.map((r) => new TableRow({ cantSplit: true, children: r.map((c) => cellOf(c, false)) })),
    ],
  });
}

/** Label and value pairs as a borderless two-column table, the label in muted type. */
function docxFields(block: Extract<ExportBlock, { type: 'fields' }>, base: 'ltr' | 'rtl') {
  const none = { style: BorderStyle.NONE, size: 0, color: 'auto' };
  const borders = { top: none, bottom: none, left: none, right: none };
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    visuallyRightToLeft: base === 'rtl',
    rows: block.rows.map(
      (r) =>
        new TableRow({
          cantSplit: true,
          children: [
            new TableCell({ borders, width: { size: 35, type: WidthType.PERCENTAGE }, margins: { top: 40, bottom: 40, right: 100, left: 100 }, children: [para(r.label, base, { color: MUTED, size: 19, after: 0 })] }),
            new TableCell({ borders, width: { size: 65, type: WidthType.PERCENTAGE }, margins: { top: 40, bottom: 40, right: 100, left: 100 }, children: [para(r.value, base, { size: 21, after: 0 })] }),
          ],
        }),
    ),
  });
}

/** One column per party, each with its heading and the lines to fill in by hand. */
function docxSignatures(block: Extract<ExportBlock, { type: 'signatures' }>, base: 'ltr' | 'rtl') {
  const none = { style: BorderStyle.NONE, size: 0, color: 'auto' };
  const borders = { top: none, bottom: none, left: none, right: none };
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    visuallyRightToLeft: base === 'rtl',
    rows: [
      new TableRow({
        cantSplit: true,
        children: block.parties.map(
          (party) =>
            new TableCell({
              borders,
              margins: { top: 80, bottom: 80, right: 160, left: 160 },
              children: [
                para(party.heading, base, { bold: true, size: 21, after: 120 }),
                ...party.lines.map((line) => para(`${line}: ______________________`, base, { size: 19, after: 200 })),
              ],
            }),
        ),
      }),
    ],
  });
}

/** The widest an image may be placed, in pixels at 96 to the inch, inside the page margins upright and across. */
const IMAGE_WIDTH_UPRIGHT = 600;
const IMAGE_WIDTH_ACROSS = 880;

/** A visual as SVG with its PNG fallback, scaled down to the page's width when wider, with its text equivalent as alternative text. */
function docxImage(block: Extract<ExportBlock, { type: 'visual' }> & { png: Uint8Array }, room: number) {
  const scale = Math.min(1, room / block.width);
  return new Paragraph({
    spacing: { after: 160 },
    children: [
      new ImageRun({
        type: 'svg',
        data: Buffer.from(block.svg, 'utf8'),
        fallback: { type: 'png', data: block.png },
        transformation: { width: Math.round(block.width * scale), height: Math.round(block.height * scale) },
        altText: { name: block.alt.slice(0, 120), description: block.alt, title: block.alt.slice(0, 120) },
      }),
    ],
  });
}

/** A report's figures as a borderless two-column table: the label muted, the value with its end note's number and, under it, the note on a hand edit. */
function docxFigures(block: Extract<ExportBlock, { type: 'figures' }>, base: 'ltr' | 'rtl') {
  const none = { style: BorderStyle.NONE, size: 0, color: 'auto' };
  const borders = { top: none, bottom: none, left: none, right: none };
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    visuallyRightToLeft: base === 'rtl',
    rows: block.rows.map(
      (r) =>
        new TableRow({
          cantSplit: true,
          children: [
            new TableCell({ borders, width: { size: 45, type: WidthType.PERCENTAGE }, margins: { top: 40, bottom: 40, right: 100, left: 100 }, children: [para(r.label, base, { color: MUTED, size: 19, after: 0 })] }),
            new TableCell({
              borders,
              width: { size: 55, type: WidthType.PERCENTAGE },
              margins: { top: 40, bottom: 40, right: 100, left: 100 },
              children: [para(r.ref ? `${r.value} [${r.ref}]` : r.value, base, { bold: true, size: 21, after: 0 }), ...(r.note ? [para(r.note, base, { color: MUTED, size: 17, after: 0 })] : [])],
            }),
          ],
        }),
    ),
  });
}

/** The Word paragraphs and tables of a list of blocks, in a column `room` pixels wide. */
function docxBlocks(blocks: readonly ExportBlock[], base: 'ltr' | 'rtl', room: number, sourceLabel: string): (Paragraph | Table)[] {
  const children: (Paragraph | Table)[] = [];
  for (const block of blocks) {
    switch (block.type) {
      case 'paragraph':
        children.push(para(block.text, base));
        if (block.sources) children.push(sourcesPara(block.sources, base, sourceLabel));
        break;
      case 'list':
        for (const item of block.items) {
          children.push(para(item.text, base, { bullet: true, after: item.sources ? 20 : 80 }));
          if (item.sources) children.push(sourcesPara(item.sources, base, sourceLabel));
        }
        break;
      case 'table':
        children.push(docxTable(block, base), new Paragraph({ spacing: { after: 80 } }));
        break;
      case 'note':
        children.push(para(block.text, base, { color: MUTED, size: 19 }));
        break;
      case 'fields':
        children.push(docxFields(block, base), new Paragraph({ spacing: { after: 80 } }));
        break;
      case 'figures':
        children.push(docxFigures(block, base), new Paragraph({ spacing: { after: 80 } }));
        break;
      case 'signatures':
        children.push(docxSignatures(block, base));
        break;
      case 'visual':
        if (block.png) children.push(docxImage({ ...block, png: block.png }, room));
        break;
    }
  }
  return children;
}

/** The organisation's logo at the head of the first page, 48 pixels high at most. */
function docxLogo(branding: ExportBranding | null | undefined, base: 'ltr' | 'rtl'): Paragraph[] {
  const logo = branding?.logo;
  if (!logo) return [];
  const scale = Math.min(1, 48 / logo.height, 240 / logo.width);
  return [
    new Paragraph({
      bidirectional: base === 'rtl',
      spacing: { after: 200 },
      children: [
        new ImageRun({
          type: logo.type === 'jpeg' ? 'jpg' : 'png',
          data: Buffer.from(logo.data),
          transformation: { width: Math.round(logo.width * scale), height: Math.round(logo.height * scale) },
          altText: { name: logo.alt.slice(0, 120), description: logo.alt, title: logo.alt.slice(0, 120) },
        }),
      ],
    }),
  ];
}

const docxPage = (landscape: boolean) => ({
  page: {
    size: { orientation: landscape ? PageOrientation.LANDSCAPE : PageOrientation.PORTRAIT },
    margin: { top: 1134, bottom: 1134, left: 1077, right: 1077 },
  },
});

function docxFooter(text: string, base: 'ltr' | 'rtl') {
  return new Footer({
    children: [
      new Paragraph({
        bidirectional: base === 'rtl',
        alignment: AlignmentType.CENTER,
        children: [run(`${text} · `, base === 'rtl', { color: MUTED, size: 16 }), new TextRun({ children: [PageNumber.CURRENT], color: MUTED, size: 16 })],
      }),
    ],
  });
}

const DOCX_STYLES = { default: { document: { run: { font: { ascii: 'Calibri', hAnsi: 'Calibri', cs: 'Arial' } } } } };

function docxHead(doc: ExportDoc, base: 'ltr' | 'rtl'): Paragraph[] {
  return [
    para(doc.title, base, { heading: HeadingLevel.TITLE, bold: true, size: 40, after: 160 }),
    ...doc.meta.map((line) => para(line, base, { color: MUTED, size: 19, after: 40 })),
    ...(doc.warning ? [para(doc.warning, base, { bold: true, size: 21, before: 160, after: 120 })] : []),
  ];
}

const docxHeading = (heading: string, base: 'ltr' | 'rtl') => para(heading, base, { heading: HeadingLevel.HEADING_1, bold: true, size: 28, before: 280, after: 100 });

export async function renderDocx(doc: ExportDoc): Promise<Buffer> {
  const base = doc.language === 'ar' ? 'rtl' : 'ltr';
  const sourceLabel = messages(doc.language).exports.source;
  const children: (Paragraph | Table)[] = [...docxLogo(doc.branding, base), ...docxHead(doc, base)];
  for (const section of doc.sections) {
    // A report's opening blocks come before its first heading, in a section of their own with none.
    if (section.heading) children.push(docxHeading(section.heading, base));
    children.push(...docxBlocks(section.blocks, base, doc.landscape ? IMAGE_WIDTH_ACROSS : IMAGE_WIDTH_UPRIGHT, sourceLabel));
  }
  const document = new Document({
    creator: 'Almodeer',
    title: doc.title,
    styles: DOCX_STYLES,
    sections: [{ properties: docxPage(doc.landscape), footers: { default: docxFooter(doc.footer, base) }, children }],
  });
  return Packer.toBuffer(document);
}

/** The width of each language's column on A4 across, in pixels at 96 to the inch. */
export const PAIR_COLUMN_WIDTH = 470;

/**
 * Checks that two documents can stand side by side: the same sections, each with the same number of
 * blocks, so each block's English sits beside its Arabic.
 */
function assertPaired(en: ExportDoc, ar: ExportDoc): void {
  if (en.language !== 'en' || ar.language !== 'ar') throw new Error('Side by side takes the English document, then the Arabic one');
  const shape = (d: ExportDoc) => d.sections.map((s) => s.blocks.map((b) => b.type).join(',')).join('|');
  if (shape(en) !== shape(ar) || en.meta.length !== ar.meta.length) throw new Error('The two languages do not have the same blocks');
}

/**
 * English and Arabic side by side in Word, on A4 across: one borderless table of two columns, English
 * on the left and Arabic on the right, a row for each block so the two stay level.
 */
export async function renderDocxPair(en: ExportDoc, ar: ExportDoc): Promise<Buffer> {
  assertPaired(en, ar);
  const none = { style: BorderStyle.NONE, size: 0, color: 'auto' };
  const borders = { top: none, bottom: none, left: none, right: none };
  const cell = (children: (Paragraph | Table)[]) =>
    new TableCell({ borders, width: { size: 50, type: WidthType.PERCENTAGE }, margins: { top: 0, bottom: 0, left: 120, right: 120 }, children: children.length > 0 ? children : [new Paragraph({})] });
  const row = (left: (Paragraph | Table)[], right: (Paragraph | Table)[]) => new TableRow({ children: [cell(left), cell(right)] });
  const rows: TableRow[] = [row(docxHead({ ...en, meta: [] }, 'ltr'), docxHead({ ...ar, meta: [] }, 'rtl'))];
  en.meta.forEach((line, i) => rows.push(row([para(line, 'ltr', { color: MUTED, size: 19, after: 40 })], [para(ar.meta[i]!, 'rtl', { color: MUTED, size: 19, after: 40 })])));
  const labels = { en: messages('en').exports.source, ar: messages('ar').exports.source };
  en.sections.forEach((section, si) => {
    const other = ar.sections[si]!;
    if (section.heading || other.heading) rows.push(row(section.heading ? [docxHeading(section.heading, 'ltr')] : [], other.heading ? [docxHeading(other.heading, 'rtl')] : []));
    section.blocks.forEach((block, bi) => rows.push(row(docxBlocks([block], 'ltr', PAIR_COLUMN_WIDTH, labels.en), docxBlocks([other.blocks[bi]!], 'rtl', PAIR_COLUMN_WIDTH, labels.ar))));
  });
  const document = new Document({
    creator: 'Almodeer',
    title: `${en.title} · ${ar.title}`,
    styles: DOCX_STYLES,
    sections: [
      {
        properties: docxPage(true),
        footers: { default: docxFooter(`${en.footer} · ${ar.footer}`, 'ltr') },
        children: [...docxLogo(en.branding, 'ltr'), new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows })],
      },
    ],
  });
  return Packer.toBuffer(document);
}

// ---------------------------------------------------------------------------------------------
// PDF.

const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const resolveModule = createRequire(import.meta.url);

/** What the page runs to draw a PDF's pages with pdf.js: each page on a white canvas, as a PNG. */
const DRAW_PDF_PAGES = `async ({ lib, worker, data, max, scale }) => {
  const url = (source) => URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
  const pdfjs = await import(url(lib));
  pdfjs.GlobalWorkerOptions.workerSrc = url(worker);
  const raw = atob(data);
  const buffer = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) buffer[i] = raw.charCodeAt(i);
  const doc = await pdfjs.getDocument({ data: buffer }).promise;
  const pages = [];
  for (let n = 1; n <= Math.min(doc.numPages, max); n++) {
    const page = await doc.getPage(n);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    const context = canvas.getContext('2d');
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvas, canvasContext: context, viewport }).promise;
    pages.push(canvas.toDataURL('image/png').split(',')[1]);
  }
  return { pages, count: doc.numPages };
}`;

/** pdf.js's own build, as packages/documents reads PDFs with it, for the browser to draw pages with. */
let pdfjsDir: string | null = null;
function pdfjsSource(file: 'pdf.min.mjs' | 'pdf.worker.min.mjs'): string {
  if (!pdfjsDir) {
    const documents = resolveModule.resolve('@almodeer/documents');
    pdfjsDir = path.dirname(createRequire(documents).resolve('pdfjs-dist/package.json'));
  }
  return readFileSync(path.join(pdfjsDir, 'build', file), 'utf8');
}
let fontFaces: string | null = null;

/** IBM Plex Sans Arabic (SIL Open Font License), embedded so the PDF looks the same on every machine. It carries Latin letters too. */
export function fonts(): string {
  if (fontFaces) return fontFaces;
  const face = (weight: number, file: string) => {
    const data = readFileSync(resolveModule.resolve(`@expo-google-fonts/ibm-plex-sans-arabic/${file}`)).toString('base64');
    return `@font-face{font-family:'Plex Arabic';font-weight:${weight};src:url(data:font/ttf;base64,${data}) format('truetype');}`;
  };
  fontFaces = face(400, '400Regular/IBMPlexSansArabic_400Regular.ttf') + face(600, '600SemiBold/IBMPlexSansArabic_600SemiBold.ttf');
  return fontFaces;
}

/** One block as HTML, each paragraph and cell in the direction of its own text. */
function htmlBlock(b: ExportBlock, base: 'ltr' | 'rtl', sourceLabel: string): string {
  const dir = (text: string) => directionOf(text, base);
  const p = (text: string, cls = '') => `<p dir="${dir(text)}"${cls ? ` class="${cls}"` : ''}>${escapeHtml(text)}</p>`;
  const sources = (src: string | null) => (src ? `<p class="src" dir="${dir(src)}">${escapeHtml(sourceLabel)}: <span dir="${dir(src)}">${escapeHtml(src)}</span></p>` : '');
  switch (b.type) {
    case 'paragraph':
      return p(b.text) + sources(b.sources);
    case 'list':
      return `<ul>${b.items.map((i) => `<li dir="${dir(i.text)}">${escapeHtml(i.text)}${sources(i.sources)}</li>`).join('')}</ul>`;
    case 'table':
      return `<table${b.header.length > WIDE_TABLE ? ' class="wide"' : ''}><thead><tr>${b.header.map((h) => `<th dir="${dir(h)}">${escapeHtml(h)}</th>`).join('')}</tr></thead><tbody>${b.rows
        .map((r) => `<tr>${r.map((c) => `<td dir="${dir(c)}">${escapeHtml(c)}</td>`).join('')}</tr>`)
        .join('')}</tbody></table>`;
    case 'note':
      return p(b.text, 'note');
    case 'fields':
      return `<table class="fields"><tbody>${b.rows
        .map((r) => `<tr><th scope="row" dir="${dir(r.label)}">${escapeHtml(r.label)}</th><td dir="${dir(r.value)}">${escapeHtml(r.value)}</td></tr>`)
        .join('')}</tbody></table>`;
    case 'figures':
      return `<table class="fields figures"><tbody>${b.rows
        .map((r) => {
          const value = r.ref ? `${r.value} [${r.ref}]` : r.value;
          return `<tr><th scope="row" dir="${dir(r.label)}">${escapeHtml(r.label)}</th><td><p class="value" dir="${dir(value)}">${escapeHtml(value)}</p>${r.note ? `<p class="src" dir="${dir(r.note)}">${escapeHtml(r.note)}</p>` : ''}</td></tr>`;
        })
        .join('')}</tbody></table>`;
    case 'visual':
      return `<figure class="visual" role="img" aria-label="${escapeHtml(b.alt)}">${b.svg}</figure>`;
    case 'signatures':
      return `<div class="signatures">${b.parties
        .map(
          (party) =>
            `<div class="party"><p class="party-heading" dir="${dir(party.heading)}">${escapeHtml(party.heading)}</p>${party.lines
              .map((line) => `<p class="line" dir="${dir(line)}">${escapeHtml(line)}</p>`)
              .join('')}</div>`,
        )
        .join('')}</div>`;
  }
}

function htmlHead(doc: ExportDoc, base: 'ltr' | 'rtl'): string {
  const dir = (text: string) => directionOf(text, base);
  return `<h1 dir="${dir(doc.title)}">${escapeHtml(doc.title)}</h1>${doc.meta.map((line) => `<p dir="${dir(line)}" class="meta">${escapeHtml(line)}</p>`).join('')}${doc.warning ? `<p dir="${dir(doc.warning)}" class="warning">${escapeHtml(doc.warning)}</p>` : ''}`;
}

const htmlHeading = (heading: string, base: 'ltr' | 'rtl') => (heading ? `<h2 dir="${directionOf(heading, base)}">${escapeHtml(heading)}</h2>` : '');

/** The logo at the head of the page, 48 pixels high at most, at the reading start. */
function htmlLogo(branding: ExportBranding | null | undefined): string {
  const logo = branding?.logo;
  if (!logo) return '';
  const scale = Math.min(1, 48 / logo.height, 240 / logo.width);
  return `<p class="logo"><img src="data:image/${logo.type};base64,${Buffer.from(logo.data).toString('base64')}" width="${Math.round(logo.width * scale)}" height="${Math.round(logo.height * scale)}" alt="${escapeHtml(logo.alt)}"></p>`;
}

/**
 * The page's styles: the bundled faces, the page size, and from a template its accent on headings
 * when that reaches 4.5:1 against white, or on the rules under them otherwise.
 */
function htmlStyle(landscape: boolean, branding: ExportBranding | null | undefined): string {
  const accent = branding?.accent ?? null;
  const headings = accent && accentForHeadings(accent) ? `h1,h2{color:#${accent}}` : '';
  const rules = accent ? `h2{border-bottom-color:#${accent}}` : '';
  return `${fonts()}
@page{size:A4${landscape ? ' landscape' : ''};margin:18mm 17mm 20mm}
*{box-sizing:border-box}
body{margin:0;font-family:'Plex Arabic',sans-serif;font-size:10.5pt;line-height:1.6;color:#${INK}}
h1{font-size:22pt;font-weight:600;margin:0 0 6pt}
h2{font-size:13.5pt;font-weight:600;margin:16pt 0 6pt;padding-bottom:3pt;border-bottom:1px solid #${RULE};break-after:avoid}
p{margin:0 0 6pt;text-align:start}
.meta{color:#${MUTED};font-size:9.5pt;margin:0 0 2pt}
.warning{font-weight:600;margin:8pt 0 6pt}
.note{color:#${MUTED}}
.src{color:#${MUTED};font-size:8.5pt;margin:2pt 0 4pt}
ul{margin:0 0 6pt;padding-inline-start:16pt}
li{margin:0 0 4pt;text-align:start}
table{width:100%;border-collapse:collapse;margin:4pt 0 8pt;font-size:9.5pt}
th,td{border:1px solid #${RULE};padding:4pt 6pt;vertical-align:top;text-align:start}
th{background:#${HEAD_FILL};font-weight:600}
tr{break-inside:avoid}
table.wide{font-size:8.5pt}
table.wide th,table.wide td{padding:3pt 4pt;overflow-wrap:anywhere}
table.fields th,table.fields td{border:0;padding:2pt 6pt 2pt 0;background:none}
table.fields th{width:35%;color:#${MUTED};font-weight:400}
.signatures{display:flex;gap:24pt;margin-top:12pt;break-inside:avoid}
.party{flex:1}
.party-heading{font-weight:600;margin-bottom:10pt}
.line{border-bottom:1px solid #${INK};padding-bottom:14pt;margin-bottom:10pt;color:#${MUTED};font-size:9pt}
footer{margin-top:18pt;color:#${MUTED};font-size:8.5pt}
figure.visual{margin:6pt 0 10pt;break-inside:avoid}
figure.visual svg{display:block;max-width:100%;height:auto}
table.figures td{padding:2pt 6pt 2pt 0}
table.figures .value{font-weight:600;margin:0}
table.figures .src{margin:1pt 0 0}
p.logo{margin:0 0 10pt}
p.logo img{display:inline-block}
table.frame{width:100%;border-collapse:collapse;margin:0;font-size:inherit}
table.frame>thead>tr>td,table.frame>tfoot>tr>td,table.frame>tbody>tr>td.framed{border:0;padding:0;background:none}
table.frame>tbody>tr{break-inside:auto}
td.running{color:#${MUTED};font-size:8.5pt;line-height:1.4}
td.running.head{padding-bottom:6mm !important}
td.running.foot{padding-top:6mm !important}
${headings}${rules}`;
}

/**
 * Wraps the page's content so a template's header and footer text run on every page: Chromium
 * repeats a table's head and foot on each page it spans, and draws them in the bundled faces, as it
 * cannot in its own header and footer.
 */
function framed(content: string, branding: ExportBranding | null | undefined, base: 'ltr' | 'rtl'): string {
  const header = branding?.header ?? null;
  const footer = branding?.footer ?? null;
  if (!header && !footer) return content;
  const line = (text: string) => text.split('\n').map((l) => `<span dir="${directionOf(l, base)}">${escapeHtml(l)}</span>`).join('<br>');
  return `<table class="frame"><thead><tr><td class="running head" dir="${header ? directionOf(header, base) : base}">${header ? line(header) : ''}</td></tr></thead><tfoot><tr><td class="running foot" dir="${footer ? directionOf(footer, base) : base}">${footer ? line(footer) : ''}</td></tr></tfoot><tbody><tr><td class="framed">${content}</td></tr></tbody></table>`;
}

/** The page Chromium prints. An isolated part keeps its marks there: Chromium draws it in its own direction. */
export function renderHtml(doc: ExportDoc): string {
  const base = doc.language === 'ar' ? 'rtl' : 'ltr';
  const sourceLabel = messages(doc.language).exports.source;
  const body = doc.sections.map((section) => `<section>${htmlHeading(section.heading, base)}${section.blocks.map((b) => htmlBlock(b, base, sourceLabel)).join('')}</section>`).join('');
  const content = `${htmlLogo(doc.branding)}${htmlHead(doc, base)}${body}<footer dir="${base}">${escapeHtml(doc.footer)}</footer>`;
  return `<!doctype html><html lang="${doc.language}" dir="${base}"><head><meta charset="utf-8"><title>${escapeHtml(doc.title)}</title><style>
${htmlStyle(doc.landscape, doc.branding)}
</style></head><body>${framed(content, doc.branding, base)}</body></html>`;
}

/**
 * English and Arabic side by side for the PDF, on A4 across: a row for each block, English on the
 * left and Arabic on the right, each column in its own language and direction.
 */
export function renderHtmlPair(en: ExportDoc, ar: ExportDoc): string {
  assertPaired(en, ar);
  const labels = { en: messages('en').exports.source, ar: messages('ar').exports.source };
  const pair = (left: string, right: string, cls = '') => `<div class="pair${cls ? ` ${cls}` : ''}"><div class="col" lang="en" dir="ltr">${left}</div><div class="col" lang="ar" dir="rtl">${right}</div></div>`;
  const rows: string[] = [pair(htmlHead(en, 'ltr'), htmlHead(ar, 'rtl'), 'head')];
  en.sections.forEach((section, si) => {
    const other = ar.sections[si]!;
    if (section.heading || other.heading) rows.push(pair(htmlHeading(section.heading, 'ltr'), htmlHeading(other.heading, 'rtl'), 'heading'));
    section.blocks.forEach((block, bi) => rows.push(pair(htmlBlock(block, 'ltr', labels.en), htmlBlock(other.blocks[bi]!, 'rtl', labels.ar))));
  });
  rows.push(pair(`<footer dir="ltr">${escapeHtml(en.footer)}</footer>`, `<footer dir="rtl">${escapeHtml(ar.footer)}</footer>`));
  const content = `${htmlLogo(en.branding)}${rows.join('')}`;
  return `<!doctype html><html lang="en" dir="ltr"><head><meta charset="utf-8"><title>${escapeHtml(`${en.title} · ${ar.title}`)}</title><style>
${htmlStyle(true, en.branding)}
.pair{display:grid;grid-template-columns:1fr 1fr;column-gap:24px}
.pair.heading{break-after:avoid}
</style></head><body>${framed(content, en.branding, 'ltr')}</body></html>`;
}

/**
 * Prints HTML to PDF in headless Chromium. One browser is started on first use and kept; each
 * export gets its own page, with scripts off and every network request refused, so the page can
 * only show what it was given. A browser that crashes or is killed is forgotten, and the next
 * export starts another, so one lost browser does not stop every export until the server restarts.
 */
export class PdfRenderer {
  private browser: Promise<Browser> | null = null;

  constructor(private readonly executablePath?: string) {}

  private launch(): Promise<Browser> {
    if (this.browser) return this.browser;
    const launching: Promise<Browser> = chromium.launch({ executablePath: this.executablePath, args: ['--no-sandbox'] }).then(
      (browser) => {
        browser.on('disconnected', () => this.forget(launching));
        return browser;
      },
      (error: unknown) => {
        this.forget(launching);
        throw error;
      },
    );
    this.browser = launching;
    return launching;
  }

  /** Drops a browser that is gone, unless another has already taken its place. */
  private forget(browser: Promise<Browser>) {
    if (this.browser === browser) this.browser = null;
  }

  /** The kept browser, or a new one when the kept one is no longer connected. */
  private async connected(): Promise<Browser> {
    const launching = this.launch();
    const browser = await launching;
    if (browser.isConnected()) return browser;
    this.forget(launching);
    return this.launch();
  }

  async render(html: string): Promise<Buffer> {
    const browser = await this.connected();
    const context = await browser.newContext({ javaScriptEnabled: false, offline: true });
    try {
      const page = await context.newPage();
      await page.route('**/*', (route) => route.abort());
      await page.setContent(html, { waitUntil: 'load' });
      return await page.pdf({
        format: 'A4',
        // The page's own @page rule decides between upright and across (renderHtml).
        preferCSSPageSize: true,
        printBackground: true,
        displayHeaderFooter: true,
        headerTemplate: '<span></span>',
        footerTemplate: '<div style="width:100%;font-size:8px;color:#5b5b66;text-align:center"><span class="pageNumber"></span> / <span class="totalPages"></span></div>',
        margin: { top: '18mm', bottom: '20mm', left: '17mm', right: '17mm' },
      });
    } finally {
      await context.close();
    }
  }

  /** A PNG of an SVG drawing at twice the size it is placed at, for Word's fallback (docs/design-system.md section 14.6). */
  async png(svg: string, width: number, height: number): Promise<Buffer> {
    const browser = await this.connected();
    const context = await browser.newContext({ javaScriptEnabled: false, offline: true, deviceScaleFactor: 2, viewport: { width: Math.ceil(width), height: Math.ceil(height) } });
    try {
      const page = await context.newPage();
      await page.route('**/*', (route) => route.abort());
      await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>${fonts()}html,body{margin:0;background:#fff}svg{display:block}</style></head><body>${svg}</body></html>`, { waitUntil: 'load' });
      return await page.screenshot({ type: 'png', clip: { x: 0, y: 0, width: Math.ceil(width), height: Math.ceil(height) } });
    } finally {
      await context.close();
    }
  }

  /**
   * The pages of a PDF drawn as pictures by pdf.js in the browser, the reader the server already uses
   * (docs/knowledge-and-archive.md section 7): up to `max` pages at `scale`, and the page count. The
   * page can reach nothing outside: pdf.js and the file are handed to it, and every request is refused.
   */
  async pdfPages(bytes: Uint8Array, max: number, scale: number): Promise<{ pages: Buffer[]; count: number }> {
    const browser = await this.connected();
    const context = await browser.newContext({ javaScriptEnabled: true, offline: true });
    try {
      const page = await context.newPage();
      await page.route('**/*', (route) => route.abort());
      await page.setContent('<!doctype html><html><head><meta charset="utf-8"></head><body></body></html>');
      // The script is handed over as text, so no helper a bundler adds to functions is missing in the page.
      const args = JSON.stringify({ lib: pdfjsSource('pdf.min.mjs'), worker: pdfjsSource('pdf.worker.min.mjs'), data: Buffer.from(bytes).toString('base64'), max, scale });
      const drawn = (await page.evaluate(`(${DRAW_PDF_PAGES})(${args})`)) as { pages: string[]; count: number };
      return { pages: drawn.pages.map((p) => Buffer.from(p, 'base64')), count: drawn.count };
    } finally {
      await context.close();
    }
  }

  /** A picture reduced to fill `width` by `height`, as a PNG on white: a page from its top, a photo from its middle. */
  async thumbnail(bytes: Uint8Array, type: 'image/png' | 'image/jpeg', width: number, height: number, from: 'top' | 'center' = 'center'): Promise<Buffer> {
    const browser = await this.connected();
    const context = await browser.newContext({ javaScriptEnabled: false, offline: true, viewport: { width, height } });
    try {
      const page = await context.newPage();
      await page.route('**/*', (route) => route.abort());
      const src = `data:${type};base64,${Buffer.from(bytes).toString('base64')}`;
      await page.setContent(
        `<!doctype html><html><head><style>html,body{margin:0;width:${width}px;height:${height}px;background:#fff;overflow:hidden}img{width:100%;height:100%;object-fit:cover;object-position:${from} center;display:block}</style></head><body><img src="${src}" alt=""></body></html>`,
        { waitUntil: 'load' },
      );
      return await page.screenshot({ type: 'png', clip: { x: 0, y: 0, width, height } });
    } finally {
      await context.close();
    }
  }

  async stop(): Promise<void> {
    const browser = this.browser;
    this.browser = null;
    if (browser) await (await browser.catch(() => null))?.close();
  }
}

/** Fills each visual's PNG fallback, so Word embeds it beside its SVG. */
export async function withPngs(doc: ExportDoc, pdf: PdfRenderer): Promise<ExportDoc> {
  const sections = await Promise.all(
    doc.sections.map(async (section) => ({
      ...section,
      blocks: await Promise.all(section.blocks.map(async (b) => (b.type === 'visual' && !b.png ? { ...b, png: new Uint8Array(await pdf.png(b.svg, b.width, b.height)) } : b))),
    })),
  );
  return { ...doc, sections };
}
