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
import { chromium, type Browser, type Page } from 'playwright-core';
import { ARABIC_LETTER, ISOLATE_END, ISOLATE_START, lineDirection, messages, type Locale } from '@almodeer/i18n';
import { contrastRatio } from '@almodeer/tokens';
import { IN_ITS_TIME_MS, inTheRoom, keptFor } from '../memory';

export type ExportBlock =
  | { type: 'paragraph'; text: string; sources: string | null }
  | { type: 'list'; items: { text: string; sources: string | null }[] }
  /** `over`: words of their own over the rows from `at` on, across the whole table. */
  | { type: 'table'; header: string[]; rows: string[][]; over?: { at: number; words: string }[] }
  | { type: 'note'; text: string }
  /** Label and value pairs, such as the amount and the clause it rests on. */
  | { type: 'fields'; rows: { label: string; value: string }[] }
  /** A space for each party to sign, under its heading. */
  | { type: 'signatures'; parties: { heading: string; lines: string[] }[] }
  /**
   * A visual drawn by packages/charts as SVG, the same drawing the app shows (docs/design-system.md
   * section 14.6), with its text equivalent as alternative text. Word embeds the SVG with a PNG made
   * from it (`withPngs`), or the PNG alone (`officeSvg`), scaled to the page's width; a visual without
   * a PNG is left out of the Word file.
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
  /** The one line that says what the document asks of its reader, under its title. */
  lead?: string | null;
  meta: string[];
  /** Said in bold under the details, before the sections: for a Schedule baseline whose dates assume late work catches up. */
  warning?: string | null;
  /** `key` names a section to the app, which can say something beside it. */
  sections: { key?: string; heading: string; blocks: ExportBlock[] }[];
  footer: string;
  /** Printed across the page, for a table too wide to read upright (a matrix with many people). */
  landscape: boolean;
  branding?: ExportBranding | null;
}

const ISOLATED = new RegExp(`${ISOLATE_START}([^${ISOLATE_START}${ISOLATE_END}]*)${ISOLATE_END}`, 'g');

/** Tables with more columns than this are printed in a smaller type, across the page. */
export const WIDE_TABLE = 8;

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

/**
 * A line's runs for Word and PowerPoint, each with its direction. A file has no isolates: the figure after an English
 * name in an Arabic line would be read with the name ("Solution design accepted: 4 أبريل"), so what follows a part of the
 * other direction opens with the line's own mark.
 */
export function directedRuns(text: string, base: 'ltr' | 'rtl'): { text: string; rtl: boolean }[] {
  const line = lineDirection(text, base);
  let turned = false;
  return isolatedParts(text).map((part) => {
    const own = part.isolated ? lineDirection(part.text, line) : line;
    const back = turned && own === line;
    turned = own !== line;
    return { text: back ? `${line === 'rtl' ? '\u200f' : '\u200e'}${part.text}` : part.text, rtl: own === 'rtl' };
  });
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
  const dir = lineDirection(text, base);
  return new Paragraph({
    bidirectional: dir === 'rtl',
    heading: opts.heading,
    bullet: opts.bullet ? { level: 0 } : undefined,
    spacing: { before: opts.before ?? 0, after: opts.after ?? 120 },
    children: directedRuns(text, base).map((part) => run(part.text, part.rtl, opts)),
  });
}

function sourcesPara(sources: string, base: 'ltr' | 'rtl', label: string) {
  return para(`${label}: ${sources}`, base, { color: MUTED, size: 17 });
}

