import { useEffect, useRef, type ComponentRef } from 'react';
import type { View } from 'react-native';
import { isWeb } from '../ui/web';

const STOPS = 'button, a[href], [tabindex]';
const partsOf = (line: HTMLElement): HTMLElement[] => [...line.querySelectorAll<HTMLElement>('[data-part]')].map((part) => (part.matches(STOPS) ? part : part.querySelector<HTMLElement>(STOPS))).filter((el): el is HTMLElement => el !== null);
const nameOf = (line: HTMLElement): HTMLElement | undefined => line.querySelector<HTMLElement>('[data-part=name]') ?? partsOf(line)[0];

export interface LineHands {
  /** Alt with an arrow moves the row itself. */
  onMove?: ((id: string, how: 'up' | 'down') => void) | undefined;
  /** Insert begins a new one. */
  onInsert?: (() => void) | undefined;
}

/**
 * The keyboard in a list of items (`data-line`), whose parts are `data-part`. The whole list is one stop: the arrows go from
 * item to item on the same part, Home and End to the first and the last, and across to what else is in the row. Escape
 * comes back to its name. The list is given as it stands on the page now, not as a ref, as it is to `useCardDrag`.
 */
export function useLineKeys(area: ComponentRef<typeof View> | null, hands: LineHands = {}): void {
  const now = useRef(hands);
  useEffect(() => {
    now.current = hands;
  });
  useEffect(() => {
    const node = area as unknown as HTMLElement | null;
    if (!isWeb || !node) return;
    let on: HTMLElement | null = null;
    const lines = () => [...node.querySelectorAll<HTMLElement>('[data-line]')];
    // One stop for the whole list: where the keyboard was last, or its first item's name.
    const settle = () => {
      const all = lines();
      if (!on?.isConnected) on = (all[0] && nameOf(all[0])) ?? null;
      for (const line of all) for (const part of partsOf(line)) part.tabIndex = part === on ? 0 : -1;
    };
    const came = (e: FocusEvent) => {
      const at = e.target as HTMLElement;
      const line = at.closest<HTMLElement>('[data-line]');
      if (!line || at === on || !partsOf(line).includes(at)) return;
      on = at;
      settle();
    };
    const down = (e: KeyboardEvent) => {
      const at = e.target as HTMLElement;
      const line = at.closest<HTMLElement>('[data-line]');
      if (e.defaultPrevented || at.closest('input, textarea') || e.metaKey || e.ctrlKey) return;
      if (e.key === 'Insert' && now.current.onInsert) {
        e.preventDefault();
        return now.current.onInsert();
      }
      if (!line) return;
      const upright = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
      if (e.altKey) {
        if (!upright || !now.current.onMove) return;
        e.preventDefault();
        return now.current.onMove(line.dataset.line!, upright < 0 ? 'up' : 'down');
      }
      if (e.shiftKey) return;
      const all = lines();
      const parts = partsOf(line);
      const part = at.closest<HTMLElement>('[data-part]')?.dataset.part;
      const go = (to: HTMLElement | null | undefined) => {
        e.preventDefault();
        to?.focus();
      };
      const same = (other: HTMLElement | undefined) => {
        const there = other?.querySelector<HTMLElement>(`[data-part=${part}]`);
        return (there?.matches(STOPS) ? there : there?.querySelector<HTMLElement>(STOPS)) ?? (other && nameOf(other));
      };
      if (upright) return go(same(all[all.indexOf(line) + upright]));
      if (e.key === 'Home') return go(same(all[0]));
      if (e.key === 'End') return go(same(all.at(-1)));
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        const forth = (e.key === 'ArrowRight') === (getComputedStyle(node).direction !== 'rtl');
        const next = parts[parts.indexOf(at) + (forth ? 1 : -1)];
        if (next) go(next);
        return;
      }
      if (e.key === 'Escape' && part && part !== 'name') go(nameOf(line));
    };
    settle();
    const changed = new MutationObserver(settle);
    changed.observe(node, { childList: true, subtree: true });
    node.addEventListener('focusin', came);
    node.addEventListener('keydown', down);
    return () => {
      changed.disconnect();
      node.removeEventListener('focusin', came);
      node.removeEventListener('keydown', down);
    };
  }, [area]);
}
