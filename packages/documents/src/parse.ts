import { readDocx } from './docx';
import { readPdf } from './pdf';
import { segment } from './segment';
import type { ParsedDocument, Refusal } from './types';
import { MAX_BYTES } from './types';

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
export async function parseDocument(bytes: Uint8Array): Promise<ParseResult> {
  if (bytes.byteLength > MAX_BYTES) return { ok: false, refused: 'too_large' };
  const format = detectFormat(bytes);
  if (format === 'doc' || format === 'unknown') return { ok: false, refused: 'unsupported' };
  const read = format === 'pdf' ? await readPdf(bytes) : readDocx(bytes);
  if ('refused' in read) return { ok: false, ...read };
  return { ok: true, ...segment(read.paragraphs, read.pageCount) };
}
