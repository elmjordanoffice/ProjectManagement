/**
 * Keyboard shortcuts as people read them. Controls declare their shortcuts the way assistive
 * technology expects (`aria-keyshortcuts="Alt+Shift+ArrowRight"`); labels on hover and the
 * shortcuts sheet show the same keys as they are printed on the keyboard ("Alt+Shift+→").
 */

/** On a Mac, ⌘ stands where other keyboards use Ctrl. */
export const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform ?? '');

const NAMES: Record<string, string> = {
  Control: 'Ctrl',
  Meta: '⌘',
  ArrowRight: '→',
  ArrowLeft: '←',
  ArrowUp: '↑',
  ArrowDown: '↓',
  Escape: 'Esc',
  Backspace: '⌫',
  Backslash: '\\',
};

/** One key or combination as printed: "Control+Shift+Z" is "Ctrl+Shift+Z". */
export function keyText(combo: string, mac = isMac): string {
  return combo
    .split('+')
    .map((key) => (key === 'Alt' && mac ? '⌥' : (NAMES[key] ?? (key.length === 1 ? key.toUpperCase() : key))))
    .join('+');
}

/**
 * The combination to show for this keyboard, from an aria-keyshortcuts value that may list several
 * ("Control+Z Meta+Z"): on a Mac the one with ⌘, elsewhere the first without it.
 */
export function shortcutText(shortcuts: string, mac = isMac): string {
  const combos = shortcuts.split(/\s+/).filter(Boolean);
  const meta = (c: string) => c.split('+').includes('Meta');
  const chosen = (mac ? combos.find(meta) : undefined) ?? combos.find((c) => !meta(c)) ?? combos[0] ?? '';
  return keyText(chosen, mac);
}

/**
 * The letter of a shortcut, whichever language the keyboard is set to: the one typed where it is a Latin letter, so that it
 * follows a person's own Latin layout, and otherwise the one printed on the key. So Ctrl+K opens search on an Arabic keyboard,
 * where that key types ن. Every other key is given as it is.
 */
export function letterOf({ key, code }: Pick<KeyboardEvent, 'key' | 'code'>): string {
  if (/^[a-z]$/i.test(key)) return key.toLowerCase();
  if (/^Key[A-Z]$/.test(code)) return code[3]!.toLowerCase();
  return code === 'Backslash' ? '\\' : key;
}
