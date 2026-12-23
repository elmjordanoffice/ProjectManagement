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

/** The rows of a menu. */
export const MENU_ITEMS = '[role="menuitem"],[role="menuitemradio"],[role="menuitemcheckbox"]';
const CONTROLS = 'button,[href],input,select,textarea,[tabindex]:not([tabindex="-1"])';

/**
 * Where the keyboard goes when something opens: in a menu, the item that is checked, else its first item (the WAI-ARIA
 * menu button pattern); in anything else, its first control.
 */
export function firstStop(within: HTMLElement): HTMLElement | null {
  return within.querySelector<HTMLElement>('[role="menuitemradio"][aria-checked="true"]') ?? within.querySelector<HTMLElement>(MENU_ITEMS) ?? within.querySelector<HTMLElement>(CONTROLS);
}

export interface MenuKeyEvent {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  preventDefault: () => void;
}

/**
 * In a menu, the arrows up and down, Home and End move between its items, as a screen reader tells the person they will,
 * and a letter moves to the next item that starts with it. Other keys, letters typed with Ctrl, Alt or Cmd (shortcuts
 * such as copy), and keys pressed outside an item (in a field, say) are left alone.
 */
export function menuKey(e: MenuKeyEvent, within: HTMLElement): void {
  const items = Array.from(within.querySelectorAll<HTMLElement>(MENU_ITEMS));
  const at = items.indexOf(document.activeElement as HTMLElement);
  if (at < 0 || e.key === 'ArrowLeft' || e.key === 'ArrowRight') return;
  const plain = !e.ctrlKey && !e.metaKey && !e.altKey;
  const next = moveTo(e.key, at, items.length, false) ?? (plain ? startingWith(e.key, items.map((item) => item.getAttribute('aria-label') ?? item.textContent ?? ''), at) : null);
  if (next === null) return;
  e.preventDefault();
  items[next]?.focus();
}
