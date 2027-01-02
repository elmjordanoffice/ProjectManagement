/**
 * Whatever reads a contract here reads its passages, so every line of a document stands in one, or is the heading of one.
 * What a passage doesn't hold is found in the text between it and the one before: nothing but its own number, and the one
 * line that is its heading. It is held over every file that the app is shown or tested with, and over texts made at random.
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { readDocx } from './docx';
import { readPdf } from './pdf';
import { MAX_PASSAGE, segment } from './segment';
import type { Paragraph, ParsedDocument } from './types';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const lines = (...texts: string[]): Paragraph[] => texts.map((text) => ({ text, pageStart: 1, pageEnd: 1 }));
const cut = (...texts: string[]) => segment(lines(...texts), 1).passages.map((p) => [p.clauseRef, p.heading, p.text]);

/** A line's number alone, as it stands before a title or a clause: "4.", "4.2", "(3)", "Article 7:", "المادة (٣):". */
const NUMBER = /^(?:(?:Article|Clause|Section|Part|Annex|Schedule|Appendix|Exhibit|Attachment|المادة|مادة|البند|بند|الفقرة|فقرة|الملحق|ملحق)\s+(?:رقم\s+)?)?[(]?(?:[\d٠-٩A-Zء-ي]+)(?:[.\-][\d٠-٩]+)*[)]?\s*[.:)–—-]*$/i;

/** The lines that are told of nowhere: in no passage, and the heading of none. */
function untold({ text, passages }: ParsedDocument): string[] {
  const out: string[] = [];
  let at = 0;
  const plain = (number: string) => number.replace(/[().:\s–—-]+/g, '');
  const between = (end: number, heading: string | null, ref: string | null) => {
    const left = text.slice(at, end).split('\n\n').map((line) => line.trim()).filter(Boolean);
    // A clause's own number is kept beside its words. The last title before a passage is its heading.
    if (ref && left.length && NUMBER.test(left.at(-1)!) && plain(ref).endsWith(plain(left.at(-1)!))) left.pop();
    const title = left.findLastIndex((line) => heading !== null && ([line, line.replace(/[\s:.–—-]+$/, '')].includes(heading) || (line.endsWith(heading) && NUMBER.test(line.slice(0, -heading.length).trim()))));
    out.push(...left.filter((_, i) => i !== title));
  };
  for (const p of passages) {
    expect(p.start).toBeGreaterThanOrEqual(at);
    expect(p.text).toBe(text.slice(p.start, p.end));
    between(p.start, p.heading, p.clauseRef);
    at = p.end;
  }
  between(text.length, null, null);
  return out;
}

const SAMPLES = ['packages/eval/fixtures', 'packages/documents/test/fixtures', 'apps/e2e/fixtures/contracts', 'apps/e2e/fixtures/archive', 'apps/e2e/fixtures/templates'].flatMap((dir) =>
  readdirSync(path.join(root, dir))
    .filter((file) => /\.(?:pdf|docx)$/.test(file) && !/scan/.test(file))
    .map((file) => `${dir}/${file}`),
);

describe('every line of a document', () => {
  it('is told of, in each file the app is shown or tested with', async () => {
    expect(SAMPLES.length).toBeGreaterThan(25);
    for (const file of SAMPLES) {
      const bytes = new Uint8Array(readFileSync(path.join(root, file)));
      const read = file.endsWith('.pdf') ? await readPdf(bytes) : readDocx(bytes);
      if ('refused' in read) throw new Error(`${file}: ${read.refused}`);
      expect([file, untold(segment(read.paragraphs, read.pageCount))]).toEqual([file, []]);
    }
  }, 60_000);

  it('is told of, in texts made at random', () => {
    for (let seed = 1; seed <= 3000; seed++) {
      const all = made(seed);
      const doc = segment(all, 1);
      expect([seed, untold(doc)], all.map((p) => p.text).join('\n')).toEqual([seed, []]);
      for (const p of doc.passages) expect(p.text.trim()).not.toBe('');
      expect(doc.passages.map((p) => p.ordinal)).toEqual(doc.passages.map((_, i) => i + 1));
    }
  });
});

