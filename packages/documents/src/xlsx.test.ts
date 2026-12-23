import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { strFromU8, unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { columnName, excelSerial, isoFromSerial, readXlsx, writeXlsx, type ReadSheet } from './xlsx';

const fixtures = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'test', 'fixtures');
const fixture = (name: string) => new Uint8Array(readFileSync(path.join(fixtures, name)));
const values = (sheet: ReadSheet) => sheet.rows.map((r) => r.map((c) => c.value));

describe('spreadsheet dates and columns', () => {
  it('names columns as Excel does', () => {
    expect([0, 25, 26, 27, 51, 52, 701, 702].map(columnName)).toEqual(['A', 'Z', 'AA', 'AB', 'AZ', 'BA', 'ZZ', 'AAA']);
  });

  it('counts days as Excel does, both ways', () => {
    expect(excelSerial('2027-01-10')).toBe(46397);
    expect(excelSerial('1900-03-01')).toBe(61);
    expect(isoFromSerial(46397)).toBe('2027-01-10');
    expect(isoFromSerial(46397.75)).toBe('2027-01-10');
  });
});

describe('writing a spreadsheet', () => {
  const bytes = writeXlsx(
    [
      {
        name: 'Plan: v1 / draft',
        rows: [
          ['Task', 'Start', 'Done', 'Days', 'Late'],
          [{ value: 'Start-up', bold: true }, { date: '2027-01-10' }, { percent: 1 }, 6, false],
          [{ value: 'Confirm the sponsor <and> "contact" & co', indent: 1 }, { date: '2027-01-14' }, { percent: 0.25 }, 5, true],
          [{ value: 'مرحلة البناء', indent: 2 }, null, null, 0, null],
        ],
        widths: [40, 14, 8, 8, 8],
        rtl: true,
      },
      { name: 'Plan: v1 / draft', rows: [['Second']] },
    ],
    { title: 'Project plan', creator: 'Almodeer' },
  );

  it('reads back what it wrote', () => {
    const read = readXlsx(bytes);
    expect(read.ok).toBe(true);
    if (!read.ok) return;
    const [plan, second] = read.sheets;
    expect(plan!.name).toBe('Plan  v1   draft');
    expect(second!.name).toBe('Plan  v1   draft 2');
    expect(values(plan!)).toEqual([
      ['Task', 'Start', 'Done', 'Days', 'Late'],
      ['Start-up', { date: '2027-01-10' }, 1, 6, false],
      ['Confirm the sponsor <and> "contact" & co', { date: '2027-01-14' }, 0.25, 5, true],
      ['مرحلة البناء', null, null, 0],
    ]);
    expect(plan!.rows.map((r) => r[0]!.indent)).toEqual([0, 0, 1, 2]);
  });

  it('freezes and filters the heading row, and reads right to left when asked', () => {
    const parts = unzipSync(bytes);
    const sheet = strFromU8(parts['xl/worksheets/sheet1.xml']!);
    expect(sheet).toContain('rightToLeft="1"');
    expect(sheet).toContain('state="frozen"');
    expect(sheet).toContain('<autoFilter ref="A1:E4"/>');
    expect(strFromU8(parts['xl/workbook.xml']!)).toContain('_xlnm._FilterDatabase');
    expect(strFromU8(parts['xl/styles.xml']!)).toContain('formatCode="d mmm yyyy"');
    expect(strFromU8(parts['docProps/core.xml']!)).toContain('<dc:title>Project plan</dc:title>');
  });
});

describe('reading spreadsheets saved by other programs', () => {
  for (const name of ['sheet-openpyxl.xlsx', 'sheet-libreoffice.xlsx']) {
    it(`reads ${name}: shared and rich text, dates by their format, numbers, true and false, indents`, () => {
      const read = readXlsx(fixture(name));
      expect(read.ok).toBe(true);
      if (!read.ok) return;
      expect(read.sheets.map((s) => s.name)).toEqual(['Plan', 'Second']);
      const rows = values(read.sheets[0]!);
      expect(rows[0]).toEqual(['Name', 'When', 'Count', 'Share', 'Done', 'Note']);
      expect(rows[1]).toEqual(['Discovery', { date: '2027-01-10' }, 10, 0.25, false, 'مرحلة الاكتشاف']);
      expect(rows[2]!.slice(0, 6)).toEqual(['Interviews', { date: '2027-02-28' }, 5.5, 1, true, 'Bold and plain']);
      expect(read.sheets[0]!.rows[2]![0]!.indent).toBe(1);
      // A cell far from the rest keeps its place, with empty rows and cells before it.
      expect(rows[4]![7]).toBe('far away');
      expect(rows[3]).toEqual([]);
      expect(values(read.sheets[1]!)).toEqual([['Only']]);
    });
  }

  it('refuses what is not a spreadsheet', () => {
    expect(readXlsx(new TextEncoder().encode('not a zip'))).toEqual({ ok: false, reason: 'unreadable' });
    expect(readXlsx(fixture('scan.pdf'))).toEqual({ ok: false, reason: 'unreadable' });
  });
});

describe('amounts of money', () => {
  it('writes an amount as an exact number in a format with its minor digits, which reads back as that number', () => {
    const bytes = writeXlsx([
      {
        name: 'Costs',
        rows: [
          ['Line', 'Amount'],
          ['Design', { amount: '406500.00', digits: 2 }],
          ['Fils', { amount: '-1.005', digits: 3 }],
        ],
      },
    ]);
    const styles = strFromU8(unzipSync(bytes)['xl/styles.xml']!);
    expect(styles).toContain('formatCode="#,##0.00"');
    expect(styles).toContain('formatCode="#,##0.000"');
    const read = readXlsx(bytes);
    expect(read.ok && values(read.sheets[0]!)).toEqual([
      ['Line', 'Amount'],
      ['Design', 406500],
      ['Fils', -1.005],
    ]);
  });
});
