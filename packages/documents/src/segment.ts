/**
 * Splits a document's paragraphs into passages: one per clause, with its clause number, the
 * heading it sits under, its pages and its exact place in the document text.
 *
 * Clause numbers are recognised in both languages: "4.2", "4.", "(4)", "١-٢", "Article 7",
 * "Clause 3", "المادة الخامسة", "البند ٣", and annexes ("Annex B", "الملحق (أ)"). Lettered items
 * ("(a)", "(أ)") stay inside the clause they belong to.
 */
import type { Paragraph, ParsedDocument, Passage } from './types';
import { detectLanguage } from './text';

/** A passage longer than this is continued in a new passage with the same clause number. */
export const MAX_PASSAGE = 2500;

const DIGITS = '(?:\\d+|[٠-٩]+)';
const MULTI_LEVEL = new RegExp(`^\\(?((?:${DIGITS}|[A-Z]|[\\u0621-\\u064A])(?:[.\\-]${DIGITS})+)[.)]?(?=\\s|$)\\s*`);
const SINGLE = new RegExp(`^(?:\\((${DIGITS})\\)|(${DIGITS})[.)])(?=\\s|$)\\s*`);
const BARE = new RegExp(`^(${DIGITS})\\s+`);
const ARTICLE = /^((?:Article|Clause|Section|Part)\s+(?:\d+|[IVXLC]+)(?:\.\d+)*)\s*(?:[.:–—-]\s*)?/i;
const ARABIC_ARTICLE = /^((?:المادة|مادة|البند|بند|الفقرة|فقرة)\s+(?:رقم\s+)?(?:\(?[\d٠-٩]+\)?|[ء-ي]+(?:\s+(?:عشرة|عشر))?))\s*(?:[:.\-–—)]\s*)?/;
const ANNEX = /^((?:Annex|Schedule|Appendix|Exhibit|Attachment)\s+(?:[A-Z]|\d+)\b)\s*(?:[.:–—-]\s*)?/i;
const ARABIC_ANNEX = /^((?:الملحق|ملحق)\s+(?:رقم\s+)?(?:\(?[\d٠-٩]+\)?|\(?[ء-ي]\)?(?=[\s:.\-–—]|$)|[ء-ي]+))\s*(?:[:.\-–—]\s*)?/;
const LETTERED = /^\(?(?:[a-z]|[ivx]{1,4}|[ء-ي])\)\s/i;

