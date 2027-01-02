/**
 * Reads a digital PDF into paragraphs with page numbers, using pdf.js's text layer.
 *
 * Glyphs are grouped into lines by baseline, put into logical order (Arabic arrives in visual
 * order), and lines into paragraphs by spacing and numbering. Running headers and footers are
 * dropped. A page that shows an image but has no text is a scan, and the document is refused.
 */
import { getDocument, OPS, PasswordResponses } from 'pdfjs-dist/legacy/build/pdf.mjs';
import type { PDFPageProxy, TextContent, TextItem } from 'pdfjs-dist/types/src/display/api';
import { atomsOf, drawnOrder, reorder } from './bidi';
import type { Paragraph, Refusal } from './types';
import { MAX_PAGES } from './types';
import { ARABIC_LETTER, cleanText } from './text';

export interface Line {
  text: string;
  page: number;
  /** Baseline height from the bottom of the page. */
  y: number;
  left: number;
  right: number;
  size: number;
}

const IMAGE_OPS = new Set<number>([OPS.paintImageXObject, OPS.paintInlineImageXObject, OPS.paintImageMaskXObject]);

/** A clause number, a lettered item or a heading word at the start of a line starts a new paragraph. */
const STARTS_BLOCK =
  /^(?:\(?(?:\d+|[٠-٩]+)(?:[.\-](?:\d+|[٠-٩]+))*[.)]?\s|(?:[A-Z]|[أ-ي])(?:[.\-](?:\d+|[٠-٩]+))+\s|\(?[a-z]\)\s|\([ivx]+\)\s|\([أ-ي]\)\s|(?:Article|Clause|Section|Annex|Schedule|Appendix|المادة|البند|الملحق|ملحق)\s)/;

const MARKS_ONLY = /^\p{M}+$/u;
const ARABIC_MARK = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/;
/** How far a mark may sit from its letter's pen position, as a share of the type size. */
const MARK_NUDGE = 0.05;

interface Glyph {
  atoms: string[];
  x: number;
  y: number;
  w: number;
  size: number;
  /** Its place in the order the page draws its text. */
  order: number;
}

type Mark = Omit<Glyph, 'atoms' | 'w'> & { text: string };

/**
 * Adds a mark to the atom it sits over. A ligature is spelt out so that the mark follows the letter under
 * it; `at` is where the mark sits across the glyph, from 0 at its left edge to 1 at its right.
 */
function withMark(atom: string, mark: string, at: number): string {
  const letters = atomsOf(atom.normalize('NFKC'));
  if (letters.length < 2) return atom + mark;
  // An Arabic ligature's letters run from its right edge.
  const along = ARABIC_LETTER.test(letters[0]!) ? 1 - at : at;
  letters[Math.min(letters.length - 1, Math.max(0, Math.floor(along * letters.length)))] += mark;
  return letters.join('');
}

/**
 * Puts each mark on the letter it is drawn over. A mark is drawn from its letter's pen position, give or
 * take a small nudge: the letter's left edge in right-to-left text (which is drawn in visual order), its
 * right edge in left-to-right text. Of the glyphs under that point, the mark takes the one drawn closest
 * to it in the page's drawing order, since a mark is drawn just before or after its letter; that keeps a
 * mark raised or lowered toward the next line on its own line.
 */
function attachMarks(marks: Mark[], glyphs: Glyph[]): void {
  for (const mark of marks) {
    const probe = mark.x + (ARABIC_MARK.test(mark.text) ? 1 : -1) * mark.size * MARK_NUDGE;
    const off = (g: Glyph) => Math.max(0, g.x - probe, probe - g.x - g.w);
    const apart = (g: Glyph) => Math.abs(g.order - mark.order);
    let base: Glyph | undefined;
    for (const g of glyphs) {
      if (Math.abs(g.y - mark.y) > g.size) continue;
      if (!base || off(g) < off(base) || (off(g) === off(base) && apart(g) < apart(base))) base = g;
    }
    if (!base || off(base) > mark.size) continue;
    const across = base.w > 0 ? Math.min(Math.max((probe - base.x) / base.w, 0), 1) * base.atoms.length : 0;
    let index = -1;
    base.atoms.forEach((a, i) => {
      if (a.trim() !== '' && (index < 0 || Math.abs(i + 0.5 - across) < Math.abs(index + 0.5 - across))) index = i;
    });
    base.atoms[index] = withMark(base.atoms[index]!, mark.text, Math.min(Math.max(across - index, 0), 1));
  }
}

/**
 * How far apart two glyphs stand, in the type's size, where a word ends. An Arabic font may kern two letters of one word
 * 0.14 apart, and its space is 0.236 wide, which a program that sets letters on whole pixels prints as 0.214.
 */
const WORD_GAP = 0.18;

