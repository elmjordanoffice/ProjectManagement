/**
 * Spreadsheets (.xlsx) read and written directly as the zipped XML they are, so the server needs
 * no spreadsheet library. Writing covers what an export needs: text, numbers, dates, percentages,
 * bold headings, indented outline rows, a frozen heading row, a filter, column widths and sheets
 * that read right to left. Reading covers what an import needs from a file saved by Excel, Google
 * Sheets, LibreOffice or Microsoft Project: every cell's value, dates recognised from their number
 * format, and each cell's indent (an outline shown by indenting the names).
 */
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { XMLParser } from 'fast-xml-parser';

// ---------------------------------------------------------------------------------------------
// Writing.

/**
 * One cell to write. A date is an ISO date (YYYY-MM-DD); a percent is a fraction (0.5 is 50%); an
 * amount of money is a plain decimal with the currency's minor digits ("406500.00"), written as a
 * number with grouping and exactly those digits, never through a floating-point number.
 */
export type WriteValue = string | number | boolean | null | { date: string } | { percent: number } | { amount: string; digits: number };

export interface WriteCell {
  value: WriteValue;
  bold?: boolean;
  /** Indent steps, for an outline: each step is about three characters. */
  indent?: number;
}

export interface WriteSheet {
  name: string;
  /** The first row is the heading row: bold, frozen, with a filter. */
  rows: (WriteCell | WriteValue)[][];
  /** Column widths in characters. */
  widths?: number[];
  /** Columns ordered from the right, for a sheet in Arabic. */
  rtl?: boolean;
}

const escapeXml = (s: string) =>
  s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    // Control characters other than tab and line breaks are not allowed in XML at all.
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');

/** A column's letters: 0 is A, 25 is Z, 26 is AA. */
export function columnName(index: number): string {
  let n = index + 1;
  let name = '';
  while (n > 0) {
    const r = (n - 1) % 26;
    name = String.fromCharCode(65 + r) + name;
    n = Math.floor((n - 1) / 26);
  }
  return name;
}

const DAY_MS = 86_400_000;
/** Excel counts days from 30 December 1899 (its 1900 calendar wrongly has 29 February 1900, which this skips past). */
const EPOCH = Date.UTC(1899, 11, 30);

/** An ISO date as Excel's day number. */
export function excelSerial(iso: string): number {
  return Math.round((Date.parse(`${iso}T00:00:00Z`) - EPOCH) / DAY_MS);
}

/** Excel's day number as an ISO date (the time of day, if any, is dropped). */
export function isoFromSerial(serial: number): string {
  return new Date(EPOCH + Math.floor(serial) * DAY_MS).toISOString().slice(0, 10);
}

type Style = { bold: boolean; kind: 'plain' | 'date' | 'percent' | `amount${number}`; indent: number };
const styleKey = (s: Style) => `${s.bold ? 1 : 0}:${s.kind}:${s.indent}`;
const isCell = (c: WriteCell | WriteValue): c is WriteCell => typeof c === 'object' && c !== null && 'value' in c;

/** Sheet names: at most 31 characters, none of : \ / ? * [ ], unique in the workbook. */
function sheetNames(names: string[]): string[] {
  const used = new Set<string>();
  return names.map((raw, i) => {
    const base = raw.replace(/[:\\/?*[\]]/g, ' ').trim().slice(0, 31) || `Sheet${i + 1}`;
    let name = base;
    for (let n = 2; used.has(name.toLowerCase()); n++) name = `${base.slice(0, 27)} ${n}`;
    used.add(name.toLowerCase());
    return name;
  });
}

