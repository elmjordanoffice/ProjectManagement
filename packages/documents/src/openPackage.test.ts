import { describe, expect, it } from 'vitest';
import { strToU8, zipSync } from 'fflate';
import { archiveFormat } from './archiveFile';
import { MAX_UNPACKED, openPackage, PackageTooLarge } from './openPackage';
import { parseDocument } from './parse';
import { readTemplate } from './templates';
import { readXlsx } from './xlsx';

const MB = 1024 * 1024;
const WORD = '<Types><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>';
/** A small file whose named part is `size` long once it is unpacked. */
const swollen = (part: string, size: number, rest: Record<string, string> = {}) =>
  zipSync({ ...Object.fromEntries(Object.entries(rest).map(([name, words]) => [name, strToU8(words)])), [part]: new Uint8Array(size).fill(32) });

/** What the file's own list says each part comes to, changed to `said`. */
function saying(bytes: Uint8Array, said: number): Uint8Array {
  const out = bytes.slice();
  const view = new DataView(out.buffer);
  for (let i = 0; i < out.length - 46; i++) if (view.getUint32(i, true) === 0x02014b50) view.setUint32(i + 24, said, true);
  return out;
}

describe('a package that unpacks to more than a true file does', () => {
  it('is refused before it is unpacked, by every reader of an Office file', async () => {
    const before = process.memoryUsage().arrayBuffers;
    const document = swollen('word/document.xml', 60 * MB, { '[Content_Types].xml': WORD });
    const began = performance.now();
    expect(await parseDocument(document)).toEqual({ ok: false, refused: 'unreadable' });
    expect(readTemplate(document)).toEqual({ refused: 'unreadable' });
    expect(readXlsx(swollen('xl/worksheets/sheet1.xml', 60 * MB))).toEqual({ ok: false, reason: 'too_large' });
    expect(archiveFormat(swollen('[Content_Types].xml', 2 * MB))).toBeNull();
    expect(performance.now() - began).toBeLessThan(2000);
    expect(process.memoryUsage().arrayBuffers - before).toBeLessThan(200 * MB);
  });

  it('is found by what all its parts come to together, not by the largest', () => {
    const parts = Object.fromEntries(Array.from({ length: 5 }, (_, i) => [`xl/worksheets/sheet${i}.xml`, new Uint8Array(10 * MB)]));
    expect(() => openPackage(zipSync(parts))).toThrow(PackageTooLarge);
    expect(Object.keys(openPackage(zipSync(parts), (name) => name.endsWith('1.xml')))).toEqual(['xl/worksheets/sheet1.xml']);
  });

  it('is never read past the length it says it has', () => {
    const lying = saying(swollen('word/document.xml', 60 * MB), 1000);
    let read: number | null = null;
    try {
      read = openPackage(lying)['word/document.xml']!.length;
    } catch {
      // Refused outright is as good.
    }
    expect(read === null || read <= 1000).toBe(true);
  });
});

it('opens a file as large as a contract of several hundred pages', () => {
  const size = MAX_UNPACKED - MB;
  expect(openPackage(swollen('word/document.xml', size))['word/document.xml']).toHaveLength(size);
});