function docxTable(block: Extract<ExportBlock, { type: 'table' }>, base: 'ltr' | 'rtl') {
  const border = { style: BorderStyle.SINGLE, size: 4, color: RULE };
  const borders = { top: border, bottom: border, left: border, right: border };
  const cellOf = (text: string, header: boolean, columnSpan = 1) =>
    new TableCell({
      borders,
      columnSpan,
      shading: header ? { type: ShadingType.CLEAR, fill: HEAD_FILL, color: 'auto' } : undefined,
      margins: { top: 60, bottom: 60, left: 100, right: 100 },
      children: [para(text, base, { bold: header, size: 19, after: 0 })],
    });
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    visuallyRightToLeft: base === 'rtl',
    rows: [
      new TableRow({ tableHeader: true, children: block.header.map((h) => cellOf(h, true)) }),
      ...block.rows.flatMap((r, i) => [
        ...(block.over ?? []).filter((o) => o.at === i).map((o) => new TableRow({ cantSplit: true, children: [cellOf(o.words, true, block.header.length)] })),
        new TableRow({ cantSplit: true, children: r.map((c) => cellOf(c, false)) }),
      ]),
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

/**
 * The SVG an Office file carries of a drawing, beside its PNG. Whatever opens the file sets the SVG's letters by itself, and
 * not every program joins Arabic ones and runs them from the right (LibreOffice doesn't). So a drawing with Arabic in it goes
 * in as its PNG alone, which our own browser drew, finely enough to print.
 */
export const officeSvg = (svg: string): string | null => (ARABIC_LETTER.test(svg) ? null : svg);

/** A visual's picture, scaled down to the page's width when wider, with its text equivalent as alternative text. */
function docxImage(block: Extract<ExportBlock, { type: 'visual' }> & { png: Uint8Array }, room: number) {
  const scale = Math.min(1, room / block.width);
  const svg = officeSvg(block.svg);
  const placed = {
    transformation: { width: Math.round(block.width * scale), height: Math.round(block.height * scale) },
    altText: { name: block.alt.slice(0, 120), description: block.alt, title: block.alt.slice(0, 120) },
  };
  return new Paragraph({
    spacing: { after: 160 },
    children: [
      svg === null
        ? new ImageRun({ type: 'png', data: block.png, ...placed })
        : new ImageRun({ type: 'svg', data: Buffer.from(svg, 'utf8'), fallback: { type: 'png', data: block.png }, ...placed }),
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
    ...(doc.lead ? [para(doc.lead, base, { bold: true, size: 26, after: 200 })] : []),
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
  const dir = (text: string) => lineDirection(text, base);
  const p = (text: string, cls = '') => `<p dir="${dir(text)}"${cls ? ` class="${cls}"` : ''}>${escapeHtml(text)}</p>`;
  const sources = (src: string | null) => (src ? `<p class="src" dir="${dir(src)}">${escapeHtml(sourceLabel)}: <span dir="${dir(src)}">${escapeHtml(src)}</span></p>` : '');
  switch (b.type) {
    case 'paragraph':
      return p(b.text) + sources(b.sources);
    case 'list':
      return `<ul>${b.items.map((i) => `<li dir="${dir(i.text)}">${escapeHtml(i.text)}${sources(i.sources)}</li>`).join('')}</ul>`;
    case 'table':
      return `<table${b.header.length > WIDE_TABLE ? ' class="wide"' : ''}><thead><tr>${b.header.map((h) => `<th dir="${dir(h)}">${escapeHtml(h)}</th>`).join('')}</tr></thead><tbody>${b.rows
        .map((r, i) => `${(b.over ?? []).filter((o) => o.at === i).map((o) => `<tr class="over"><th scope="colgroup" colspan="${b.header.length}" dir="${dir(o.words)}">${escapeHtml(o.words)}</th></tr>`).join('')}<tr>${r.map((c) => `<td dir="${dir(c)}">${escapeHtml(c)}</td>`).join('')}</tr>`)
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
  const dir = (text: string) => lineDirection(text, base);
  return `<h1 dir="${dir(doc.title)}">${escapeHtml(doc.title)}</h1>${doc.lead ? `<p dir="${dir(doc.lead)}" class="lead">${escapeHtml(doc.lead)}</p>` : ''}${doc.meta.map((line) => `<p dir="${dir(line)}" class="meta">${escapeHtml(line)}</p>`).join('')}${doc.warning ? `<p dir="${dir(doc.warning)}" class="warning">${escapeHtml(doc.warning)}</p>` : ''}`;
}

const htmlHeading = (heading: string, base: 'ltr' | 'rtl') => (heading ? `<h2 dir="${lineDirection(heading, base)}">${escapeHtml(heading)}</h2>` : '');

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
.lead{font-size:13.5pt;font-weight:600;line-height:1.5;margin:0 0 10pt}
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
tr.over{break-after:avoid}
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
  const line = (text: string) => text.split('\n').map((l) => `<span dir="${lineDirection(l, base)}">${escapeHtml(l)}</span>`).join('<br>');
  return `<table class="frame"><thead><tr><td class="running head" dir="${header ? lineDirection(header, base) : base}">${header ? line(header) : ''}</td></tr></thead><tfoot><tr><td class="running foot" dir="${footer ? lineDirection(footer, base) : base}">${footer ? line(footer) : ''}</td></tr></tfoot><tbody><tr><td class="framed">${content}</td></tr></tbody></table>`;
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

/** What one paper takes, with the browser it is laid out in. */
export const PAPER_MB = 130;

/**
 * Prints HTML to PDF in headless Chromium. One browser is started on first use and kept; each
 * export gets its own page, with scripts off and every network request refused, so the page can
 * only show what it was given. It draws only what the server wrote: files people upload are drawn
 * by the archive's PreviewDrawer (archive/preview.ts), in a browser of their own. A browser that crashes or is killed is forgotten, and the next
 * export starts another, so one lost browser does not stop every export until the server restarts.
 */
export class PdfRenderer {
  private browser: Promise<Browser> | null = null;
  /** What is being printed or drawn in it. */
  private underWay = 0;
  /** The last picture asked for, kept or not. */
  private drawing: Promise<unknown> = Promise.resolve();

  constructor(private readonly executablePath?: string) {}

  private start(): Promise<Browser> {
    // Without the second switch a machine that has no settings of its own for letters, as the image, sets each one on a whole pixel:
    // the gaps between them come out uneven, and whoever copies a heading or hears it gets its letters one by one.
    return chromium.launch({ executablePath: this.executablePath, args: ['--no-sandbox', '--font-render-hinting=none'] });
  }

  private launch(): Promise<Browser> {
    if (this.browser) return this.browser;
    const launching: Promise<Browser> = this.start().then(
      (browser) => {
        const given = keptFor('paper', () => this.rest());
        browser.on('disconnected', () => (given(), this.forget(launching)));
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

  /** A page whose own styles say its sheet, its margins and what stands in them (paper/html.ts), with its headings, lists and tables told apart for whoever hears it. */
  paper(html: string, scale = 1): Promise<Buffer> {
    return this.print(html, { scale, preferCSSPageSize: true, printBackground: true, tagged: true, outline: true });
  }

  render(html: string): Promise<Buffer> {
    return this.print(html, {
      format: 'A4',
      // The page's own @page rule decides between upright and across (renderHtml).
      preferCSSPageSize: true,
      printBackground: true,
      displayHeaderFooter: true,
      headerTemplate: '<span></span>',
      footerTemplate: '<div style="width:100%;font-size:8px;color:#5b5b66;text-align:center"><span class="pageNumber"></span> / <span class="totalPages"></span></div>',
      margin: { top: '18mm', bottom: '20mm', left: '17mm', right: '17mm' },
    });
  }

  /** In the turn of whoever asked for it (inLine.ts), or in one of the server's own. */
  private inTurn<T>(work: () => Promise<T>): Promise<T> {
    return inTheRoom('paper', 'server', PAPER_MB, IN_ITS_TIME_MS, async () => {
      this.underWay++;
      try {
        return await work();
      } finally {
        this.underWay--;
      }
    });
  }

  private print(html: string, how: NonNullable<Parameters<Page['pdf']>[0]>): Promise<Buffer> {
    return this.inTurn(() => this.printNow(html, how));
  }

  private async printNow(html: string, how: NonNullable<Parameters<Page['pdf']>[0]>): Promise<Buffer> {
    const browser = await this.connected();
    const context = await browser.newContext({ javaScriptEnabled: false, offline: true });
    try {
      const page = await context.newPage();
      await page.route('**/*', (route) => route.abort());
      await page.setContent(html, { waitUntil: 'load' });
      return await page.pdf(how);
    } finally {
      await context.close();
    }
  }

  /**
   * A PNG of an SVG drawing for Word and PowerPoint (docs/design-system.md section 14.6): twice the size it is placed at beside
   * its SVG, and three times where it stands alone, which prints at 288 dots to the inch.
   * One is drawn at a time: on a busy machine Chromium refuses pictures that are asked of it side by side.
   */
  png(svg: string, width: number, height: number): Promise<Buffer> {
    return this.inTurn(() => {
      const drawn = this.drawing.then(() => this.draw(svg, width, height));
      this.drawing = drawn.catch(() => undefined);
      return drawn;
    });
  }

  /** Where the browser gives a picture up, the same page would give it up again: the second try has a page of its own, and the third a browser of its own. */
  private draw(svg: string, width: number, height: number): Promise<Buffer> {
    const kept = async () => this.drawIn(await this.connected(), svg, width, height);
    return kept()
      .catch(kept)
      .catch(async () => {
        const own = await this.start();
        try {
          return await this.drawIn(own, svg, width, height);
        } finally {
          await own.close();
        }
      });
  }

  private async drawIn(browser: Browser, svg: string, width: number, height: number): Promise<Buffer> {
    const context = await browser.newContext({ javaScriptEnabled: false, offline: true, deviceScaleFactor: officeSvg(svg) === null ? 3 : 2, viewport: { width: Math.ceil(width), height: Math.ceil(height) } });
    try {
      const page = await context.newPage();
      await page.route('**/*', (route) => route.abort());
      await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>${fonts()}html,body{margin:0;background:#fff}svg{display:block}</style></head><body>${svg}</body></html>`, { waitUntil: 'load' });
      return await page.screenshot({ type: 'png', clip: { x: 0, y: 0, width: Math.ceil(width), height: Math.ceil(height) } });
    } finally {
      await context.close();
    }
  }

  /** Ends the kept browser where nothing is under way in it. The next paper starts another. */
  private async rest(): Promise<void> {
    if (this.underWay === 0) await this.stop();
  }

  async stop(): Promise<void> {
    const browser = this.browser;
    this.browser = null;
    if (browser) await (await browser.catch(() => null))?.close();
  }
}

/** Fills in each visual's PNG, which Word embeds. */
export async function withPngs(doc: ExportDoc, pdf: PdfRenderer): Promise<ExportDoc> {
  const sections = await Promise.all(
    doc.sections.map(async (section) => ({
      ...section,
      blocks: await Promise.all(section.blocks.map(async (b) => (b.type === 'visual' && !b.png ? { ...b, png: new Uint8Array(await pdf.png(b.svg, b.width, b.height)) } : b))),
    })),
  );
  return { ...doc, sections };
}
