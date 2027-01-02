/** What people send is read apart: whatever a file does, everybody else is answered meanwhile and the server goes on. */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';
import { strToU8, zipSync } from 'fflate';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { parseDocument } from '@almodeer/documents';
import { Busy } from '../line';
import { HEAVY_MB, inTheRoom } from '../memory';
import { NOTHING_SAID } from '../reading/openDates';
import { lookThrough, READING, readApart } from './index';

const here = path.dirname(fileURLToPath(import.meta.url));
const contract = new Uint8Array(readFileSync(path.join(here, '../../../e2e/fixtures/contracts/wadi-ghaim-contract.docx')));

/** A Word file of nothing but empty paragraphs, `mb` megabytes of them: small to send, and long to read. */
const empty = (mb: number) => {
  const paragraphs = '<w:p><w:r><w:t>a</w:t></w:r></w:p>'.repeat(Math.floor((mb * 1024 * 1024) / 34));
  return zipSync({ 'word/document.xml': strToU8(`<w:document xmlns:w="x"><w:body>${paragraphs}</w:body></w:document>`) });
};

/** A PDF of one page that draws `letters` letters, each by itself. */
function onePage(letters: number): Uint8Array {
  const drawn = deflateSync(Buffer.from(`BT /F1 1 Tf ${Array.from({ length: letters }, (_, i) => `1 0 0 1 ${(i % 500) + 20} ${800 - Math.floor(i / 500) * 2} Tm (a) Tj`).join('\n')} ET`));
  const parts = [
    '<</Type/Catalog/Pages 2 0 R>>',
    '<</Type/Pages/Kids[3 0 R]/Count 1>>',
    '<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>',
    null,
    '<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>>',
  ];
  const out: Buffer[] = [Buffer.from('%PDF-1.4\n')];
  const at: number[] = [];
  const size = () => out.reduce((n, b) => n + b.length, 0);
  parts.forEach((words, i) => {
    at.push(size());
    out.push(words === null ? Buffer.concat([Buffer.from(`${i + 1} 0 obj\n<</Length ${drawn.length}/Filter/FlateDecode>>\nstream\n`), drawn, Buffer.from('\nendstream\nendobj\n')]) : Buffer.from(`${i + 1} 0 obj\n${words}\nendobj\n`));
  });
  const table = size();
  out.push(Buffer.from(`xref\n0 6\n0000000000 65535 f \n${at.map((n) => `${String(n).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<</Size 6/Root 1 0 R>>\nstartxref\n${table}\n%%EOF`));
  return new Uint8Array(Buffer.concat(out));
}

/** The longest anything else had to wait while `work` was done. */
async function waited<T>(work: () => Promise<T>): Promise<{ answer: T; longest: number; took: number }> {
  const began = performance.now();
  let longest = 0;
  let last = performance.now();
  const look = () => {
    longest = Math.max(longest, performance.now() - last);
    last = performance.now();
  };
  const tick = setInterval(look, 5);
  try {
    const answer = await work();
    look();
    return { answer, longest, took: performance.now() - began };
  } finally {
    clearInterval(tick);
  }
}

const usual = { ...READING };
afterEach(() => {
  Object.assign(READING, usual);
  vi.restoreAllMocks();
});

describe('a file read apart', () => {
  it('is read as it is anywhere', async () => {
    expect(await readApart('document', contract)).toEqual(await parseDocument(contract));
    expect(await readApart('archived', contract)).toMatchObject({ ok: true, format: 'docx' });
    expect(await readApart('template', contract)).toMatchObject({ format: 'docx' });
    expect(await readApart('plan', strToU8('no plan'), { working_weekdays: [0, 1, 2, 3, 4], holidays: [] })).toEqual({ ok: false, error: 'unsupported' });
  }, 60_000);

  it('keeps nobody waiting, however long it takes', async () => {
    const { answer, longest, took } = await waited(() => readApart('document', empty(6)));
    expect(answer.ok).toBe(true);
    // Read in the server's own thread, the wait would be all but the whole of it.
    expect(longest).toBeLessThan(took / 3);
  }, 60_000);

  it('keeps nobody waiting while its words are looked through either', async () => {
    // Each date stands in words of its own, so nothing is looked through once for all.
    const passages = Array.from({ length: 12_000 }, (_, i) => `The supplier delivers part ${i} on ${(i % 28) + 1} March 2027, and the buyer answers within ten days of that delivery in writing.`).map((text, i) => ({ text, ordinal: i + 1, pageStart: 1, pageEnd: 1, clauseRef: null, heading: null, start: 0, end: text.length }));
    const file = { id: 'a', name: 'long.docx', title: 'Long', kind: 'contract' as const, language: 'en' as const, pages: 400, text: passages.map((p) => p.text).join('\n'), passages };
    await readApart('document', contract);
    const { answer, longest, took } = await waited(() => lookThrough('contract', file.text.length, [file], 'Us'));
    expect(answer.days).toHaveLength(28);
    expect(answer.days.flatMap((d) => d.places)).toHaveLength(12_000);
    expect(longest).toBeLessThan(took / 2);
  }, 60_000);

  it('is ended alone when it takes more time or memory than any true file, and the next one is read', async () => {
    const said = vi.spyOn(process.stdout, 'write').mockReturnValue(true);
    const full = () => ({ takesMb: 20, mostMb: process.memoryUsage.rss() / (1024 * 1024) + 60 });
    for (const less of [() => ({ ms: 400, worksMs: 50 }), () => ({ growsMb: 40 }), full]) {
      Object.assign(READING, usual, less());
      expect(await readApart('document', empty(18))).toEqual({ ok: false, refused: 'unreadable' });
      Object.assign(READING, usual);
      expect(await readApart('document', contract)).toMatchObject({ ok: true });
    }
    const told = said.mock.calls.map(([line]) => String(line)).filter((line) => line.includes('file.not_read'));
    expect(told.map((line) => (JSON.parse(line) as { code: string }).code)).toEqual(['time', 'memory', 'memory']);
  }, 60_000);

  it('is not called unreadable where other work had filled the server, and it took no more than its turn has room for', async () => {
    vi.spyOn(process.stdout, 'write').mockReturnValue(true);
    for (const mostMb of [60, process.memoryUsage.rss() / (1024 * 1024) + 60]) {
      Object.assign(READING, { mostMb, takesMb: 1000 });
      await expect(readApart('document', empty(18))).rejects.toBeInstanceOf(Busy);
      Object.assign(READING, usual);
    }
    expect(await readApart('document', contract)).toMatchObject({ ok: true });
  }, 60_000);

  it('is not called unreadable where its thread had too little of the processor to read any file', async () => {
    const said = vi.spyOn(process.stdout, 'write').mockReturnValue(true);
    Object.assign(READING, { ms: 200 });
    await expect(readApart('document', empty(18))).rejects.toBeInstanceOf(Busy);
    Object.assign(READING, usual);
    expect(await readApart('document', contract)).toMatchObject({ ok: true });
    expect(said.mock.calls.map(([line]) => String(line)).find((line) => line.includes('file.not_read'))).toContain('"code":"busy"');
  }, 60_000);

  it('is read in a new thread where the one kept for it is just being ended', async () => {
    // Nobody sent a file for half a minute, and the next one comes in the moment that the thread ends.
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      await readApart('archived', contract);
      vi.advanceTimersByTime(60_000);
      expect(await readApart('archived', contract)).toMatchObject({ ok: true });
    } finally {
      vi.useRealTimers();
    }
    // A paper needs the thread's memory, and words, which wait for no room, come in the moment that it ends.
    const paper = inTheRoom('paper', 'paper', HEAVY_MB, 1000, async () => undefined);
    await expect(readApart('dates', { passages: [], answers: NOTHING_SAID, said: [] })).resolves.toMatchObject({ ok: true });
    await paper;
  }, 60_000);

  // A limit given to the whole process stands above a thread's own, and the watch on what the server grows by is what ends it then.
  it.skipIf(process.env.NODE_OPTIONS?.includes('max-old-space-size'))('is ended alone when it fills the memory its thread has', async () => {
    const said = vi.spyOn(process.stdout, 'write').mockReturnValue(true);
    // The thread open now ends with a file that takes too long, and the next has less room than one file needs.
    Object.assign(READING, { ms: 0, worksMs: 0, heapMb: 48 });
    await readApart('document', empty(18));
    Object.assign(READING, { ms: usual.ms });
    expect(await readApart('document', empty(18))).toEqual({ ok: false, refused: 'unreadable' });
    Object.assign(READING, usual);
    expect(await readApart('document', contract)).toMatchObject({ ok: true });
    expect(said.mock.calls.map(([line]) => String(line)).filter((line) => line.includes('file.not_read')).at(-1)).toContain('ERR_WORKER_OUT_OF_MEMORY');
  }, 60_000);

  it('is refused for a page with more letters than a page has, and read where it has a full page of them', async () => {
    expect(await readApart('document', onePage(6000))).toMatchObject({ ok: true, pageCount: 1 });
    expect(await readApart('document', onePage(400_000))).toEqual({ ok: false, refused: 'unreadable' });
  }, 60_000);
});