/** Writes sheets as an .xlsx file. */
export function writeXlsx(sheets: WriteSheet[], meta: { title?: string; creator?: string } = {}): Uint8Array {
  const styles: Style[] = [{ bold: false, kind: 'plain', indent: 0 }];
  const index = new Map<string, number>([[styleKey(styles[0]!), 0]]);
  const styleOf = (s: Style) => {
    const key = styleKey(s);
    let at = index.get(key);
    if (at === undefined) {
      at = styles.length;
      styles.push(s);
      index.set(key, at);
    }
    return at;
  };

  const names = sheetNames(sheets.map((s) => s.name));
  const sheetXml = sheets.map((sheet, si) => {
    const width = Math.max(1, ...sheet.rows.map((r) => r.length));
    const rows = sheet.rows
      .map((row, ri) => {
        const cells = row
          .map((raw, ci) => {
            const cell: WriteCell = isCell(raw) ? raw : { value: raw };
            const value = cell.value;
            if (value === null || value === '') return '';
            const ref = `${columnName(ci)}${ri + 1}`;
            const bold = cell.bold ?? ri === 0;
            const indent = Math.max(0, Math.min(15, cell.indent ?? 0));
            if (typeof value === 'object' && 'date' in value) {
              return `<c r="${ref}" s="${styleOf({ bold, kind: 'date', indent: 0 })}"><v>${excelSerial(value.date)}</v></c>`;
            }
            if (typeof value === 'object' && 'percent' in value) {
              return `<c r="${ref}" s="${styleOf({ bold, kind: 'percent', indent: 0 })}"><v>${value.percent}</v></c>`;
            }
            if (typeof value === 'object' && 'amount' in value) {
              const digits = Math.max(0, Math.min(3, Math.floor(value.digits)));
              const amount = /^-?\d+(\.\d+)?$/.test(value.amount) ? value.amount : '0';
              return `<c r="${ref}" s="${styleOf({ bold, kind: `amount${digits}`, indent: 0 })}"><v>${amount}</v></c>`;
            }
            const s = styleOf({ bold, kind: 'plain', indent });
            if (typeof value === 'number') return `<c r="${ref}" s="${s}"><v>${value}</v></c>`;
            if (typeof value === 'boolean') return `<c r="${ref}" s="${s}" t="b"><v>${value ? 1 : 0}</v></c>`;
            return `<c r="${ref}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`;
          })
          .join('');
        return `<row r="${ri + 1}">${cells}</row>`;
      })
      .join('');
    const last = `${columnName(width - 1)}${Math.max(1, sheet.rows.length)}`;
    const cols = sheet.widths?.length
      ? `<cols>${sheet.widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${Math.max(4, Math.min(120, w))}" customWidth="1"/>`).join('')}</cols>`
      : '';
    const frozen = sheet.rows.length > 1 ? '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>' : '';
    const filter = sheet.rows.length > 1 ? `<autoFilter ref="A1:${last}"/>` : '';
    return {
      xml:
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n` +
        `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
        `<dimension ref="A1:${last}"/>` +
        `<sheetViews><sheetView workbookViewId="0"${sheet.rtl ? ' rightToLeft="1"' : ''}${si === 0 ? ' tabSelected="1"' : ''}>${frozen}</sheetView></sheetViews>` +
        `<sheetFormatPr defaultRowHeight="15"/>${cols}<sheetData>${rows}</sheetData>${filter}</worksheet>`,
      filterRange: filter ? `'${names[si]!.replace(/'/g, "''")}'!$A$1:$${columnName(width - 1)}$${Math.max(1, sheet.rows.length)}` : null,
    };
  });

  const DATE_FORMAT = 164;
  // Amounts with 0 to 3 minor digits take formats 165 to 168: "#,##0", "#,##0.0" and so on.
  const AMOUNT_FORMAT = 165;
  const amountDigits = (kind: Style['kind']) => (kind.startsWith('amount') ? Number(kind.slice('amount'.length)) : null);
  const amountFormats = [...new Set(styles.map((s) => amountDigits(s.kind)).filter((d): d is number => d !== null))].sort();
  const xfs = styles
    .map((s) => {
      const digits = amountDigits(s.kind);
      const numFmt = s.kind === 'date' ? DATE_FORMAT : s.kind === 'percent' ? 9 : digits !== null ? AMOUNT_FORMAT + digits : 0;
      const align = s.indent > 0 ? `<alignment indent="${s.indent}"/>` : '';
      return `<xf numFmtId="${numFmt}" fontId="${s.bold ? 1 : 0}" fillId="0" borderId="0" xfId="0"${numFmt ? ' applyNumberFormat="1"' : ''}${s.bold ? ' applyFont="1"' : ''}${align ? ` applyAlignment="1">${align}</xf>` : '/>'}`;
    })
    .join('');
  const stylesXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n` +
    `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    `<numFmts count="${1 + amountFormats.length}"><numFmt numFmtId="${DATE_FORMAT}" formatCode="d mmm yyyy"/>` +
    amountFormats.map((d) => `<numFmt numFmtId="${AMOUNT_FORMAT + d}" formatCode="#,##0${d > 0 ? `.${'0'.repeat(d)}` : ''}"/>`).join('') +
    `</numFmts>` +
    `<fonts count="2"><font><sz val="11"/><name val="Calibri"/><family val="2"/></font><font><b/><sz val="11"/><name val="Calibri"/><family val="2"/></font></fonts>` +
    `<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>` +
    `<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>` +
    `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>` +
    `<cellXfs count="${styles.length}">${xfs}</cellXfs>` +
    `<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>` +
    `</styleSheet>`;

  const definedNames = sheetXml
    .map((s, i) => (s.filterRange ? `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">${escapeXml(s.filterRange)}</definedName>` : ''))
    .join('');
  const workbook =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n` +
    `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
    `<workbookPr date1904="false"/><bookViews><workbookView/></bookViews>` +
    `<sheets>${names.map((n, i) => `<sheet name="${escapeXml(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets>` +
    (definedNames ? `<definedNames>${definedNames}</definedNames>` : '') +
    `</workbook>`;
  const workbookRels =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    names.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('') +
    `<Relationship Id="rId${names.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>` +
    `</Relationships>`;
  const contentTypes =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n` +
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
    `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
    `<Default Extension="xml" ContentType="application/xml"/>` +
    `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
    names.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('') +
    `<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>` +
    `<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>` +
    `</Types>`;
  const rootRels =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>` +
    `<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>` +
    `</Relationships>`;
  const core =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n` +
    `<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/">` +
    (meta.title ? `<dc:title>${escapeXml(meta.title)}</dc:title>` : '') +
    (meta.creator ? `<dc:creator>${escapeXml(meta.creator)}</dc:creator>` : '') +
    `</cp:coreProperties>`;

  const files: Record<string, Uint8Array> = {
    '[Content_Types].xml': strToU8(contentTypes),
    '_rels/.rels': strToU8(rootRels),
    'docProps/core.xml': strToU8(core),
    'xl/workbook.xml': strToU8(workbook),
    'xl/_rels/workbook.xml.rels': strToU8(workbookRels),
    'xl/styles.xml': strToU8(stylesXml),
  };
  sheetXml.forEach((s, i) => {
    files[`xl/worksheets/sheet${i + 1}.xml`] = strToU8(s.xml);
  });
  return zipSync(files, { level: 6 });
}

