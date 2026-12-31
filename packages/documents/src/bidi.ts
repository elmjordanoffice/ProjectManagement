/**
 * Turns a line of text from visual order (left to right, as glyphs sit on a PDF page) into
 * logical order (the order it is read and stored).
 *
 * PDF writers place Arabic glyphs left to right as they appear on the page, so a right-to-left
 * line arrives reversed. This applies the inverse of the Unicode bidirectional algorithm for the
 * cases contracts contain: Arabic text with embedded Latin words, numbers written with Western or
 * Arabic-Indic digits, percentages, amounts and brackets.
 *
 * It works on atoms rather than characters: an atom is a letter with the marks drawn on it, so a
 * mark always stays with its letter. Ligatures arrive as single presentation-form characters and
 * are expanded into letters only after reordering (see cleanText); a ligature with a mark on it is
 * one atom holding its letters in reading order.
 */
import { ARABIC_LETTER } from './text';

type Kind = 'R' | 'L' | 'EN' | 'AN' | 'N';

function kindOf(atom: string): Kind {
  const ch = String.fromCodePoint(atom.codePointAt(0)!);
  if (/[٠-٩]/.test(ch)) return 'AN';
  if (/[0-9۰-۹]/.test(ch)) return 'EN';
  if (ARABIC_LETTER.test(ch) && !/[٪-٬]/.test(ch)) return 'R';
  if (/[֐-׿]/.test(ch)) return 'R';
  if (/\p{L}/u.test(ch)) return 'L';
  return 'N';
}

const MIRROR: Record<string, string> = { '(': ')', ')': '(', '[': ']', ']': '[', '{': '}', '}': '{', '<': '>', '>': '<', '«': '»', '»': '«' };

/**
 * Separators that join two digits into one number: common separators always, + and - only between
 * European numbers (Western digits that do not follow Arabic letters; see `followsArabic`).
 */