function looksLikeTitle(text: string): boolean {
  return text.length <= 80 && !/[.;:،؛,]["'”»)]?$/.test(text) && !/^\(/.test(text);
}

type Kind =
  | { kind: 'heading'; ref: string | null; title: string; annex: boolean }
  | { kind: 'clause'; ref: string; body: number }
  | { kind: 'item' }
  | { kind: 'body' };

function classify(p: Paragraph): Kind {
  const t = p.text;
  if (p.row) return { kind: 'body' };
  for (const [re, annex] of [[ANNEX, true], [ARABIC_ANNEX, true], [ARTICLE, false], [ARABIC_ARTICLE, false]] as const) {
    const m = re.exec(t);
    if (m) {
      const rest = t.slice(m[0].length);
      // Annex titles run longer than clause headings ("Annex B – Delivery schedule and acceptance dates").
      const annexTitle = annex && rest.length <= 120 && !/[.;،؛]["'”»)]?$/.test(rest);
      if (p.headingLevel !== undefined || rest === '' || looksLikeTitle(rest) || annexTitle) {
        return { kind: 'heading', ref: m[1]!, title: rest || m[1]!, annex };
      }
      // A sentence that begins with an annex's name ("Annex A forms part of this Agreement") is text.
      if (annex) return { kind: 'body' };
      return { kind: 'clause', ref: m[1]!, body: m[0].length };
    }
  }
  const multi = MULTI_LEVEL.exec(t);
  if (multi) {
    const rest = t.slice(multi[0].length);
    if (p.headingLevel !== undefined && looksLikeTitle(rest)) return { kind: 'heading', ref: multi[1]!, title: rest, annex: false };
    return { kind: 'clause', ref: multi[1]!, body: multi[0].length };
  }
  const single = SINGLE.exec(t);
  if (single) {
    const ref = single[1] ?? single[2]!;
    const rest = t.slice(single[0].length);
    if (looksLikeTitle(rest)) return { kind: 'heading', ref, title: rest, annex: false };
    return { kind: 'clause', ref, body: single[0].length };
  }
  const bare = BARE.exec(t);
  if (bare && (p.headingLevel !== undefined || p.numbering) && looksLikeTitle(t.slice(bare[0].length))) {
    return { kind: 'heading', ref: bare[1]!, title: t.slice(bare[0].length), annex: false };
  }
  if (LETTERED.test(t)) return { kind: 'item' };
  if (p.headingLevel !== undefined || (looksLikeTitle(t) && t.length <= 70)) return { kind: 'heading', ref: null, title: t, annex: false };
  return { kind: 'body' };
}

/** "Annex B" + "1" → "Annex B, 1"; "Annex B" + "B.1" stays "B.1". */
function withinAnnex(annex: string | null, ref: string): string {
  if (!annex) return ref;
  const letter = /([A-Z0-9ء-ي٠-٩]+)\)?$/i.exec(annex)?.[1];
  if (letter && ref.toUpperCase().startsWith(letter.toUpperCase())) return ref;
  return `${annex}, ${ref}`;
}

export function segment(paragraphs: Paragraph[], pageCount: number): ParsedDocument {
  let text = '';
  const offsets: number[] = [];
  for (const p of paragraphs) {
    if (text.length > 0) text += '\n\n';
    offsets.push(text.length);
    text += p.text;
  }

  const passages: Passage[] = [];
  let heading: string | null = null;
  let sectionRef: string | null = null;
  let annex: string | null = null;
  let open: Passage | null = null;

  const start = (index: number, from: number, clauseRef: string | null) => {
    const p = paragraphs[index]!;
    open = {
      ordinal: passages.length + 1,
      pageStart: p.pageStart,
      pageEnd: p.pageEnd,
      clauseRef,
      heading,
      text: '',
      start: offsets[index]! + from,
      end: offsets[index]! + p.text.length,
    };
    passages.push(open);
  };
  const extend = (index: number) => {
    const p = paragraphs[index]!;
    open!.end = offsets[index]! + p.text.length;
    open!.pageEnd = Math.max(open!.pageEnd, p.pageEnd);
  };

  paragraphs.forEach((p, index) => {
    const c = classify(p);
    const fits = open !== null && offsets[index]! + p.text.length - (open as Passage).start <= MAX_PASSAGE;
    switch (c.kind) {
      case 'heading':
        if (c.annex) annex = c.ref;
        heading = c.title;
        sectionRef = c.ref ? (c.annex ? c.ref : withinAnnex(annex, c.ref)) : sectionRef;
        open = null;
        break;
      case 'clause':
        start(index, c.body, withinAnnex(annex, c.ref));
        break;
      case 'item':
      case 'body':
        if (open && fits) extend(index);
        else start(index, 0, open ? (open as Passage).clauseRef : sectionRef);
        break;
    }
  });

  for (const passage of passages) passage.text = text.slice(passage.start, passage.end);
  const usable = passages.filter((p) => p.text.trim().length > 0).map((p, i) => ({ ...p, ordinal: i + 1 }));

  const pageStarts: number[] = [];
  for (let page = 1; page <= pageCount; page++) {
    const i = paragraphs.findIndex((p) => p.pageEnd >= page);
    const at = i < 0 ? text.length : offsets[i]!;
    pageStarts.push(Math.max(at, pageStarts[pageStarts.length - 1] ?? 0));
  }

  return { language: detectLanguage(text), pageCount, text, pageStarts, passages: usable };
}