/** Builds the page's lines, each in reading order. Exported for its tests. */
export function linesOfPage(items: TextItem[], page: number): Line[] {
  const bases: Glyph[] = [];
  const marks: Mark[] = [];
  items.forEach((it, order) => {
    // A glyph the PDF maps to no character comes back as U+0000 (a font's combined shadda and fatha, for
    // one). What it stood for cannot be recovered, and it is not text.
    const str = it.str.replaceAll('\u0000', '');
    // pdf.js adds a space item wherever two glyphs stand a tenth of the type size apart, which kerning
    // does inside a word (ـأ before ك in "تأكيد"). Word gaps are measured from the glyphs below instead.
    if (!it.transform || str.trim() === '') return;
    const at = {
      x: it.transform[4] as number,
      y: it.transform[5] as number,
      size: Math.hypot(it.transform[2] as number, it.transform[3] as number) || it.height || 10,
      order,
    };
    // A mark (haraka, accent) is a glyph of its own, sometimes on another baseline, and pdf.js may put
    // a space before it, carried over from the space glyph drawn just before it (" ً").
    const mark = str.normalize('NFKC').replace(/\s/g, '');
    if (MARKS_ONLY.test(mark)) marks.push({ ...at, text: mark });
    // pdf.js returns right-to-left runs in reading order; turn them back into the order they are drawn.
    else bases.push({ ...at, w: it.width, atoms: it.dir === 'rtl' ? atomsOf(drawnOrder(atomsOf(str))) : atomsOf(str) });
  });
  attachMarks(marks, bases);
  bases.sort((a, b) => b.y - a.y || a.x - b.x);
  const rows: Glyph[][] = [];
  for (const g of bases) {
    const row = rows.find((r) => Math.abs(r[0]!.y - g.y) <= Math.max(1.5, g.size * 0.3));
    if (row) row.push(g);
    else rows.push([g]);
  }
  const lines: Line[] = [];
  for (const row of rows) {
    row.sort((a, b) => a.x - b.x);
    const atoms: string[] = [];
    let lastEnd: number | null = null;
    for (const g of row) {
      const gap = lastEnd !== null && g.x - lastEnd > g.size * WORD_GAP;
      if (gap && atoms[atoms.length - 1] !== ' ' && g.atoms[0] !== ' ') atoms.push(' ');
      atoms.push(...g.atoms);
      lastEnd = g.x + g.w;
    }
    const text = cleanText(reorder(atoms));
    if (!text) continue;
    const size = row.reduce((s, g) => Math.max(s, g.size), 0);
    lines.push({ text, page, y: row[0]!.y, left: row[0]!.x, right: lastEnd ?? row[0]!.x, size });
  }
  return lines.sort((a, b) => b.y - a.y);
}

const PAGE_NUMBER = /^(?:(?:page|p\.|صفحة|الصفحة)\s*)?[\d٠-٩]+(?:\s*(?:of|\/|من)\s*[\d٠-٩]+)?$/i;

/** Drops lines in the top and bottom margins that repeat across pages, and bare page numbers. */
function dropRunningLines(pages: { lines: Line[]; height: number }[]): void {
  const shape = (t: string) => t.replace(/[\d٠-٩]+/g, '#');
  const counts = new Map<string, number>();
  const inMargin = (l: Line, height: number) => l.y > height * 0.9 || l.y < height * 0.1;
  for (const p of pages) {
    const seen = new Set<string>();
    for (const l of p.lines) if (inMargin(l, p.height)) seen.add(shape(l.text));
    for (const s of seen) counts.set(s, (counts.get(s) ?? 0) + 1);
  }
  const repeated = (t: string) => pages.length >= 2 && (counts.get(shape(t)) ?? 0) >= Math.max(2, Math.ceil(pages.length / 2));
  for (const p of pages) {
    p.lines = p.lines.filter((l) => !(inMargin(l, p.height) && (PAGE_NUMBER.test(l.text) || repeated(l.text))));
  }
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const s = [...values].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)]!;
}

