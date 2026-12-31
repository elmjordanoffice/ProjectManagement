/**
 * Reads an exported report back and says what is wrong with it (docs/reports-and-sponsor.md section
 * 1, item 2): PDF with the PDF reader of packages/documents, Word and PowerPoint with its readers of
 * the files' own XML. Each block's text must be in the file, in its language's column when both
 * languages stand side by side, each paragraph and cell in the direction of its own text; no field
 * may be left in braces; and each chart must be the very SVG packages/charts draws from the same data
 * at the width its place gives, or, where an Office file carries the picture alone, the very picture our
 * own browser draws of it. An empty list means the file passed.
 *
 * A PDF's direction is read from the page Chromium printed, since a PDF keeps glyphs, not
 * paragraphs; the PDF itself must hold every text, read back in logical order.
 */
import { readDocxLayout, readPdf, readPptx, type FillValue, type ReadParagraph, type ReadTable } from '@almodeer/documents';
import { lineDirection, type Locale } from '@almodeer/i18n';
import { onSlides, paperCharts, paperTexts, paperVersions, type PaperVersion } from './paper/versions';
import { officeSvg, type PdfRenderer } from './render';
import type { ReportDocument, ReportFormat, ReportVersion } from './report';
import { CHART_WIDTH, drawReportChart } from './reportCharts';

export interface ReadBackProblem {
  kind: 'missing' | 'direction' | 'braces' | 'chart';
  language: Locale | null;
  /** The text, field or chart title concerned. */
  text: string;
}

export interface ExpectedText {
  text: string;
  language: Locale;
  rtl: boolean;
}

/** A drawing by its SVG, or by its picture where that is all the file carries. */
export type Drawing = { svg: string; png?: undefined } | { svg: null; png: Uint8Array };

export type ExpectedChart = Drawing & {
  alt: string;
  language: Locale;
};

