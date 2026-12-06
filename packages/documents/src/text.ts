/**
 * Text normalisation shared by the parsers and the citation verifier.
 *
 * Stored text is cleaned once, at parse time (`cleanText`). Quotes are then matched against stored
 * text after folding both sides the same way (`fold`), which ignores only differences a reader
 * cannot see: Unicode composition, whitespace, Arabic tatweel, and the shape of quote marks and
 * dashes. Folding keeps a map back to the stored text, so a match yields exact offsets.
 */

const INVISIBLE = /[­؜​-‏‪-‮⁠-⁤⁦-⁩﻿]/g;

/** Cleans text taken from a file: compatibility forms (Arabic presentation forms, ligatures) become plain letters. */
export function cleanText(raw: string): string {
  return raw
    .normalize('NFKC')
    .replace(INVISIBLE, '')
    .replace(/[^\S\n]+/g, ' ')
    .split('\n')
    .map((line) => line.trim())
    .join('\n')
    .trim();
}

const TATWEEL = 0x0640;
const SINGLE_QUOTES = new Set([0x2018, 0x2019, 0x201a, 0x201b, 0x2032, 0x0060, 0x00b4]);
const DOUBLE_QUOTES = new Set([0x201c, 0x201d, 0x201e, 0x201f, 0x2033, 0x00ab, 0x00bb]);
const DASHES = new Set([0x2010, 0x2011, 0x2012, 0x2013, 0x2014, 0x2015, 0x2212, 0xfe58, 0xfe63, 0xff0d]);

function isSpace(cp: number): boolean {
  return cp === 0x20 || (cp >= 0x09 && cp <= 0x0d) || cp === 0xa0 || cp === 0x1680 || (cp >= 0x2000 && cp <= 0x200a) || cp === 0x2028 || cp === 0x2029 || cp === 0x202f || cp === 0x205f || cp === 0x3000;
}

function isInvisible(cp: number): boolean {
  return cp === 0xad || cp === 0x61c || (cp >= 0x200b && cp <= 0x200f) || (cp >= 0x202a && cp <= 0x202e) || (cp >= 0x2060 && cp <= 0x2064) || (cp >= 0x2066 && cp <= 0x2069) || cp === 0xfeff;
}

export interface Folded {
  text: string;
  /** For each UTF-16 unit of `text`, the index in the source string where its code point starts. */
  starts: number[];
  /** For each UTF-16 unit of `text`, the index in the source string just after its code point. */
  ends: number[];
}

/** Folds text for matching, keeping a map from every folded unit back to the source. */
export function fold(source: string): Folded {
  let text = '';
  const starts: number[] = [];
  const ends: number[] = [];
  let pendingSpace = -1;
  let i = 0;
  while (i < source.length) {
    const cp = source.codePointAt(i)!;
    const width = cp > 0xffff ? 2 : 1;
    const at = i;
    i += width;
    if (cp === TATWEEL || isInvisible(cp)) continue;
    if (isSpace(cp)) {
      if (text.length > 0 && pendingSpace < 0) pendingSpace = at;
      continue;
    }
    if (pendingSpace >= 0) {
      text += ' ';
      starts.push(pendingSpace);
      ends.push(pendingSpace + 1);
      pendingSpace = -1;
    }
    let out: string;
    if (SINGLE_QUOTES.has(cp)) out = "'";
    else if (DOUBLE_QUOTES.has(cp)) out = '"';
    else if (DASHES.has(cp)) out = '-';
    else out = String.fromCodePoint(cp).normalize('NFKC');
    for (let k = 0; k < out.length; k++) {
      text += out[k];
      starts.push(at);
      ends.push(at + width);
    }
  }
  return { text, starts, ends };
}

/** Folds text without the map, for comparing two strings. */
export function foldPlain(source: string): string {
  return fold(source.normalize('NFC')).text;
}

const QUOTE_EDGES = /^[\s"'“”‘’«»„]+|[\s"'“”‘’«»„]+$/g;
const ELLIPSIS = /\.{3}|…/;

export type QuoteMatch = { ok: true; start: number; end: number } | { ok: false; reason: 'not_found' | 'too_short' | 'elided' };

/** The shortest quote accepted as evidence, in folded characters, unless it is the whole passage. */
export const MIN_QUOTE_LENGTH = 10;

/**
 * Finds a quote word for word in a passage. Returns the exact offsets in the passage text, or why
 * the quote was not accepted. Quotes that skip words (an ellipsis inside) are refused.
 */
export function findQuote(passage: string, quote: string): QuoteMatch {
  const original = quote.normalize('NFC').trim();
  if (ELLIPSIS.test(original)) return { ok: false, reason: 'elided' };
  const hay = fold(passage);
  // The quote as given first; then without quote marks the model may have wrapped around it.
  const candidates = [original, original.replace(QUOTE_EDGES, '')];
  let reason: 'not_found' | 'too_short' = 'not_found';
  for (const candidate of candidates) {
    const needle = fold(candidate).text;
    if (needle.length === 0 || (needle.length < MIN_QUOTE_LENGTH && needle !== hay.text)) {
      reason = 'too_short';
      continue;
    }
    const at = hay.text.indexOf(needle);
    if (at >= 0) return { ok: true, start: hay.starts[at]!, end: hay.ends[at + needle.length - 1]! };
    reason = 'not_found';
  }
  return { ok: false, reason };
}

/** Arabic script letters, including presentation forms. */
export const ARABIC_LETTER = /[؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿]/;

/** 'ar' when Arabic letters make up at least a third of the letters, otherwise 'en'. */
export function detectLanguage(text: string): 'en' | 'ar' {
  let arabic = 0;
  let letters = 0;
  for (const ch of text) {
    if (!/\p{L}/u.test(ch)) continue;
    letters++;
    if (ARABIC_LETTER.test(ch)) arabic++;
  }
  return letters > 0 && arabic / letters >= 1 / 3 ? 'ar' : 'en';
}

/** Arabic-Indic and Extended Arabic-Indic digits as ASCII digits. */
export function asciiDigits(text: string): string {
  return text.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}
