/**
 * What a file added to the archive is (docs/knowledge-and-archive.md sections 5.1 and 5.2): its format,
 * read from its first bytes rather than its name, its media type, and whether its words can be read.
 * - A digital PDF or a Word file holds text, which the archive reads for search only.
 * - A PDF with a page of pictures and no words is a scan; a PNG, JPEG or HEIC is an image. Both are
 *   stored and previewed, never read, and need a description.
 * - Excel and PowerPoint are stored and found by title, description and tags; their words are not read.
 */
import { strFromU8, unzipSync } from 'fflate';
import { readPdf } from './pdf';
import { MAX_BYTES } from './types';

export type ArchiveFormat = 'pdf' | 'docx' | 'xlsx' | 'pptx' | 'png' | 'jpeg' | 'heic';
export type ArchiveTextState = 'text' | 'scan' | 'image' | 'none';

export const ARCHIVE_MEDIA_TYPES: Record<ArchiveFormat, string> = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  png: 'image/png',
  jpeg: 'image/jpeg',
  heic: 'image/heic',
};

/** The file's extension as the archive names a download. */
export const ARCHIVE_EXTENSIONS: Record<ArchiveFormat, string> = { pdf: 'pdf', docx: 'docx', xlsx: 'xlsx', pptx: 'pptx', png: 'png', jpeg: 'jpg', heic: 'heic' };

export type ArchiveFile = { ok: true; format: ArchiveFormat; contentType: string; textState: ArchiveTextState } | { ok: false; refused: 'too_large' | 'unsupported' | 'unreadable' | 'password' };

/** An Office file's kind from its package's content types. */
function officeKind(bytes: Uint8Array): 'docx' | 'xlsx' | 'pptx' | null {
  try {
    const parts = unzipSync(bytes, { filter: (f) => f.name === '[Content_Types].xml' });
    const types = parts['[Content_Types].xml'];
    if (!types) return null;
    const xml = strFromU8(types);
    if (xml.includes('wordprocessingml.document.main')) return 'docx';
    if (xml.includes('spreadsheetml.sheet.main')) return 'xlsx';
    if (xml.includes('presentationml.presentation.main')) return 'pptx';
    return null;
  } catch {
    return null;
  }
}

/** The format of a file from its first bytes. */
export function archiveFormat(bytes: Uint8Array): ArchiveFormat | null {
  const b = bytes;
  if (b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46) return 'pdf';
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'png';
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpeg';
  // An ISO media file whose brand is HEIC or HEIF: "ftyp" at byte 4.
  if (b.length > 12 && String.fromCharCode(...b.subarray(4, 8)) === 'ftyp' && /^(heic|heix|hevc|heim|heis|mif1|msf1)$/.test(String.fromCharCode(...b.subarray(8, 12)))) return 'heic';
  if (b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04) return officeKind(bytes);
  return null;
}

/** Classifies a file for the archive; a PDF is opened to see whether its pages hold words. */
export async function classifyArchiveFile(bytes: Uint8Array): Promise<ArchiveFile> {
  if (bytes.byteLength > MAX_BYTES) return { ok: false, refused: 'too_large' };
  const format = archiveFormat(bytes);
  if (!format) return { ok: false, refused: 'unsupported' };
  const contentType = ARCHIVE_MEDIA_TYPES[format];
  if (format === 'png' || format === 'jpeg' || format === 'heic') return { ok: true, format, contentType, textState: 'image' };
  if (format === 'xlsx' || format === 'pptx') return { ok: true, format, contentType, textState: 'none' };
  if (format === 'docx') return { ok: true, format, contentType, textState: 'text' };
  const read = await readPdf(bytes);
  if ('refused' in read) {
    if (read.refused === 'scanned') return { ok: true, format, contentType, textState: 'scan' };
    if (read.refused === 'password') return { ok: false, refused: 'password' };
    // A PDF with no words and no pictures has nothing to read, but is still a file to keep.
    if (read.refused === 'empty') return { ok: true, format, contentType, textState: 'none' };
    return { ok: false, refused: 'unreadable' };
  }
  return { ok: true, format, contentType, textState: 'text' };
}