const ENDS_SENTENCE = /[.:;؛!?؟]["'”»)]?$/;

/** Joins a document's lines into paragraphs. Exported for its tests. */
export function paragraphsOf(pages: { lines: Line[]; height: number; column?: 0 | 1 }[]): Paragraph[] {
  const paragraphs: Paragraph[] = [];
  let current: Paragraph | null = null;
  let previous: Line | null = null;
  for (const p of pages) {
    const gaps: number[] = [];
    for (let i = 1; i < p.lines.length; i++) gaps.push(p.lines[i - 1]!.y - p.lines[i]!.y);
    const spacing = median(gaps.filter((g) => g > 0)) || 14;
    const widest = p.lines.reduce((m, l) => Math.max(m, l.right - l.left), 0);
    p.lines.forEach((line, index) => {
      let breaks = current === null;
      if (!breaks && previous) {
        const ended = ENDS_SENTENCE.test(previous.text);
        const shortPrevious = previous.right - previous.left < widest * 0.75;
        if (index === 0) {
          // First line of a page: it continues the last paragraph unless that one ended, the type size
          // changed, or a heading left at the foot of the page (a short line) is followed by a clause.
          breaks = ended || Math.abs(line.size - previous.size) > 1.5 || (shortPrevious && STARTS_BLOCK.test(line.text));
        } else {
          const gap = previous.y - line.y;
          breaks = gap > spacing * 1.3 || Math.abs(line.size - previous.size) > 1.5 || (shortPrevious && ended) || (shortPrevious && !ended && previous.text.length < 80);
          // A clause number starts a new paragraph unless the line before ran on mid-sentence: a wrapped
          // "…as set out in" / "Annex A." or "…under clause" / "4.2 of this Agreement" is one sentence.
          if (!breaks && STARTS_BLOCK.test(line.text)) breaks = ended || shortPrevious;
        }
      }
      if (breaks) {
        current = { text: line.text, pageStart: line.page, pageEnd: line.page, ...(p.column === undefined ? {} : { column: p.column }) };
        paragraphs.push(current);
      } else if (current) {
        current.text += ` ${line.text}`;
        current.pageEnd = line.page;
      }
      previous = line;
    });
  }
  return paragraphs;
}

/** Letters on one page. A full page of small print has some 6,000, and a large drawing a few times that; a made-up page can hold millions. */
const MAX_PAGE_LETTERS = 50_000;

/** A page's text in the order it is drawn, or null once it holds more than any true page does: the rest of it is then never read. */
async function textOf(page: PDFPageProxy): Promise<TextItem[] | null> {
  const items: TextItem[] = [];
  let letters = 0;
  // Ligature glyphs stay single characters until the line is in reading order; cleanText expands them after.
  const pieces = (page.streamTextContent({ disableNormalization: true }) as ReadableStream<TextContent>).getReader();
  for (;;) {
    const { done, value } = await pieces.read();
    if (done) return items;
    for (const it of value.items) {
      if (!('str' in it)) continue;
      items.push(it);
      letters += it.str.length || 1;
    }
    if (letters > MAX_PAGE_LETTERS) {
      await pieces.cancel(new Error('more text than a page holds'));
      return null;
    }
  }
}

/**
 * Reads a PDF into paragraphs. With `columns: 2`, each page is read as two columns split at its
 * middle, the left column's paragraphs before the right's, as a page laid out side by side reads,
 * each paragraph marked with the column it starts in.
 * With `runningLines`, lines repeated in the margins of every page, such as a running header, are
 * kept rather than dropped.
 *
 * pdf.js keeps the bytes for itself, so it has a copy of them unless they are `given` to it, which a large file is.
 */
export async function readPdf(bytes: Uint8Array, options: { columns?: 1 | 2; runningLines?: boolean; given?: boolean } = {}): Promise<{ paragraphs: Paragraph[]; pageCount: number } | Refusal> {
  const task = getDocument({ data: options.given ? bytes : bytes.slice(), disableFontFace: true, useSystemFonts: false, verbosity: 0 });
  let doc;
  try {
    doc = await task.promise;
  } catch (error) {
    await task.destroy();
    const e = error as { name?: string; code?: number };
    if (e.name === 'PasswordException' || e.code === PasswordResponses.NEED_PASSWORD) return { refused: 'password' };
    return { refused: 'unreadable' };
  }
  try {
    if (doc.numPages > MAX_PAGES) return { refused: 'too_many_pages' };
    const pages: { lines: Line[]; height: number; column?: 0 | 1 }[] = [];
    const scannedPages: number[] = [];
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      const items = await textOf(page);
      if (!items) return { refused: 'unreadable' };
      const lines = linesOfPage(items, n);
      const letters = lines.reduce((s, l) => s + l.text.replace(/\s/g, '').length, 0);
      if (letters < 10 && (await page.getOperatorList()).fnArray.some((fn) => IMAGE_OPS.has(fn))) scannedPages.push(n);
      const height = page.view[3]! - page.view[1]!;
      if (options.columns === 2) {
        const middle = (page.view[0]! + page.view[2]!) / 2;
        const left = (it: TextItem) => (it.transform[4] as number) + it.width / 2 < middle;
        pages.push({ lines: linesOfPage(items.filter(left), n), height, column: 0 }, { lines: linesOfPage(items.filter((it) => !left(it)), n), height, column: 1 });
      } else pages.push({ lines, height });
      page.cleanup();
    }
    if (scannedPages.length > 0) return { refused: 'scanned', pages: scannedPages };
    if (!options.runningLines) dropRunningLines(pages);
    const paragraphs = paragraphsOf(pages);
    if (paragraphs.length === 0) return { refused: 'empty' };
    return { paragraphs, pageCount: doc.numPages };
  } finally {
    await task.destroy();
  }
}

/** How many pictures a PDF paints, on all its pages: a logo printed in an export, for one. */
export async function countPdfImages(bytes: Uint8Array): Promise<number> {
  const task = getDocument({ data: bytes.slice(), disableFontFace: true, useSystemFonts: false, verbosity: 0 });
  try {
    const doc = await task.promise;
    let count = 0;
    for (let n = 1; n <= doc.numPages; n++) {
      const ops = await (await doc.getPage(n)).getOperatorList();
      count += ops.fnArray.filter((fn) => IMAGE_OPS.has(fn)).length;
    }
    return count;
  } finally {
    await task.destroy();
  }
}
