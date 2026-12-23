/** The keyboard inside a menu, on the web, for every menu of the app. */

const MENU_ITEMS = '[role="menuitem"],[role="menuitemradio"],[role="menuitemcheckbox"]';
const CONTROLS = 'button,[href],input,select,textarea,[tabindex]:not([tabindex="-1"])';

/**
 * Where focus goes when a panel opens: in a menu, the item that is checked, else its first item
 * (the WAI-ARIA menu button pattern); in any other panel, its first control.
 */
export function firstStop(panel: HTMLElement): HTMLElement | null {
  return (
    panel.querySelector<HTMLElement>('[role="menuitemradio"][aria-checked="true"]') ??
    panel.querySelector<HTMLElement>(MENU_ITEMS) ??
    panel.querySelector<HTMLElement>(CONTROLS)
  );
}

export interface MenuKeyEvent {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  currentTarget: unknown;
  preventDefault: () => void;
}

/**
 * In a menu, the arrow keys, Home and End move between its items, as a screen reader tells the
 * person they will (the WAI-ARIA menu pattern), and typing a letter moves to the next item that
 * starts with it. Other keys, letters typed with Ctrl, Alt or Cmd (shortcuts such as copy), and
 * keys pressed outside a menu item (on a segmented control, say) are left alone.
 */
export function menuKey(e: MenuKeyEvent): void {
  const items = Array.from((e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>(MENU_ITEMS));
  const at = items.indexOf(document.activeElement as HTMLElement);
  if (at < 0) return;
  const last = items.length - 1;
  const moves: Record<string, number> = { ArrowDown: at === last ? 0 : at + 1, ArrowUp: at === 0 ? last : at - 1, Home: 0, End: last };
  let next = moves[e.key];
  if (next === undefined && e.key.length === 1 && e.key.trim() && !e.ctrlKey && !e.metaKey && !e.altKey) {
    const letter = e.key.toLocaleLowerCase();
    const after = [...items.slice(at + 1), ...items.slice(0, at)];
    const found = after.find((item) => (item.getAttribute('aria-label') ?? item.textContent ?? '').trim().toLocaleLowerCase().startsWith(letter));
    next = found ? items.indexOf(found) : undefined;
  }
  if (next === undefined) return;
  e.preventDefault();
  items[next]?.focus();
}