// ---------------------------------------------------------------------------------------------
// Reading.

/** A cell's value as read: text, a number, true or false, or a date (YYYY-MM-DD). */
export type ReadValue = string | number | boolean | { date: string } | null;

export interface ReadCell {
  value: ReadValue;
  /** Indent steps from the cell's alignment: an outline drawn by indenting names. */
  indent: number;
}

export interface ReadSheet {
  name: string;
  /** Rows from the first; missing cells are null values. */
  rows: ReadCell[][];
}

export type ReadResult = { ok: true; sheets: ReadSheet[] } | { ok: false; reason: 'unreadable' | 'too_large' };

/** A file inside the spreadsheet larger than this, once unzipped, is refused: no real sheet needs it. */
const MAX_PART_BYTES = 40 * 1024 * 1024;
/** Rows beyond this are not read. */
export const MAX_ROWS = 20_000;
const MAX_COLUMNS = 200;

const ARRAYS = new Set(['sheet', 'Relationship', 'si', 'r', 'row', 'c', 'xf', 'numFmt', 'rPh']);
const reader = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  removeNSPrefix: true,
  parseTagValue: false,
  parseAttributeValue: false,
  trimValues: false,
  processEntities: true,
  // Numeric character references (&#1605;) are how some programs write non-Latin text.
  htmlEntities: true,
  isArray: (name) => ARRAYS.has(name),
});

type X = Record<string, unknown>;
const text = (node: unknown): string => {
  if (node === undefined || node === null) return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  const t = (node as X)['#text'];
  return t === undefined ? '' : String(t);
};
const list = (node: unknown): X[] => (Array.isArray(node) ? (node as X[]) : node ? [node as X] : []);

/** Excel's built-in date formats. */
const BUILTIN_DATES = new Set([14, 15, 16, 17, 22, 27, 30, 36, 45, 46, 47, 50, 57]);

/** Whether a custom number format shows a date: it has day, month or year letters outside quotes and brackets. */
function isDateFormat(code: string): boolean {
  const bare = code.replace(/"[^"]*"/g, '').replace(/\[[^\]]*\]/g, '').replace(/\\./g, '');
  return /[dy]/i.test(bare) || /m{3,}/i.test(bare) || (/m/i.test(bare) && !/[h:s]/i.test(bare) && !/0/.test(bare));
}

