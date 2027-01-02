import { readDocx } from './docx';
import { readPdf } from './pdf';
import { segment } from './segment';
import type { Paragraph, ParsedDocument, Refusal } from './types';
import { MAX_BYTES, MAX_PAGES } from './types';

/** Letters in the longest document that is read. A full page of small print has some 6,000, and a Word file doesn't always say how many pages it has. */
const MAX_LETTERS = MAX_PAGES * 6000;
/** Letters in one paragraph, some three full pages of them. What is looked for in a contract is looked for in one paragraph at a time, letter by letter. */
const MAX_PARAGRAPH = 20_000;

/** The same words, with a paragraph that goes on for longer than any true one cut at a space. */
function inParagraphs(paragraphs: readonly Paragraph[]): Paragraph[] {
  return paragraphs.flatMap((paragraph) => {
    if (paragraph.text.length <= MAX_PARAGRAPH) return [paragraph];
    const { text, pageStart, pageEnd, row, column } = paragraph;
    const parts: Paragraph[] = [];
    for (let from = 0; from < text.length; ) {
      let to = Math.min(text.length, from + MAX_PARAGRAPH);
      if (to < text.length) {
        const space = text.lastIndexOf(' ', to);
        if (space > from) to = space;
        // A letter written in two halves, as an emoji is, stays whole.
        else if (/[\uD800-\uDBFF]/.test(text[to - 1]!)) to -= 1;
      }
      const part = text.slice(from, to).trim();
      // Only the first begins where the paragraph does, with its number and its style.
      if (part) parts.push(parts.length === 0 ? { ...paragraph, text: part } : { text: part, pageStart, pageEnd, ...(row && { row }), ...(column !== undefined && { column }) });
      from = to;
    }
    return parts;
  });
}

export type ParseResult = ({ ok: true } & ParsedDocument) | ({ ok: false } & Refusal);

/** What a file is, from its first bytes rather than its name. */
export function detectFormat(bytes: Uint8Array): 'pdf' | 'docx' | 'doc' | 'unknown' {
  const head = Array.from(bytes.subarray(0, 8));
  if (head[0] === 0x25 && head[1] === 0x50 && head[2] === 0x44 && head[3] === 0x46) return 'pdf';
  if (head[0] === 0x50 && head[1] === 0x4b && head[2] === 0x03 && head[3] === 0x04) return 'docx';
  if (head[0] === 0xd0 && head[1] === 0xcf && head[2] === 0x11 && head[3] === 0xe0) return 'doc';
  return 'unknown';
}

/** Reads a PDF or Word file into passages, or explains why it cannot be read. */
export async function parseDocument(bytes: Uint8Array, { given = false } = {}): Promise<ParseResult> {
  if (bytes.byteLength > MAX_BYTES) return { ok: false, refused: 'too_large' };
  const format = detectFormat(bytes);
  if (format === 'doc' || format === 'unknown') return { ok: false, refused: 'unsupported' };
  const read = format === 'pdf' ? await readPdf(bytes, { given }) : readDocx(bytes);
  if ('refused' in read) return { ok: false, ...read };
  if (read.paragraphs.reduce((n, p) => n + p.text.length, 0) > MAX_LETTERS) return { ok: false, refused: 'too_many_pages' };
  return { ok: true, ...segment(inParagraphs(read.paragraphs), read.pageCount) };
}
