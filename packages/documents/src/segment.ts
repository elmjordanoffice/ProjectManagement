/**
 * Splits a document's paragraphs into passages: one per clause, with its clause number, the
 * heading it sits under, its pages and its exact place in the document text.
 *
 * Clause numbers are recognised in both languages: "4.2", "4.", "(4)", "١-٢", "Article 7",
 * "Clause 3", "المادة الخامسة", "البند ٣", and annexes ("Annex B", "الملحق (أ)"). Lettered items
 * ("(a)", "(أ)") stay inside the clause they belong to.
 *
 * Every line stands in a passage or is the heading of one, because whatever reads a contract here reads its passages: a
 * line in none of them is a line nobody is told of. So a title that nothing comes under is text. A title that says
 * something of its own is both ("4. Completion by 30 November 2027", "Phase 1: Discovery"), and two or more such lines
 * together are particulars: text, and the title of nothing.
 */
import type { Paragraph, ParsedDocument, Passage } from './types';
import { detectLanguage } from './text';
import { writtenDates } from './values';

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
const BULLET = /^[•▪●○◦‣–—-]\s/;
/** "Client: Sidra Utilities Company", and neither a time of day nor an address on the web. */
const LABELLED = /^[^:：]{1,60}(?:[:：]\s|(?<!\d)[:：](?!\/\/))\s*\S/;

function looksLikeTitle(text: string): boolean {
  return text.length <= 80 && !/[.;:،؛,](?:\s+(?:and|or))?["'”»)]?$/i.test(text) && !/^\(/.test(text);
}

/** It announces the lines under it. */
const LISTS = /[:：]$/;

const AMOUNT = /[\d٠-٩][,٬][\d٠-٩]{3}/;

/** It says something of its own: what one thing is, a day or an amount. */
const tells = (text: string) => LABELLED.test(text) || AMOUNT.test(text) || writtenDates(text).length > 0;

type Kind =
  | { kind: 'heading'; ref: string | null; title: string; annex: boolean; /** The word processor says that it is one. */ styled: boolean; tells: boolean }
  | { kind: 'clause'; ref: string; body: number }
  | { kind: 'item' }
  | { kind: 'body' };

function classify(p: Paragraph): Kind {
  const t = p.text;
  const styled = p.headingLevel !== undefined;
  const titled = (ref: string | null, title: string, annex = false): Kind => ({ kind: 'heading', ref, title, annex, styled, tells: tells(title) });
  if (p.row) return { kind: 'body' };
  for (const [re, annex] of [[ANNEX, true], [ARABIC_ANNEX, true], [ARTICLE, false], [ARABIC_ARTICLE, false]] as const) {
    const m = re.exec(t);
    if (m) {
      const rest = t.slice(m[0].length);
      // Annex titles run longer than clause headings ("Annex B – Delivery schedule and acceptance dates").
      const annexTitle = annex && rest.length <= 120 && !/[.;،؛]["'”»)]?$/.test(rest);
      if (styled || rest === '' || looksLikeTitle(rest) || annexTitle) {
        return titled(m[1]!, rest || m[1]!, annex);
      }
      // A sentence that begins with an annex's name ("Annex A forms part of this Agreement") is text.
      if (annex) return { kind: 'body' };
      return { kind: 'clause', ref: m[1]!, body: m[0].length };
    }
  }
  const multi = MULTI_LEVEL.exec(t);
  if (multi) {
    const rest = t.slice(multi[0].length);
    if (styled && looksLikeTitle(rest)) return titled(multi[1]!, rest);
    return { kind: 'clause', ref: multi[1]!, body: multi[0].length };
  }
  const single = SINGLE.exec(t);
  if (single) {
    const ref = single[1] ?? single[2]!;
    const rest = t.slice(single[0].length);
    if (looksLikeTitle(rest)) return titled(ref, rest);
    return { kind: 'clause', ref, body: single[0].length };
  }
  const bare = BARE.exec(t);
  if (bare && (styled || p.numbering) && looksLikeTitle(t.slice(bare[0].length))) {
    return titled(bare[1]!, t.slice(bare[0].length));
  }
  if (LETTERED.test(t) || BULLET.test(t)) return { kind: 'item' };
  if (styled || (looksLikeTitle(t) && t.length <= 70)) return titled(null, t);
  return { kind: 'body' };
}

/** What each line is. A line that says something of its own is no title where the line before or after it does so too. */
function classified(paragraphs: Paragraph[]): Kind[] {
  const kinds = paragraphs.map(classify);
  const particular = (i: number) => {
    const c = kinds[i];
    if (c?.kind === 'heading') return !c.ref && !c.styled && c.tells;
    return c?.kind === 'body' && !paragraphs[i]!.row && paragraphs[i]!.text.length <= 70 && LABELLED.test(paragraphs[i]!.text);
  };
  return kinds.map((c, i) => (particular(i) && (particular(i - 1) || particular(i + 1)) ? { kind: 'body' } : c));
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
  // Whether a short line goes on with what is open: the line before it was a title that nothing came under, or announced a list.
  let goesOn = false;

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

  const kinds = classified(paragraphs);
  paragraphs.forEach((p, index) => {
    const c = kinds[index]!;
    const next = kinds[index + 1];
    const fits = open !== null && offsets[index]! + p.text.length - (open as Passage).start <= MAX_PASSAGE;
    switch (c.kind) {
      case 'heading': {
        // The line after it is a title too, and not one that has a passage of its own.
        const alone = !next || (next.kind === 'heading' && (next.ref !== null || !next.tells)) || (!c.title && next.kind === 'clause');
        if (!c.ref && open && fits && goesOn && (alone || (c.tells && !c.styled))) {
          extend(index);
          break;
        }
        if (c.annex) annex = c.ref;
        sectionRef = c.ref ? (c.annex ? c.ref : withinAnnex(annex, c.ref)) : sectionRef;
        if (alone || c.tells) {
          // What it opens is not under the title before it, unless that one stands right above and has nothing else.
          if (c.ref || (!alone && kinds[index - 1]?.kind !== 'heading')) heading = null;
          // A number stands beside the words it numbers, as it does for any clause. An annex that nothing comes under is its whole line.
          start(index, c.ref && !(c.annex && alone) && c.title && c.title !== c.ref ? p.text.length - c.title.length : 0, sectionRef);
        }
        goesOn = alone && !c.ref;
        if (!goesOn) open = null;
        if (!alone) heading = c.title || null;
        break;
      }
      case 'clause':
        // A number that nothing comes after is all there is of its line.
        start(index, c.body === p.text.length && (!next || next.kind === 'heading' || next.kind === 'clause') ? 0 : c.body, withinAnnex(annex, c.ref));
        goesOn = LISTS.test(p.text);
        break;
      case 'item':
      case 'body':
        if (open && fits) extend(index);
        else start(index, 0, open ? (open as Passage).clauseRef : sectionRef);
        goesOn = LISTS.test(p.text);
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