/** The cell reference's column: "C12" is 2. */
function columnOf(ref: string): number {
  const letters = /^[A-Z]+/i.exec(ref)?.[0]?.toUpperCase() ?? '';
  let n = 0;
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

const resolve = (base: string, target: string) => {
  if (target.startsWith('/')) return target.slice(1);
  const parts = base.split('/').slice(0, -1);
  for (const seg of target.split('/')) {
    if (seg === '..') parts.pop();
    else if (seg !== '.') parts.push(seg);
  }
  return parts.join('/');
};

/** Reads every sheet of an .xlsx file. */
export function readXlsx(bytes: Uint8Array): ReadResult {
  let parts: Record<string, Uint8Array>;
  let tooLarge = false;
  try {
    parts = unzipSync(bytes, {
      filter: (f) => {
        if (!/\.(xml|rels)$/.test(f.name)) return false;
        if (f.originalSize > MAX_PART_BYTES) {
          tooLarge = true;
          return false;
        }
        return true;
      },
    });
  } catch {
    return { ok: false, reason: 'unreadable' };
  }
  if (tooLarge) return { ok: false, reason: 'too_large' };
  const read = (name: string): X | null => {
    const part = parts[name];
    if (!part) return null;
    try {
      return reader.parse(strFromU8(part)) as X;
    } catch {
      return null;
    }
  };
  const workbook = read('xl/workbook.xml');
  if (!workbook) return { ok: false, reason: 'unreadable' };
  const date1904 = ['1', 'true'].includes(String(((workbook.workbook as X)?.workbookPr as X | undefined)?.['@_date1904'] ?? ''));

  const rels = new Map(
    list(((read('xl/_rels/workbook.xml.rels')?.Relationships as X) ?? {}).Relationship).map((r) => [String(r['@_Id']), resolve('xl/workbook.xml', String(r['@_Target']))]),
  );

  const shared = list(((read('xl/sharedStrings.xml')?.sst as X) ?? {}).si).map((si) => {
    // Plain text, or rich text in runs; phonetic guides (rPh) are not part of the value.
    if (si.t !== undefined) return text(si.t);
    return list(si.r)
      .map((r) => text(r.t))
      .join('');
  });

  const styleSheet = (read('xl/styles.xml')?.styleSheet as X) ?? {};
  const custom = new Map(list((styleSheet.numFmts as X | undefined)?.numFmt).map((f) => [Number(f['@_numFmtId']), String(f['@_formatCode'] ?? '')]));
  const xfs = list((styleSheet.cellXfs as X | undefined)?.xf).map((xf) => {
    const id = Number(xf['@_numFmtId'] ?? 0);
    const format = custom.get(id);
    return {
      date: BUILTIN_DATES.has(id) || (format !== undefined && isDateFormat(format)),
      indent: Number((xf.alignment as X | undefined)?.['@_indent'] ?? 0) || 0,
    };
  });

  const sheets: ReadSheet[] = [];
  for (const s of list(((workbook.workbook as X)?.sheets as X | undefined)?.sheet)) {
    const target = rels.get(String(s['@_id'] ?? s['@_r:id'] ?? ''));
    const doc = target ? read(target) : null;
    if (!doc) continue;
    const rowsXml = list(((doc.worksheet as X)?.sheetData as X | undefined)?.row);
    const rows: ReadCell[][] = [];
    let next = 0;
    for (const row of rowsXml) {
      const at = row['@_r'] ? Number(row['@_r']) - 1 : next;
      next = at + 1;
      if (at >= MAX_ROWS) break;
      const cells: ReadCell[] = [];
      let col = 0;
      for (const c of list(row.c)) {
        const ci = c['@_r'] ? columnOf(String(c['@_r'])) : col;
        col = ci + 1;
        if (ci < 0 || ci >= MAX_COLUMNS) continue;
        const style = xfs[Number(c['@_s'] ?? 0)] ?? { date: false, indent: 0 };
        const type = String(c['@_t'] ?? 'n');
        const raw = text(c.v);
        let value: ReadValue = null;
        if (type === 's') value = shared[Number(raw)] ?? null;
        else if (type === 'inlineStr') value = list((c.is as X | undefined)?.r).length > 0 ? list((c.is as X).r).map((r) => text(r.t)).join('') : text((c.is as X | undefined)?.t);
        else if (type === 'str') value = raw;
        else if (type === 'b') value = raw === '1' || raw === 'true';
        else if (type === 'e') value = null;
        else if (type === 'd') value = /^\d{4}-\d{2}-\d{2}/.test(raw) ? { date: raw.slice(0, 10) } : raw || null;
        else if (raw !== '') {
          const n = Number(raw);
          if (!Number.isFinite(n)) value = raw;
          else if (style.date) value = { date: isoFromSerial(date1904 ? n + 1462 : n) };
          else value = n;
        }
        while (cells.length < ci) cells.push({ value: null, indent: 0 });
        cells[ci] = { value: value === '' ? null : value, indent: style.indent };
      }
      while (rows.length < at) rows.push([]);
      rows[at] = cells;
    }
    sheets.push({ name: String(s['@_name'] ?? ''), rows });
  }
  if (sheets.length === 0) return { ok: false, reason: 'unreadable' };
  return { ok: true, sheets };
}