/** Text as a reader compares it: compatibility forms folded, direction marks and isolates taken out, spaces collapsed. */
export function comparable(text: string): string {
  return text
    .normalize('NFKC')
    .replace(/[⁦-⁩‎‏؜­]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const BRACES = /\{\{|\}\}/;

function expect(text: string, { language }: Pick<ReportVersion, 'language'>): ExpectedText {
  return { text, language, rtl: lineDirection(text, language === 'ar' ? 'rtl' : 'ltr') === 'rtl' };
}

/** Every text of some papers, as a file must hold it. */
export const textsOn = (papers: readonly PaperVersion[]): ExpectedText[] => papers.flatMap((p) => paperTexts(p).map((text) => expect(text, p.paper)));

/** Every text a file in Almodeer's own layout must hold: what its paper says, in each language. */
export const expectedTexts = (report: ReportDocument, format: ReportFormat): ExpectedText[] =>
  textsOn(paperVersions(report).map((p) => (format === 'pptx' ? onSlides(p) : p)));

/** Every chart a file in Almodeer's own layout must carry, drawn afresh at the width the format gives it. */
export async function expectedCharts(report: ReportDocument, format: ReportFormat, pdf: PdfRenderer): Promise<ExpectedChart[]> {
  const pair = report.versions.length > 1;
  const width = format === 'pptx' ? (pair ? CHART_WIDTH.slideColumn : CHART_WIDTH.slide) : pair ? CHART_WIDTH.pageColumn : CHART_WIDTH.page;
  const charts: ExpectedChart[] = [];
  for (const [i, { paper }] of paperVersions(report).entries()) {
    const v = report.versions[i]!;
    for (const chart of paperCharts(paper)) {
      const drawn = drawReportChart(chart, width, v.language);
      const own: Drawing = format === 'pdf' || officeSvg(drawn.svg) !== null ? { svg: drawn.svg } : { svg: null, png: new Uint8Array(await pdf.png(drawn.svg, drawn.width, drawn.height)) };
      charts.push({ ...own, alt: chart.alt, language: v.language });
    }
  }
  return charts;
}

/** Finds each text among a file's paragraphs, and checks the paragraph, or the run holding it, runs in the text's direction. */
function checkParagraphs(paragraphs: readonly ReadParagraph[], texts: readonly ExpectedText[]): ReadBackProblem[] {
  const problems: ReadBackProblem[] = [];
  const read = paragraphs.map((p) => ({ p, text: comparable(p.text), runs: p.runs.map((r) => ({ ...r, text: comparable(r.text) })) }));
  for (const e of texts) {
    const want = comparable(e.text);
    const exact = read.filter((r) => r.text === want);
    const holding = exact.length > 0 ? exact : read.filter((r) => r.text.includes(want));
    if (holding.length === 0) {
      problems.push({ kind: 'missing', language: e.language, text: e.text });
      continue;
    }
    const rightWay = holding.some((r) => r.p.rtl === e.rtl || r.runs.some((run) => run.text === want && run.rtl === e.rtl));
    if (!rightWay) problems.push({ kind: 'direction', language: e.language, text: e.text });
  }
  return problems;
}

/** Whether a picture in a file is this drawing, and nothing else beside it. */
export const isDrawing = (p: { svg: string | null; png: Uint8Array | null }, of: Drawing): boolean =>
  of.svg === null ? p.svg === null && p.png !== null && Buffer.compare(p.png, of.png) === 0 : p.svg === of.svg;

function checkPictures(pictures: readonly { svg: string | null; png: Uint8Array | null; alt: string }[], charts: readonly ExpectedChart[]): ReadBackProblem[] {
  return charts.filter((c) => !pictures.some((p) => p.alt === c.alt && isDrawing(p, c))).map((c) => ({ kind: 'chart' as const, language: c.language, text: c.alt }));
}

const braces = (texts: readonly string[]): ReadBackProblem[] => texts.filter((t) => BRACES.test(t)).map((text) => ({ kind: 'braces' as const, language: null, text }));

/** A table's name and what its columns hold, which are there for whoever hears it. */
const heard = (tables: readonly ReadTable[], rtl: (table: ReadTable) => boolean): ReadParagraph[] => tables.flatMap((t) => [t.name, t.description].filter(Boolean).map((text) => ({ text, rtl: rtl(t), runs: [] })));

/** Reads a Word file back against what it must hold. */
export function readBackDocx(bytes: Uint8Array, texts: readonly ExpectedText[], charts: readonly ExpectedChart[]): ReadBackProblem[] {
  const layout = readDocxLayout(bytes);
  const all = [...layout.paragraphs, ...layout.headers.flat(), ...layout.footers.flat(), ...heard(layout.tables, (t) => t.rtl)];
  return [...checkParagraphs(all, texts), ...braces(all.map((p) => p.text)), ...checkPictures(layout.pictures, charts)];
}

/** Reads a PowerPoint file back from its slides' XML against what it must hold. */
export function readBackPptx(bytes: Uint8Array, texts: readonly ExpectedText[], charts: readonly ExpectedChart[]): ReadBackProblem[] {
  const slides = readPptx(bytes);
  // A slide's table stands from the left in both languages, so its direction is that of the words in its cells.
  const all = slides.flatMap((s) => [...s.paragraphs, ...heard(s.tables, (t) => t.rows.some((r) => r.some((c) => c.rtl)))]);
  return [...checkParagraphs(all, texts), ...braces(all.map((p) => p.text)), ...checkPictures(slides.flatMap((s) => s.pictures), charts)];
}

/** Arabic vowel marks, which a PDF's text cannot always give back: a font draws shadda and fatha as one glyph with no character. */
const MARKS = /[\u064b-\u065f\u0670\u06d6-\u06ed]/g;
// Two characters that one shape stands for come back as one of them: the apostrophe of a word as the letter that looks like it.
const forPdf = (text: string) => comparable(text).replace(MARKS, '').replace(/ʼ/g, '’');

const ARABIC = /[\u0600-\u06ff]/;
const LATIN_OR_DIGIT = /[A-Za-z0-9]/;
const bare = (word: string) => word.replace(/^[.,:;!?()«»"'[\]،؛]+|[.,:;!?()«»"'[\]،؛]+$/g, '');

/**
 * Whether one paragraph read from a PDF holds every word of a text that mixes Arabic with Latin
 * letters or digits, in any order: the marks that set such a line's order are invisible, so a PDF
 * cannot give them back, and its reader may put an amount before or after the word beside it.
 */
function holdsMixed(paragraphs: readonly string[], text: string): boolean {
  if (!ARABIC.test(text) || !LATIN_OR_DIGIT.test(text)) return false;
  const words = text.split(' ').map(bare).filter(Boolean);
  return paragraphs.some((p) => {
    const counts = new Map<string, number>();
    for (const w of p.split(' ').map(bare)) counts.set(w, (counts.get(w) ?? 0) + 1);
    return words.every((w) => {
      const n = counts.get(w) ?? 0;
      counts.set(w, n - 1);
      return n > 0;
    });
  });
}

/**
 * Whether read text holds a text: whole, or with a line break inside it, or as its words in order a
 * little apart, as the cells of a table row read when a narrow column wraps them beside each other.
 */
function holds(read: string, text: string): boolean {
  if (read.includes(text) || read.replace(/ /g, '').includes(text.replace(/ /g, ''))) return true;
  const words = text.split(' ');
  const tokens = read.split(' ');
  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i] !== words[0]) continue;
    let k = 1;
    const limit = Math.min(tokens.length, i + words.length * 4 + 12);
    for (let j = i + 1; j < limit && k < words.length; j++) if (tokens[j] === words[k]) k++;
    if (k === words.length) return true;
  }
  return false;
}

/** A text that is one name set apart from the words around it. */
const NAME_ALONE = /^\u2068[^\u2068\u2069]*\u2069$/;

const ENTITIES: Record<string, string> = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"' };

/** How many times a PDF says something, such as a header that must be on every page: read together with the line before it or not. */
export const timesSaid = (paragraphs: readonly { text: string }[], text: string): number => paragraphs.reduce((n, p) => n + forPdf(p.text).split(forPdf(text)).length - 1, 0);

/** Each element of a page with the words inside it and the direction they run in: its own, or its nearest parent's that has one. */
function elementsOf(html: string): { text: string; rtl: boolean }[] {
  const open: { tag: string; text: string; rtl: boolean }[] = [];
  const found: { text: string; rtl: boolean }[] = [];
  for (const [, close, tag, attributes, words] of html.slice(html.indexOf('<body')).replace(/<svg[\s\S]*?<\/svg>/g, '').matchAll(/<(\/?)([a-z]\w*)([^>]*)>|([^<]+)/g)) {
    if (words !== undefined) {
      for (const e of open) e.text += words.replace(/&(?:amp|lt|gt|quot);/g, (x) => ENTITIES[x]!);
    } else if (close) {
      const at = open.findLastIndex((e) => e.tag === tag);
      if (at >= 0) found.push(...open.splice(at).map((e) => ({ text: comparable(e.text), rtl: e.rtl })));
    } else if (tag === 'br') {
      // A cell of two lines reads as one text.
      for (const e of open) e.text += ' ';
    } else if (!/^(?:img|col|meta)$/.test(tag!)) {
      open.push({ tag: tag!, text: '', rtl: /\bdir="rtl"/.test(attributes!) || (!/\bdir="ltr"/.test(attributes!) && (open.at(-1)?.rtl ?? /^<!doctype html><html[^>]*dir="rtl"/.test(html))) });
    }
  }
  return found;
}

/**
 * Reads a PDF back: every text in the PDF, in its language's column when side by side; each text in
 * an element of its own direction in the page Chromium printed; each chart's SVG in that page.
 */
export async function readBackPdf(bytes: Uint8Array, html: string, texts: readonly ExpectedText[], charts: readonly ExpectedChart[], options: { pair: boolean }): Promise<ReadBackProblem[]> {
  const read = await readPdf(bytes, { columns: options.pair ? 2 : 1, runningLines: true });
  if ('refused' in read) return [{ kind: 'missing', language: null, text: `PDF refused: ${read.refused}` }];
  const problems: ReadBackProblem[] = [];
  // Side by side, English is read from the left column of each page and Arabic from the right: by
  // where a paragraph stands, since an Arabic line may open with an English name.
  const columns = { en: [] as string[], ar: [] as string[] };
  for (const p of read.paragraphs) {
    const text = forPdf(p.text);
    if (!options.pair || p.column !== 1) columns.en.push(text);
    if (!options.pair || p.column === 1) columns.ar.push(text);
  }
  const whole = read.paragraphs.map((p) => forPdf(p.text)).join(' ');
  const elements = elementsOf(html);
  for (const e of texts) {
    const where = options.pair ? columns[e.language].join(' ') : whole;
    const paragraphs = options.pair ? columns[e.language] : read.paragraphs.map((p) => forPdf(p.text));
    if (!holds(where, forPdf(e.text)) && !holdsMixed(paragraphs, forPdf(e.text))) problems.push({ kind: 'missing', language: e.language, text: e.text });
    // In the page printed: the elements whose whole text it is, the innermost first, else one that holds it.
    const want = comparable(e.text);
    const alone = elements.filter((x) => x.text === want);
    const element = alone[0] ?? elements.find((x) => x.text.includes(want));
    // A name set apart that is a line of its own runs its own way, and the line around it as the paper does: an English name in an
    // Arabic row stands at the row's start with its words in their order.
    const rightWay = NAME_ALONE.test(e.text) ? element?.rtl === (lineDirection(want, e.rtl ? 'rtl' : 'ltr') === 'rtl') && alone.some((x) => x.rtl === e.rtl) : element?.rtl === e.rtl;
    if (!element) problems.push({ kind: 'missing', language: e.language, text: `${e.text} (in the page printed)` });
    else if (!rightWay) problems.push({ kind: 'direction', language: e.language, text: e.text });
  }
  problems.push(...braces(read.paragraphs.map((p) => p.text)));
  problems.push(...charts.filter((c) => c.svg === null || !html.includes(c.svg)).map((c) => ({ kind: 'chart' as const, language: c.language, text: c.alt })));
  return problems;
}

/** Reads a report in Almodeer's own layout back, whatever its format. */
export async function readBackReport(file: { format: ReportFormat; bytes: Uint8Array; html: string | null }, report: ReportDocument, pdf: PdfRenderer): Promise<ReadBackProblem[]> {
  const texts = expectedTexts(report, file.format);
  const charts = await expectedCharts(report, file.format, pdf);
  if (file.format === 'docx') return readBackDocx(file.bytes, texts, charts);
  if (file.format === 'pptx') return readBackPptx(file.bytes, texts, charts);
  if (!file.html) throw new Error('A PDF is read back with the page it was printed from');
  return readBackPdf(file.bytes, file.html, texts, charts, { pair: report.versions.length > 1 });
}

/** Reads a filled template back against the values it was filled with: every text, list item, table cell and chart, and no field left in braces. */
export function readBackTemplate(file: { format: 'docx' | 'pptx'; bytes: Uint8Array }, values: Record<string, FillValue>, language: Locale): ReadBackProblem[] {
  const texts: ExpectedText[] = [];
  const charts: ExpectedChart[] = [];
  const add = (t: { text: string; rtl: boolean }) => {
    if (t.text.trim()) texts.push({ text: t.text, rtl: t.rtl, language: t.rtl ? 'ar' : language });
  };
  for (const v of Object.values(values)) {
    if (v.kind === 'text') add(v);
    else if (v.kind === 'list') v.items.forEach(add);
    else if (v.kind === 'table') [...v.header, ...v.rows.flat()].forEach(add);
    else if (v.kind === 'image') charts.push({ ...(v.svg === null ? { svg: null, png: v.png } : { svg: v.svg }), alt: v.alt, language });
  }
  return file.format === 'docx' ? readBackDocx(file.bytes, texts, charts) : readBackPptx(file.bytes, texts, charts);
}
