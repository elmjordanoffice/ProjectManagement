/** Cuts a name at the end of a word, so no line ends in half a word before its "…". */

const tidy = (words: readonly string[]) => `${words.join(' ').replace(/[\s,.;:،؛]+$/, '')}…`;

/** The longest beginning of `words`, cut at a word's end, that `fits`. At least one word stays. */
export function longestThatFits(words: readonly string[], fits: (cut: string) => boolean): string {
  let low = 1;
  let high = words.length - 1;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (fits(tidy(words.slice(0, middle)))) low = middle;
    else high = middle - 1;
  }
  return tidy(words.slice(0, low));
}

export interface SetLine {
  text: string;
  width: number;
}

/**
 * The same from the lines the system says it set, for the apps, where words can't be tried unseen: the first `most`
 * lines, less the words whose place the "…" needs. Null when the name fits as it is.
 */
export function cutFromLines(lines: readonly SetLine[], most: number, room: number, size: number): string | null {
  if (lines.length <= most) return null;
  const kept = lines.slice(0, most);
  const last = kept[most - 1]!;
  const perLetter = last.width / Math.max(1, last.text.trimEnd().length);
  const letters = Math.floor((room - size) / perLetter);
  const words = last.text.trim().split(' ');
  while (words.length > 1 && words.join(' ').length > letters) words.pop();
  return tidy([...kept.slice(0, -1).map((line) => line.text.trim()), ...words]);
}

/** A name that is cut, and how wide the whole of it would stand on one line. */
export interface Cut {
  shown: string;
  whole: number;
}

/**
 * The box of a cut name is as wide as the room it has, up to the whole name, and not as wide as the words that are left of
 * it. In a box that is only as wide as its words it would never be told of more room. A page is told so in one width
 * (`Words`): from two a browser would reckon whatever stands around the name as wide as all of it, past the window's edge.
 */
export const roomOf = ({ whole }: Cut) => ({ width: whole, maxWidth: '100%' }) as const;

/** What the system has said of a name so far. */
export interface Told {
  width: number;
  /** The lines of the whole name, never those of the name once it is cut. */
  lines: readonly SetLine[] | null;
  /** They were said after the last width, so they are already those of the next one. */
  ahead: boolean;
}
export const UNTOLD: Told = { width: 0, lines: null, ahead: false };

/** The cut, once the name's width and its lines are both known. Null until then, and where the name fits. */
export function cutAsTold({ width, lines }: Pick<Told, 'width' | 'lines'>, most: number, size: number): Cut | null {
  const shown = lines && width > 0 ? cutFromLines(lines, most, width, size) : null;
  return shown === null ? null : { shown, whole: Math.ceil(lines!.reduce((sum, line) => sum + line.width, 0)) };
}

/**
 * Takes in the next thing the system says. The lines come first, while the name is laid out, and they don't come again
 * once its width is known, so whichever comes first is kept for the other. A new width asks for the whole name's lines
 * anew only where the name stands cut, whose own lines say nothing of the rest.
 */
export function hear(was: Told, news: { width: number } | { lines: readonly SetLine[] }, most: number, size: number): Told {
  const cut = cutAsTold(was, most, size) !== null;
  if ('lines' in news) return cut ? was : { ...was, lines: news.lines, ahead: true };
  if (news.width === was.width) return { ...was, ahead: false };
  return { width: news.width, lines: cut && !was.ahead ? null : was.lines, ahead: false };
}

/**
 * On a page, where the whole name stands: null when it fits its lines. Where it may not, the words are tried in a copy
 * nobody sees, set as the name itself is. It runs before the browser paints, so the uncut name never shows.
 */
export function cutOnPage(shown: HTMLElement, whole: string, most: number, line: number): Cut | null {
  const high = (most + 0.5) * line;
  // Most names fit, and that is seen without a copy, whose coming and going has the page laid out twice for each name.
  if (shown.scrollHeight <= high) return null;
  // To the part of a pixel: a name set as wide as itself would be a hair too wide for a rounded width, and cut. And as it is
  // set, not as it looks: a panel that is still opening is drawn smaller than it is.
  const width = Number.parseFloat(getComputedStyle(shown).width);
  if (!(width > 0)) return null;
  const copy = shown.cloneNode(false) as HTMLElement;
  copy.setAttribute('aria-hidden', 'true');
  copy.removeAttribute('id');
  copy.style.cssText += `;position:absolute;visibility:hidden;width:${width + 0.05}px;max-width:none`;
  shown.after(copy);
  const fits = (text: string) => {
    copy.textContent = text;
    return copy.scrollHeight <= high;
  };
  const cut = fits(whole) ? null : longestThatFits(whole.split(' '), fits);
  copy.textContent = whole;
  copy.style.width = 'max-content';
  copy.style.whiteSpace = 'nowrap';
  const wide = cut === null ? 0 : Math.ceil(Number.parseFloat(getComputedStyle(copy).width));
  copy.remove();
  return cut === null ? null : { shown: cut, whole: wide };
}
