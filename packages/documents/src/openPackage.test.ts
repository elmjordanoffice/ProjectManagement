import { describe, expect, it } from 'vitest';
import { strToU8, zipSync } from 'fflate';
import { archiveFormat } from './archiveFile';
import { MAX_UNPACKED, MAX_WORD_TEXT, openPackage, PackageTooLarge } from './openPackage';
import { parseDocument } from './parse';
import { readTemplate } from './templates';
import { readXlsx } from './xlsx';

const MB = 1024 * 1024;
const WORD = '<Types><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>';
/** A small file whose named part holds `words` and is `size` long once it is unpacked: what follows the words is empty space. */
const swollen = (part: string, size: number, words = '', rest: Record<string, string> = {}) => {
  const long = new Uint8Array(size).fill(32);
  long.set(strToU8(words));
  return zipSync({ ...Object.fromEntries(Object.entries(rest).map(([name, text]) => [name, strToU8(text)])), [part]: long }, { level: 1 });
};
const LETTER = '<w:document xmlns:w="w"><w:body><w:p><w:r><w:t>{{project.name}}</w:t></w:r></w:p></w:body></w:document>';
const letter = (size: number) => swollen('word/document.xml', size, LETTER, { '[Content_Types].xml': WORD });

/** What the file's own list says each part comes to, changed to `said`. */
function saying(bytes: Uint8Array, said: number): Uint8Array {
  const out = bytes.slice();
  const view = new DataView(out.buffer);
  for (let i = 0; i < out.length - 46; i++) if (view.getUint32(i, true) === 0x02014b50) view.setUint32(i + 24, said, true);
  return out;
}

// Each makes files of forty megabytes, which takes a busy machine its time.
describe('a package that unpacks to more than a true file does', { timeout: 30_000 }, () => {
  it('is refused by every reader of an Office file, each of which reads the same file where it is smaller', async () => {
    expect(await parseDocument(letter(MB))).toMatchObject({ ok: true });
    expect(await parseDocument(letter(MAX_WORD_TEXT + MB))).toEqual({ ok: false, refused: 'unreadable' });
    expect(readTemplate(letter(MB))).toMatchObject({ format: 'docx' });
    expect(readTemplate(letter(MAX_UNPACKED + MB))).toEqual({ refused: 'unreadable' });
    expect(readXlsx(swollen('xl/workbook.xml', MAX_UNPACKED + MB))).toEqual({ ok: false, reason: 'too_large' });
    expect(archiveFormat(swollen('[Content_Types].xml', MB, WORD))).toBe('docx');
    expect(archiveFormat(swollen('[Content_Types].xml', 2 * MB, WORD))).toBeNull();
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

it('reads no more letters than 600 full pages hold, whatever number of pages a file says it has', { timeout: 30_000 }, async () => {
  const pages = (n: number) => zipSync({ 'word/document.xml': strToU8(`<w:document xmlns:w="w"><w:body>${`<w:p><w:r><w:t>${'word '.repeat(1200)}</w:t></w:r></w:p>`.repeat(n)}</w:body></w:document>`) });
  expect(await parseDocument(pages(590))).toMatchObject({ ok: true });
  expect(await parseDocument(pages(610))).toEqual({ ok: false, refused: 'too_many_pages' });
});

it('has every word of a paragraph that never ends, in passages of a length that can be looked through', async () => {
  const read = async (words: string) => {
    const parsed = await parseDocument(zipSync({ 'word/document.xml': strToU8(`<w:document xmlns:w="w"><w:body><w:p><w:r><w:t>${words}</w:t></w:r></w:p></w:body></w:document>`) }));
    if (!parsed.ok) throw new Error(parsed.refused);
    return parsed.passages.map((p) => p.text);
  };
  for (const [word, times] of [['The Contractor delivers number ', 4000], ['\u{1F4C4}', 30_001], ['a', 50_000]] as const) {
    const words = word.repeat(times).trim();
    const passages = await read(words);
    expect(passages.length).toBeGreaterThan(1);
    expect(Math.max(...passages.map((p) => p.length))).toBeLessThanOrEqual(20_000);
    // Half a letter is no letter: it would be written as a sign for one that is missing.
    expect(passages.every((p) => new TextDecoder().decode(new TextEncoder().encode(p)) === p)).toBe(true);
    expect(passages.join(word.endsWith(' ') ? ' ' : '')).toBe(words);
  }
});

it('opens a file as large as a contract of several hundred pages', { timeout: 30_000 }, () => {
  const size = MAX_UNPACKED - MB;
  expect(openPackage(swollen('word/document.xml', size))['word/document.xml']).toHaveLength(size);
});