const JOINS_ANY = new Set([',', '.', ':', '/', '٫', '٬']);
const JOINS_EUROPEAN = new Set(['+', '-']);
/** Symbols that travel with a number: per cent, per mille, currency, degree. */
const TRAVELS = /^[%‰٪#$€£¥°¢-¥₠-⃏]$/;
/** Signs written after the number in both languages, however a right-to-left line draws them. */
const TRAILING_SIGN = /^[%‰٪]+/;

/** Marks that close a sentence or a clause and never open one. */
const CLOSES = new Set(['.', ',', ':', ';', '!', '?']);

const isDigit = (k: Kind | undefined) => k === 'EN' || k === 'AN';

interface Unit {
  text: string;
  /** True when the unit keeps its internal left-to-right order (Latin runs and numbers). */
  ltr: boolean;
}

/**
 * Whether the number at `i` follows Arabic letters in reading order. To the bidi algorithm, Western
 * digits there are Arabic numbers (rule W2), which a plus or minus sign does not join (W4), so
 * "البند 5-1" is drawn with its digits in two runs, "1-5". The nearest strong letter before the number
 * decides; at the start of the line it is the right-to-left paragraph itself, which is not Arabic.
 * `before` is the side reading order comes from: +1 in a line in visual order, -1 in reading order.
 */
function followsArabic(atoms: string[], kinds: Kind[], i: number, before: 1 | -1): boolean {
  for (let k = i + before; k >= 0 && k < atoms.length; k += before) {
    if (kinds[k] === 'L') return false;
    if (kinds[k] === 'R') return ARABIC_LETTER.test(atoms[k]!);
  }
  return false;
}

/** Splits a right-to-left context into units: Latin runs, numbers, and single atoms. */
function unitsOf(atoms: string[], kinds: Kind[], before: 1 | -1): Unit[] {
  const units: Unit[] = [];
  let i = 0;
  while (i < atoms.length) {
    const k = kinds[i]!;
    if (k === 'L') {
      // A Latin run: from an L to the last L before any R, taking a number that follows it (it reads as Latin).
      let end = i;
      for (let j = i + 1; j < atoms.length && kinds[j] !== 'R'; j++) if (kinds[j] === 'L') end = j;
      let j = end + 1;
      while (j < atoms.length && atoms[j] === ' ') j++;
      if (isDigit(kinds[j])) {
        while (j < atoms.length && (isDigit(kinds[j]) || (JOINS_ANY.has(atoms[j]!) && isDigit(kinds[j + 1])))) j++;
        end = j - 1;
      }
      // As it is drawn, a mark on the right of a Latin run with nothing right after it closes that run ("for eight weeks?" as a name
      // of its own in an Arabic row): read with the Arabic line it would open the run, which no such mark does.
      if (before === 1) {
        let after = end + 1;
        while (CLOSES.has(atoms[after]!)) after++;
        if (after === atoms.length || atoms[after] === ' ') end = after - 1;
      }
      units.push({ text: atoms.slice(i, end + 1).join(''), ltr: true });
      i = end + 1;
    } else if (isDigit(k) || (TRAVELS.test(atoms[i]!) && isDigit(kinds[i + 1]))) {
      const european = !followsArabic(atoms, kinds, i, before);
      let j = i;
      while (j < atoms.length) {
        const a = atoms[j]!;
        if (isDigit(kinds[j]) || TRAVELS.test(a)) {
          j++;
          continue;
        }
        const joins = JOINS_ANY.has(a) || (european && JOINS_EUROPEAN.has(a) && kinds[j - 1] === 'EN' && kinds[j + 1] === 'EN');
        if (joins && isDigit(kinds[j - 1]) && isDigit(kinds[j + 1])) {
          j++;
          continue;
        }
        break;
      }
      let text = atoms.slice(i, j).join('');
      const sign = TRAILING_SIGN.exec(text);
      if (sign) text = text.slice(sign[0].length) + sign[0];
      units.push({ text, ltr: true });
      i = j;
    } else {
      units.push({ text: atoms[i]!, ltr: false });
      i++;
    }
  }
  return units;
}

/** Reverses a right-to-left context; `before` as for `followsArabic`. */
function reverseRtl(atoms: string[], kinds: Kind[], before: 1 | -1): string {
  return unitsOf(atoms, kinds, before)
    .reverse()
    .map((u) => (u.ltr ? u.text : (MIRROR[u.text] ?? u.text)))
    .join('');
}

/**
 * Puts a run that sits in a right-to-left line, given in reading order, into the order it is drawn:
 * the inverse of `reorder` for such a run.
 */
export function drawnOrder(atoms: string[]): string {
  return reverseRtl(atoms, atoms.map(kindOf), -1);
}

/** Converts a visual line, given as atoms, to logical order. Lines without right-to-left letters are joined unchanged. */
export function reorder(atoms: string[]): string {
  const kinds = atoms.map(kindOf);
  if (!kinds.includes('R')) return atoms.join('');
  const strong = kinds.filter((k) => k === 'R' || k === 'L');
  if (strong[strong.length - 1] === 'R' || strong[0] === 'R') return reverseRtl(atoms, kinds, 1);
  // A left-to-right line with Arabic inside it: reverse each Arabic stretch in place.
  let out = '';
  let i = 0;
  while (i < atoms.length) {
    if (kinds[i] !== 'R') {
      out += atoms[i];
      i++;
      continue;
    }
    let end = i;
    for (let j = i + 1; j < atoms.length && kinds[j] !== 'L'; j++) if (kinds[j] === 'R') end = j;
    out += reverseRtl(atoms.slice(i, end + 1), kinds.slice(i, end + 1), 1);
    i = end + 1;
  }
  return out;
}

/** Splits text into atoms: each base character with the combining marks that follow it. */
export function atomsOf(text: string): string[] {
  const atoms: string[] = [];
  for (const ch of text) {
    if (/^\p{M}/u.test(ch) && atoms.length > 0) atoms[atoms.length - 1] += ch;
    else atoms.push(ch);
  }
  return atoms;
}

/** Converts one visual line to logical order. */
export function visualToLogical(line: string): string {
  return reorder(atomsOf(line));
}
