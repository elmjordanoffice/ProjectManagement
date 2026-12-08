/**
 * The finance import (docs/spaces-and-registers.md section 6.10): finance's Excel export of costs,
 * read through a column mapping the manager confirms. The file is kept, encrypted, under its
 * fingerprint, so the preview and the import both read the same bytes again on the server and
 * nothing the app sends becomes a cost except the mapping and the choice made for each row. Each row
 * is matched to a line by name, ignoring case and spacing; a row that matches no line is given one or
 * left out before the import is applied.
 */
import { readXlsx, type ReadCell } from '@almodeer/documents';
import { blankRow, type ImportCell } from '@almodeer/domain';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import type { FileStore } from '../files';

export const MAX_FINANCE_BYTES = 5 * 1024 * 1024;
/** Data rows read from one file; finance exports a month or a quarter at a time. */
export const MAX_FINANCE_ROWS = 2000;

export const financeFileInput = z.object({
  key: z.string().regex(/^[0-9a-f-]{36}\/[0-9a-f]{64}$/),
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
  name: z.string().trim().min(1).max(255),
});
export type FinanceFile = z.infer<typeof financeFileInput>;

export type FinanceSheet = { ok: true; headings: string[]; rows: ImportCell[][] } | { ok: false; error: 'unreadable' | 'noRows' | 'tooMany' };

const cellOf = (c: ReadCell | undefined): ImportCell => (c ? c.value : null);

/** The first sheet with rows: its first row that holds anything is the headings, the rows after it are the costs. */
export function readFinanceSheet(bytes: Uint8Array): FinanceSheet {
  const read = readXlsx(bytes);
  if (!read.ok) return { ok: false, error: 'unreadable' };
  for (const sheet of read.sheets) {
    const rows = sheet.rows.map((r) => r.map(cellOf));
    const start = rows.findIndex((r) => !blankRow(r));
    if (start < 0) continue;
    const data = rows.slice(start + 1);
    if (data.filter((r) => !blankRow(r)).length === 0) return { ok: false, error: 'noRows' };
    if (data.length > MAX_FINANCE_ROWS) return { ok: false, error: 'tooMany' };
    const width = Math.max(...rows.slice(start).map((r) => r.length));
    const headings = Array.from({ length: width }, (_, i) => {
      const h = rows[start]![i];
      return h === null || h === undefined ? '' : typeof h === 'object' ? h.date : String(h).trim();
    });
    return { ok: true, headings, rows: data };
  }
  return { ok: false, error: 'noRows' };
}

/**
 * The bytes of a finance file this organisation stored, checked against its fingerprint. A key of
 * another organisation is refused before anything is read.
 */
export async function financeBytes(files: FileStore, orgId: string, file: FinanceFile): Promise<Uint8Array> {
  if (!file.key.startsWith(`${orgId}/`) || !file.key.endsWith(`/${file.sha256}`)) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
  try {
    return await files.get(file.key);
  } catch {
    throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
  }
}