describe('short lines', () => {
  it('that say what one thing is each are text, and stay together', () => {
    expect(cut('PARTICULARS', 'Client: Sidra Utilities Company', 'Completion date: 30 November 2027', 'Contract value: SAR 3,600,000', '1. Term', '1.1 The Agreement starts on signing.')).toEqual([
      [null, 'PARTICULARS', 'Client: Sidra Utilities Company\n\nCompletion date: 30 November 2027\n\nContract value: SAR 3,600,000'],
      ['1.1', 'Term', 'The Agreement starts on signing.'],
    ]);
    expect(cut('الطرف الأول: مؤسسة ركن الأثاث للتجارة', 'الطرف الثاني: جمعية نسيم الخيرية')).toEqual([[null, null, 'الطرف الأول: مؤسسة ركن الأثاث للتجارة\n\nالطرف الثاني: جمعية نسيم الخيرية']]);
  });

  it('that hold a day or an amount are text too, and one with a number is still the heading of what comes under it', () => {
    expect(cut('Practical completion 30 November 2027', 'Contract value SAR 3,600,000', '1. Fee', '1.1 The fee is fixed.')).toEqual([
      [null, null, 'Practical completion 30 November 2027\n\nContract value SAR 3,600,000'],
      ['1.1', 'Fee', 'The fee is fixed.'],
    ]);
    expect(cut('1. Fees', '1.1 The fee is fixed.', '2. Completion by 30 November 2027', '2.1 It may be moved once.', '٣. الإنجاز بحلول ٣٠ نوفمبر ٢٠٢٧', '٣-١ يجوز تأجيله مرة واحدة.')).toEqual([
      ['1.1', 'Fees', 'The fee is fixed.'],
      ['2', null, 'Completion by 30 November 2027'],
      ['2.1', 'Completion by 30 November 2027', 'It may be moved once.'],
      ['٣', null, 'الإنجاز بحلول ٣٠ نوفمبر ٢٠٢٧'],
      ['٣-١', 'الإنجاز بحلول ٣٠ نوفمبر ٢٠٢٧', 'يجوز تأجيله مرة واحدة.'],
    ]);
  });

  it('that stand alone between clauses are both: text, and the heading of the clauses under them', () => {
    expect(cut('SCOPE', '1. The Supplier keeps a plan.', 'Phase 1: Discovery', '2. The Supplier interviews the staff.', '3. The Supplier writes the findings.', 'Phase 2: Build', '4. The Supplier builds the portal.')).toEqual([
      ['1', 'SCOPE', 'The Supplier keeps a plan.'],
      [null, null, 'Phase 1: Discovery'],
      ['2', 'Phase 1: Discovery', 'The Supplier interviews the staff.'],
      ['3', 'Phase 1: Discovery', 'The Supplier writes the findings.'],
      [null, null, 'Phase 2: Build'],
      ['4', 'Phase 2: Build', 'The Supplier builds the portal.'],
    ]);
    expect(cut('النطاق', '١. يلتزم المورّد بخطة العمل.', 'المرحلة الأولى: الاستكشاف', '٢. يجري المورّد مقابلات مع الموظفين.', '٣. يكتب المورّد النتائج.')).toEqual([
      ['١', 'النطاق', 'يلتزم المورّد بخطة العمل.'],
      [null, null, 'المرحلة الأولى: الاستكشاف'],
      ['٢', 'المرحلة الأولى: الاستكشاف', 'يجري المورّد مقابلات مع الموظفين.'],
      ['٣', 'المرحلة الأولى: الاستكشاف', 'يكتب المورّد النتائج.'],
    ]);
    expect(cut('Annex B – Delivery by 30 November 2027', 'The racks come in two loads.')).toEqual([
      ['Annex B', null, 'Delivery by 30 November 2027'],
      ['Annex B', 'Delivery by 30 November 2027', 'The racks come in two loads.'],
    ]);
    expect(cut('AMENDMENT No. 2', 'to the Agreement dated 6 January 2027', 'The parties agree as follows.')).toEqual([
      [null, 'AMENDMENT No. 2', 'to the Agreement dated 6 January 2027'],
      [null, 'to the Agreement dated 6 January 2027', 'The parties agree as follows.'],
    ]);
  });

  it('that nothing comes under are a passage, with the heading before them; a title gives its name to what follows', () => {
    expect(cut('SERVICES AGREEMENT', 'Branch signage renewal', 'Parties', 'This Agreement is made between the parties.', 'SIGNATURES', 'For the Client', 'For the Supplier')).toEqual([
      [null, null, 'SERVICES AGREEMENT\n\nBranch signage renewal'],
      [null, 'Parties', 'This Agreement is made between the parties.'],
      [null, 'Parties', 'SIGNATURES\n\nFor the Client\n\nFor the Supplier'],
    ]);
    expect(cut('6. Insurance', '6.1 The Supplier is insured.', '7. Not used', '8. Fees', '8.1 The fee is fixed.', 'Annex C – Drawings')).toEqual([
      ['6.1', 'Insurance', 'The Supplier is insured.'],
      ['7', null, 'Not used'],
      ['8.1', 'Fees', 'The fee is fixed.'],
      ['Annex C', null, 'Annex C – Drawings'],
    ]);
  });

  it('that a clause announces, or that have a mark of their own, stay in it', () => {
    expect(cut('1. Supply', '1.1 It is all there by:', 'Completion date: 30 November 2027', '1.2 The Supplier delivers:', 'Racks', 'Shelves', '2. Price', '2.1 The price covers:', '• transport', '• assembly', '3. Term')).toEqual([
      ['1.1', 'Supply', 'It is all there by:\n\nCompletion date: 30 November 2027'],
      ['1.2', 'Supply', 'The Supplier delivers:\n\nRacks\n\nShelves'],
      ['2.1', 'Price', 'The price covers:\n\n• transport\n\n• assembly'],
      ['3', null, 'Term'],
    ]);
    expect(cut('1. Parties', '(1) Hazm Storage Works LLC; and', '(2) Liwan Foods Trading Est.')).toEqual([
      ['1', 'Parties', 'Hazm Storage Works LLC; and'],
      ['2', 'Parties', 'Liwan Foods Trading Est.'],
    ]);
  });

  it('that are a number alone keep it', () => {
    expect(cut('1.1 The fee is fixed.', '1.2', '1.3 It is paid monthly.', '4.')).toEqual([
      ['1.1', null, 'The fee is fixed.'],
      ['1.2', null, '1.2'],
      ['1.3', null, 'It is paid monthly.'],
      ['4', null, '4.'],
    ]);
  });
});

