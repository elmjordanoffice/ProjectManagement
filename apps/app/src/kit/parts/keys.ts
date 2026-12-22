/** What the arrow keys do in a group that is one stop for the keyboard: a menu, choices, the cards of a deck. */

/**
 * The place an arrow, Home or End moves to, round from the last to the first; null for any other key. The arrows that
 * point across follow the page, so in Arabic the left one goes on.
 */
export function moveTo(key: string, at: number, count: number, rtl: boolean): number | null {
  if (count === 0) return null;
  const on = rtl ? 'ArrowLeft' : 'ArrowRight';
  const back = rtl ? 'ArrowRight' : 'ArrowLeft';
  if (key === 'ArrowDown' || key === on) return (at + 1) % count;
  if (key === 'ArrowUp' || key === back) return (at - 1 + count) % count;
  if (key === 'Home') return 0;
  if (key === 'End') return count - 1;
  return null;
}

/** The next of some words after `at` that starts with a letter, round to the first; null where none does. */
export function startingWith(letter: string, words: readonly string[], at: number): number | null {
  const first = letter.toLocaleLowerCase();
  if (letter.length !== 1 || !letter.trim()) return null;
  for (let i = 1; i <= words.length; i += 1) {
    const next = (at + i) % words.length;
    if (words[next]?.trim().toLocaleLowerCase().startsWith(first)) return next;
  }
  return null;
}
