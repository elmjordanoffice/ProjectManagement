/**
 * Turns an evaluation document into the file a client would send: a PDF exported the way a word
 * processor exports one (embedded fonts, running header, page numbers, Arabic shaped right to
 * left), or a Word file whose clause numbers are drawn by Word's automatic numbering.
 */
import { AlignmentType, Document, HeadingLevel, LevelFormat, Packer, Paragraph, TextRun } from 'docx';
import { createHash } from 'node:crypto';
import type { Block, EvalContract, EvalDocument } from './types';

const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const toArabicDigits = (n: number) => String(n).replace(/\d/g, (d) => ARABIC_DIGITS[Number(d)]!);
const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** A fingerprint of a contract's definition, recorded with its rendered files so stale fixtures are caught. */
export function definitionHash(contract: EvalContract): string {
  return createHash('sha256').update(JSON.stringify(contract)).digest('hex');
}

export function fixtureName(contract: EvalContract, index: number): string {
  return `${contract.id}-${index + 1}.${contract.documents[index]!.format}`;
}

const blockKey = (b: Block) => ('title' in b ? 'title' : 'section' in b ? 'section' : 'clause' in b ? 'clause' : 'p');

/** The HTML page Chromium prints to PDF. */
export function documentHtml(doc: EvalDocument, language: 'en' | 'ar', arabicFontBase64: string): string {
  const body = doc.blocks
    .map((b) => {
      switch (blockKey(b)) {
        case 'title':
          return `<h1>${escape((b as { title: string }).title)}</h1>`;
        case 'section':
          return `<h2>${escape((b as { section: string }).section)}</h2>`;
        case 'clause': {
          const c = b as { clause: string; ref: string };
          return `<p>${escape(c.ref)} ${escape(c.clause)}</p>`;
        }
        default:
          return `<p>${escape((b as { p: string }).p)}</p>`;
      }
    })
    .join('\n');
  const style = `
    @font-face { font-family: 'Plex Arabic'; src: url(data:font/ttf;base64,${arabicFontBase64}) format('truetype'); }
    body { font-family: 'Liberation Serif', 'DejaVu Serif', serif; font-size: 11.5pt; line-height: 1.45; margin: 0; }
    body[dir=rtl] { font-family: 'Plex Arabic', sans-serif; }
    h1 { font-size: 16pt; text-align: center; margin: 0 0 14pt; }
    h2 { font-size: 12.5pt; margin: 16pt 0 6pt; }
    p { margin: 0 0 7pt; text-align: justify; }`;
  return `<!doctype html><html lang="${language}"><head><meta charset="utf-8"><style>${style}</style></head>
    <body${language === 'ar' ? ' dir="rtl"' : ''}>${body}</body></html>`;
}

export const pdfHeaderFooter = (doc: EvalDocument, language: 'en' | 'ar') => ({
  headerTemplate: `<div style="font-size:8pt;width:100%;text-align:center;font-family:serif">${escape(doc.header ?? '')}</div>`,
  footerTemplate:
    language === 'ar'
      ? '<div style="font-size:8pt;width:100%;text-align:center;font-family:sans-serif">صفحة <span class="pageNumber"></span> من <span class="totalPages"></span></div>'
      : '<div style="font-size:8pt;width:100%;text-align:center;font-family:serif">Page <span class="pageNumber"></span> of <span class="totalPages"></span></div>',
});

const MAIN = /^(\d+)\.(\d+)$/;
const MAIN_AR = /^([٠-٩]+)-([٠-٩]+)$/;
const ANNEX = /^([A-Z])\.(\d+)$/;

/**
 * A Word file. Numbered sections are level 1 of the main list and clauses "1.1" (or "١-١") its
 * level 2; clauses "A.1" use a list of their own per annex letter. Any other reference is written
 * as text. The numbers Word will draw are checked against each clause's `ref`.
 */
export async function renderDocx(doc: EvalDocument, language: 'en' | 'ar'): Promise<Uint8Array> {
  const rtl = language === 'ar';
  const digits = rtl ? LevelFormat.HINDI_NUMBERS : LevelFormat.DECIMAL;
  const letters = [...new Set(doc.blocks.flatMap((b) => ('clause' in b ? (ANNEX.exec(b.ref)?.[1] ?? []) : [])))];
  const config = [
    {
      reference: 'main',
      levels: [
        { level: 0, format: digits, text: '%1.', alignment: AlignmentType.START },
        { level: 1, format: digits, text: rtl ? '%1-%2' : '%1.%2', alignment: AlignmentType.START },
      ],
    },
    ...letters.map((letter) => ({ reference: `annex-${letter}`, levels: [{ level: 0, format: LevelFormat.DECIMAL, text: `${letter}.%1`, alignment: AlignmentType.START }] })),
  ];
  const run = (text: string) => new TextRun({ text, rightToLeft: rtl });
  const para = (text: string, extra: Record<string, unknown> = {}) => new Paragraph({ children: [run(text)], bidirectional: rtl, ...extra });

  let section = 0;
  let clause = 0;
  const annexCounters = new Map<string, number>();
  const children: Paragraph[] = [];
  for (const b of doc.blocks) {
    if ('title' in b) children.push(para(b.title, { heading: HeadingLevel.TITLE }));
    else if ('section' in b) {
      if (b.num) {
        section++;
        clause = 0;
        children.push(para(b.section, { heading: HeadingLevel.HEADING_1, numbering: { reference: 'main', level: 0 } }));
      } else children.push(para(b.section, { heading: HeadingLevel.HEADING_1 }));
    } else if ('clause' in b) {
      const main = MAIN.exec(b.ref) ?? MAIN_AR.exec(b.ref);
      const annex = ANNEX.exec(b.ref);
      if (main) {
        clause++;
        const drawn = rtl ? `${toArabicDigits(section)}-${toArabicDigits(clause)}` : `${section}.${clause}`;
        if (drawn !== b.ref) throw new Error(`${doc.title}: Word will number this clause ${drawn}, not ${b.ref}`);
        children.push(para(b.clause, { numbering: { reference: 'main', level: 1 } }));
      } else if (annex) {
        const n = (annexCounters.get(annex[1]!) ?? 0) + 1;
        annexCounters.set(annex[1]!, n);
        if (`${annex[1]}.${n}` !== b.ref) throw new Error(`${doc.title}: Word will number this clause ${annex[1]}.${n}, not ${b.ref}`);
        children.push(para(b.clause, { numbering: { reference: `annex-${annex[1]}`, level: 0 } }));
      } else children.push(para(`${b.ref} ${b.clause}`));
    } else children.push(para(b.p));
  }
  const file = new Document({ numbering: { config }, sections: [{ properties: {}, children }] });
  return new Uint8Array(await Packer.toBuffer(file));
}
