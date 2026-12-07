/**
 * How the command palette compares what was typed with names and text (UX-17), on the server and in
 * the app alike, so a result found in one place is found in the other.
 *
 * Case is ignored, and so are the differences Arabic readers do not type: short vowels and other
 * marks, the tatweel, the forms of alef with hamza or madda, alef maqsura and ta marbuta. Someone who
 * types "اداره" finds "إدارة", as they would expect from any search box.
 */

const MARKS = /[ؐ-ًؚ-ٰٟۖ-ۭـ]/g;

/** Text reduced to what a search compares. */
export function fold(text: string): string {
  return text
    .normalize('NFKC')
    .replace(MARKS, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .toLocaleLowerCase('en')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Whether any of the texts contains what was typed, folded. Nothing typed matches everything. */
export function textMatches(query: string, ...texts: (string | null | undefined)[]): boolean {
  const q = fold(query);
  if (!q) return true;
  return texts.some((s) => !!s && fold(s).includes(q));
}

/**
 * A row number typed on its own ("12", or "#12" as the plan's Row column reads), or null. Digits in
 * either script count: "١٢" is row 12.
 */
export function rowNumberIn(query: string): number | null {
  const western = query.trim().replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
  const match = /^#?(\d{1,5})$/.exec(western);
  if (!match) return null;
  const row = Number(match[1]);
  return row >= 1 ? row : null;
}

/** For ordering results: 0 when a text starts with what was typed, 1 when it only contains it. */
export function matchRank(query: string, text: string): 0 | 1 {
  return fold(text).startsWith(fold(query)) ? 0 : 1;
}