/** Lines as contracts have them, in both languages and in no order a contract would have, from a seed that says which. */
function made(seed: number): Paragraph[] {
  let state = seed;
  // mulberry32, as in packages/ai: the same on every machine, so a text that fails can be made again.
  const random = () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
  const one = <T>(of: readonly T[]) => of[Math.floor(random() * of.length)]!;
  const WORDS = ['Term', 'Fees', 'Scope of services', 'Sidra Utilities Company', 'Racks', 'and', 'the Client pays', 'النطاق', 'مدة العقد', 'أمانة وادي الريحان', 'يدفع العميل', '30 November 2027', 'SAR 3,600,000', '٤ أبريل ٢٠٢٧', '10:30', 'https://example.com'];
  const NUMBERS = ['1.', '2.', '(3)', '4.2', 'B.1', '7.1.3', '١-٢', '٣.', 'Article 7 –', 'Clause 3:', 'Section 2', 'المادة الخامسة:', 'البند ٣', 'Annex B –', 'Annex C', 'الملحق (أ)', 'Schedule 2:', '(a)', '(ب)', '•', '-'];
  const words = (most: number) => Array.from({ length: 1 + Math.floor(random() * most) }, () => one(WORDS)).join(' ');
  return Array.from({ length: 1 + Math.floor(random() * 14) }, (): Paragraph => {
    const body = one([() => words(2), () => words(4), () => `${words(2)}: ${words(2)}`, () => `${words(12)}${one(['.', ';', ':', '؛', '; and', ''])}`, () => (random() < 0.1 ? `${'word '.repeat(MAX_PASSAGE / 6)}.` : words(3)), () => ''])();
    const number = !body || random() < 0.5 ? one(NUMBERS) : '';
    const text = `${number} ${body}`.trim();
    const kind = random();
    return { text, pageStart: 1, pageEnd: 1, ...(kind < 0.1 ? { headingLevel: 1 } : kind < 0.15 ? { row: true } : kind < 0.2 && number ? { numbering: number } : {}) };
  });
}
