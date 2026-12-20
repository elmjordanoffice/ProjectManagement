/**
 * Importing benefit values (docs/closure-and-portfolio.md section 5.3): the spreadsheet a client already
 * sends, as Excel or CSV, with the columns Benefit, For, Value, From and Note, read with
 * packages/documents' readers as the finance import reads its file. The file is kept, encrypted, under
 * its fingerprint, so the preview and the import both read the same bytes again on the server and
 * nothing the app sends becomes a value except the choice to correct, with its reason.
 */
import { csvRows, readXlsx, type ReadCell } from '@almodeer/documents';
import { importColumns, type ImportCellValue, type ImportColumn } from '@almodeer/domain';

export const MAX_BENEFIT_BYTES = 5 * 1024 * 1024;
/** Data rows read from one file: a few benefits over a few years of months. */
export const MAX_BENEFIT_ROWS = 2000;

export type BenefitSheet =
  /** `firstRow`: the sheet's own number for the first data row, from 1, so the preview names each row as the file numbers it. */
  | { ok: true; columns: Record<ImportColumn, number>; firstRow: number; rows: ImportCellValue[][] }
  | { ok: false; error: 'unreadable' | 'noRows' | 'noColumns' | 'tooMany' };

const blank = (row: readonly ImportCellValue[]) => row.every((c) => c === null || c === '' || (typeof c === 'string' && c.trim() === ''));

/** Looks like a zip (an .xlsx file) by its first bytes. */
const isZip = (bytes: Uint8Array) => bytes.length > 3 && bytes[0] === 0x50 && bytes[1] === 0x4b;

/** The rows of the first sheet with rows (or of the CSV): its first row that holds anything is the headings. */
function rowsOf(bytes: Uint8Array): ImportCellValue[][] | null {
  if (isZip(bytes)) {
    const read = readXlsx(bytes);
    if (!read.ok) return null;
    const sheet = read.sheets.find((s) => s.rows.some((r) => r.some((c) => c && c.value !== null && c.value !== '')));
    return sheet ? sheet.rows.map((r) => r.map((c: ReadCell | undefined) => (c ? c.value : null))) : [];
  }
  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes).replace(/^\uFEFF/, '');
  } catch {
    return null;
  }
  return csvRows(text);
}

/** The sheet's columns and its data rows, or why it cannot be imported. */
export function readBenefitSheet(bytes: Uint8Array): BenefitSheet {
  const rows = rowsOf(bytes);
  if (rows === null) return { ok: false, error: 'unreadable' };
  const start = rows.findIndex((r) => !blank(r));
  if (start < 0) return { ok: false, error: 'noRows' };
  const headings = rows[start]!.map((h) => (h === null || h === undefined ? '' : typeof h === 'object' ? h.date : String(h)));
  const columns = importColumns(headings);
  if (!columns) return { ok: false, error: 'noColumns' };
  const data = rows.slice(start + 1);
  if (data.filter((r) => !blank(r)).length === 0) return { ok: false, error: 'noRows' };
  if (data.length > MAX_BENEFIT_ROWS) return { ok: false, error: 'tooMany' };
  return { ok: true, columns, firstRow: start + 2, rows: data };
}
