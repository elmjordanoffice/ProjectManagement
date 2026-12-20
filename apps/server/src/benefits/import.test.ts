import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { writeXlsx } from '@almodeer/documents';
import { readBenefitSheet } from './import';

const here = path.dirname(fileURLToPath(import.meta.url));
const utf8 = (text: string) => new TextEncoder().encode(text);

describe('the values file', () => {
  it('reads qlr-benefit-values.xlsx: its columns and its four rows', () => {
    const read = readBenefitSheet(new Uint8Array(readFileSync(path.resolve(here, '../../../e2e/fixtures/qlr-benefit-values.xlsx'))));
    expect(read.ok).toBe(true);
    if (!read.ok) return;
    expect(read.columns).toEqual({ benefit: 0, for: 1, value: 2, from: 3, note: 4 });
    expect(read.rows.map((r) => [r[0], r[1], r[2]])).toEqual([
      ['B1', '2027-02', 2350],
      ['B3', '2027-02', 7400],
      ['B4', '2027-02', 12],
      ['B2', '2027-04', 1.7],
    ]);
  });

  it('reads a CSV with a byte-order mark and Arabic headings, quoted cells and commas', () => {
    const read = readBenefitSheet(utf8('\uFEFFالمنفعة,عن,القيمة,المصدر\r\nB1,2027-02,"2,350","Qamar\'s report, February"\r\n'));
    expect(read).toEqual({ ok: true, columns: { benefit: 0, for: 1, value: 2, from: 3, note: -1 }, firstRow: 2, rows: [['B1', '2027-02', '2,350', "Qamar's report, February"]] });
  });

  it('says on which of the sheet’s rows its data starts, so the preview names each row as the file numbers it (review finding 15)', () => {
    const empty = writeXlsx([{ name: 'Values', rows: [[], ['Benefit', 'For', 'Value'], ['B1', '2027-02', 2350]] }]);
    expect(readBenefitSheet(empty)).toMatchObject({ ok: true, firstRow: 3 });
    const xlsx = readBenefitSheet(new Uint8Array(readFileSync(path.resolve(here, '../../../e2e/fixtures/qlr-benefit-values.xlsx'))));
    expect(xlsx).toMatchObject({ ok: true, firstRow: 2 });
  });

  it('says why a file cannot be imported: not a spreadsheet, no rows, no Benefit, For and Value columns', () => {
    expect(readBenefitSheet(new Uint8Array([0xff, 0xfe, 0x00]))).toEqual({ ok: false, error: 'unreadable' });
    expect(readBenefitSheet(utf8('Benefit,For,Value\n'))).toEqual({ ok: false, error: 'noRows' });
    expect(readBenefitSheet(utf8('Name,Amount\nB1,3\n'))).toEqual({ ok: false, error: 'noColumns' });
    expect(readBenefitSheet(writeXlsx([{ name: 'Empty', rows: [] }]))).toEqual({ ok: false, error: 'noRows' });
  });
});
