/**
 * Reads a digital PDF into paragraphs with page numbers, using pdf.js's text layer.
 *
 * Glyphs are grouped into lines by baseline, put into logical order (Arabic arrives in visual
 * order), and lines into paragraphs by spacing and numbering. Running headers and footers are
 * dropped. A page that shows an image but has no text is a scan, and the document is refused.
 */
import { getDocument, OPS, PasswordResponses } from 'pdfjs-dist/legacy/build/pdf.mjs';
import type { TextItem } from 'pdfjs-dist/types/src/display/api';
import { atomsOf, reorder } from './bidi';
import type { Paragraph, Refusal } from './types';
import { MAX_PAGES } from './types';
import { cleanText } from './text';

interface Line {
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
  /^(?:\(?(?:\d+|[٠-٩]+)(?:[.\-](?:\d+|[٠-٩]+))*[.)]?\s|\(?[a-z]\)\s|\([ivx]+\)\s|\([أ-ي]\)\s|(?:Article|Clause|Section|Annex|Schedule|Appendix|المادة|البند|الملحق|ملحق)\s)/i;

const MARKS_ONLY = /^\p{M}+$/u;
const ARABIC_MARK = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/;

/** Builds the page's lines, each in reading order. */
function linesOfPage(items: TextItem[], page: number): Line[] {
  const glyphs = items
    // pdf.js sometimes adds a zero-width space beside a mark; it is not a word break.
    .filter((it) => it.str.length > 0 && it.transform && !(it.str.trim() === '' && it.width < 0.5))
    .map((it) => ({
      // pdf.js returns right-to-left runs in reading order; turn them back into the order they are drawn.
      atoms: it.dir === 'rtl' ? atomsOf(reorder(atomsOf(it.str), 'rtl')) : atomsOf(it.str),
      x: it.transform[4] as number,
      y: it.transform[5] as number,
      w: it.width,
      size: Math.hypot(it.transform[2] as number, it.transform[3] as number) || it.height || 10,
    }));
  const bases = glyphs.filter((g) => !MARKS_ONLY.test(g.atoms.join('')));
  // Marks (harakat, accents) are separate glyphs, sometimes on another baseline. An Arabic mark sits
  // just left of its letter on the page; a Latin accent just right of its letter.
  for (const mark of glyphs.filter((g) => MARKS_ONLY.test(g.atoms.join('')))) {
    const row = bases.filter((b) => Math.abs(b.y - mark.y) <= b.size && b.atoms.join('').trim() !== '');
    const arabic = ARABIC_MARK.test(mark.atoms.join(''));
    const base = arabic
      ? row.filter((b) => b.x >= mark.x - 1).sort((a, b) => a.x - b.x)[0]
      : row.filter((b) => b.x <= mark.x + 0.5).sort((a, b) => b.x - a.x)[0];
    if (!base || base.atoms.length === 0) continue;
    const at = arabic ? 0 : base.atoms.length - 1;
    base.atoms[at] += mark.atoms.join('');
    const right = Math.max(base.x + base.w, mark.x + mark.w);
    base.x = Math.min(base.x, mark.x);
    base.w = right - base.x;
  }
  bases.sort((a, b) => b.y - a.y || a.x - b.x);
  const rows: (typeof bases)[] = [];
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
      const gap = lastEnd !== null && g.x - lastEnd > g.size * 0.22;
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

function paragraphsOf(pages: { lines: Line[]; height: number }[]): Paragraph[] {
  const paragraphs: Paragraph[] = [];
  let current: Paragraph | null = null;
  let previous: Line | null = null;
  for (const p of pages) {
    const gaps: number[] = [];
    for (let i = 1; i < p.lines.length; i++) gaps.push(p.lines[i - 1]!.y - p.lines[i]!.y);
    const spacing = median(gaps.filter((g) => g > 0)) || 14;
    const widest = p.lines.reduce((m, l) => Math.max(m, l.right - l.left), 0);
    p.lines.forEach((line, index) => {
      let breaks = current === null || STARTS_BLOCK.test(line.text);
      if (!breaks && previous) {
        if (index === 0) {
          // First line of a page: it continues the last paragraph only if that one did not end.
          breaks = ENDS_SENTENCE.test(previous.text);
        } else {
          const gap = previous.y - line.y;
          const shortPrevious = previous.right - previous.left < widest * 0.75;
          breaks = gap > spacing * 1.3 || Math.abs(line.size - previous.size) > 1.5 || (shortPrevious && ENDS_SENTENCE.test(previous.text)) || (shortPrevious && !ENDS_SENTENCE.test(previous.text) && previous.text.length < 80);
        }
      }
      if (breaks) {
        current = { text: line.text, pageStart: line.page, pageEnd: line.page };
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

export async function readPdf(bytes: Uint8Array): Promise<{ paragraphs: Paragraph[]; pageCount: number } | Refusal> {
  const task = getDocument({ data: bytes.slice(), disableFontFace: true, useSystemFonts: false, verbosity: 0 });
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
    const pages: { lines: Line[]; height: number }[] = [];
    const scannedPages: number[] = [];
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      // Ligature glyphs stay single characters until the line is in reading order; cleanText expands them after.
      const content = await page.getTextContent({ disableNormalization: true });
      const items = content.items.filter((it): it is TextItem => 'str' in it);
      const ops = await page.getOperatorList();
      const lines = linesOfPage(items, n);
      const letters = lines.reduce((s, l) => s + l.text.replace(/\s/g, '').length, 0);
      if (letters < 10 && ops.fnArray.some((fn) => IMAGE_OPS.has(fn))) scannedPages.push(n);
      pages.push({ lines, height: page.view[3]! - page.view[1]! });
      page.cleanup();
    }
    if (scannedPages.length > 0) return { refused: 'scanned', pages: scannedPages };
    dropRunningLines(pages);
    const paragraphs = paragraphsOf(pages);
    if (paragraphs.length === 0) return { refused: 'empty' };
    return { paragraphs, pageCount: doc.numPages };
  } finally {
    await task.destroy();
  }
}
