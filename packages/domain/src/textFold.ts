/**
 * Folds contract text for the closed grammars of Phase 3 (due rules, amounts, VAT), keeping a map
 * back to the original so a match gives exact offsets. Folding ignores what a reader does not see
 * as a difference: case, Arabic short vowels and tatweel, the shapes of alef, alef maqsura and taa
 * marbuta, Arabic-Indic digits, and the shapes of quote marks, dashes and slashes. A fraction, a
 * superscript or a circled number is kept as written: compatibility folding would turn "1½" into
 * "11⁄2" and "45³" into "453", numbers the text never gives.
 */

export interface Folded {
  text: string;
  /** For each UTF-16 unit of `text`, the index in the source where its character starts. */
  starts: number[];
  /** For each UTF-16 unit of `text`, the index in the source just after its character. */
  ends: number[];
}

function isDropped(cp: number): boolean {
  return (
    cp === 0x0640 || // tatweel
    (cp >= 0x064b && cp <= 0x065f) || // short vowels, shadda, sukun
    cp === 0x0670 || // superscript alef
    cp === 0x00ad ||
    cp === 0x061c ||
    (cp >= 0x200b && cp <= 0x200f) ||
    (cp >= 0x202a && cp <= 0x202e) ||
    (cp >= 0x2060 && cp <= 0x2064) ||
    (cp >= 0x2066 && cp <= 0x2069) ||
    cp === 0xfeff
  );
}

/** The folded form of one character of NFKC output. */
function foldUnit(ch: string): string {
  const cp = ch.codePointAt(0)!;
  if (cp >= 0x0660 && cp <= 0x0669) return String(cp - 0x0660);
  if (cp >= 0x06f0 && cp <= 0x06f9) return String(cp - 0x06f0);
  switch (cp) {
    case 0x066b: // Arabic decimal separator
      return '.';
    case 0x066c: // Arabic thousands separator
    case 0x060c: // Arabic comma
      return ',';
    case 0x061b: // Arabic semicolon
      return ';';
    case 0x066a: // Arabic percent sign
      return '%';
    case 0x2044: // fraction slash
    case 0x2215: // division slash
      return '/';
    case 0x0622:
    case 0x0623:
    case 0x0625:
    case 0x0671:
      return 'ا';
    case 0x0649:
      return 'ي';
    case 0x0629:
      return 'ه';
    case 0x2018:
    case 0x2019:
    case 0x201a:
    case 0x201b:
      return "'";
    case 0x201c:
    case 0x201d:
    case 0x201e:
    case 0x201f:
    case 0x00ab:
    case 0x00bb:
      return '"';
    case 0x2010:
    case 0x2011:
    case 0x2012:
    case 0x2013:
    case 0x2014:
    case 0x2015:
    case 0x2212:
      return '-';
    default:
      return ch.toLowerCase();
  }
}

/**
 * The compatibility form of one character, unless that form holds a digit the character is not:
 * "½", "²", "₃" and "⑩" stay as they are (each is a number sign, never a digit), while a fullwidth
 * "５" or an Arabic presentation form still folds.
 */
function compatible(ch: string): string {
  const normal = ch.normalize('NFKC');
  return /\p{Nd}/u.test(ch) || !/[\p{Nd}\u2044]/u.test(normal) ? normal : ch;
}

export function foldText(source: string): Folded {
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
    if (isDropped(cp)) continue;
    if (/\s/u.test(String.fromCodePoint(cp))) {
      if (text.length > 0 && pendingSpace < 0) pendingSpace = at;
      continue;
    }
    if (pendingSpace >= 0) {
      text += ' ';
      starts.push(pendingSpace);
      ends.push(pendingSpace + 1);
      pendingSpace = -1;
    }
    for (const ch of compatible(String.fromCodePoint(cp))) {
      const out = foldUnit(ch);
      for (let k = 0; k < out.length; k++) {
        text += out[k];
        starts.push(at);
        ends.push(at + width);
      }
    }
  }
  return { text, starts, ends };
}

/** The source offsets of a span of folded text. */
export function sourceSpan(folded: Folded, start: number, end: number): { start: number; end: number } {
  return { start: folded.starts[start]!, end: folded.ends[end - 1]! };
}

/** Letters and digits of any script: a word boundary is where neither is on one side. */
export const WORD_CHAR = '\\p{L}\\p{N}';
export const WORD_START = `(?<![${WORD_CHAR}])`;
export const WORD_END = `(?![${WORD_CHAR}])`;

/** Alternatives for a regular expression, longest first so a longer word is never cut short. */
export function alternatives(words: readonly string[]): string {
  return [...words].sort((a, b) => b.length - a.length).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
}
