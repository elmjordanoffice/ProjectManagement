import { useEffect, useRef, type ComponentRef, type RefObject } from 'react';
import type { View } from 'react-native';
import { isWeb } from '../ui/web';
import type { Column } from './board';

/** How far a pointer goes before a press is a pull. */
const PULL = 6;

/**
 * A card is picked up and let go over another column. Escape puts it back. A finger scrolls the page instead, and moves
 * a card by its menu, as the keyboard does. It is heard once for the whole board: a card has `data-card`, a column
 * `data-column`.
 */
export function useCardDrag(board: RefObject<ComponentRef<typeof View> | null>, onDrop: (id: string, to: Column) => void): void {
  const drop = useRef(onDrop);
  useEffect(() => {
    drop.current = onDrop;
  });
  useEffect(() => {
    const area = board.current as unknown as HTMLElement | null;
    if (!isWeb || !area) return;
    let held: { card: HTMLElement; id: string; from: string | undefined; x: number; y: number; copy: HTMLElement | null; over: HTMLElement | null } | null = null;

    const under = (x: number, y: number): HTMLElement | null => {
      const away = (el: HTMLElement) => {
        const { top, bottom } = el.getBoundingClientRect();
        return y < top ? top - y : Math.max(0, y - bottom);
      };
      const across = [...area.querySelectorAll<HTMLElement>('[data-column]')].filter((el) => {
        const at = el.getBoundingClientRect();
        return x >= at.x - 14 && x <= at.x + at.width + 14;
      });
      return across.sort((a, b) => away(a) - away(b))[0] ?? null;
    };
    const show = (column: HTMLElement | null) => {
      if (!held || held.over === column) return;
      held.over?.removeAttribute('data-over');
      if (column && column.dataset.column !== held.from) column.setAttribute('data-over', '');
      held.over = column;
    };
    const end = () => {
      if (!held) return;
      show(null);
      held.copy?.remove();
      held.card.style.opacity = '';
      document.body.style.userSelect = '';
      held = null;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', end);
      window.removeEventListener('keydown', key, true);
    };
    const move = (e: PointerEvent) => {
      if (!held) return;
      if (!held.copy) {
        if (Math.hypot(e.clientX - held.x, e.clientY - held.y) < PULL) return;
        // The card itself can't leave its column's layer, so what follows the pointer is a picture of it.
        const at = held.card.getBoundingClientRect();
        const copy = held.card.cloneNode(true) as HTMLElement;
        copy.setAttribute('aria-hidden', 'true');
        copy.inert = true;
        Object.assign(copy.style, { position: 'fixed', inset: `${at.y}px auto auto ${at.x}px`, width: `${at.width}px`, margin: '0', zIndex: '60', pointerEvents: 'none' });
        copy.dir = getComputedStyle(held.card).direction;
        document.body.append(copy);
        held.copy = copy;
        held.card.style.opacity = '0.35';
        document.body.style.userSelect = 'none';
      }
      held.copy.style.translate = `${e.clientX - held.x}px ${e.clientY - held.y}px`;
      show(under(e.clientX, e.clientY));
    };
    const up = () => {
      if (!held?.copy) return end();
      // The press that ends a pull opens nothing.
      const stop = (e: MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
      };
      window.addEventListener('click', stop, { capture: true, once: true });
      setTimeout(() => window.removeEventListener('click', stop, { capture: true }), 0);
      const { id, from, over } = held;
      end();
      const to = over?.dataset.column;
      if (to && to !== from) drop.current(id, to as Column);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || !held?.copy) return;
      e.preventDefault();
      e.stopPropagation();
      end();
    };
    const down = (e: PointerEvent) => {
      const at = e.target as HTMLElement;
      const card = at.closest<HTMLElement>('[data-card]');
      if (e.pointerType === 'touch' || e.button !== 0 || !card?.dataset.card || at.closest('[data-more], a')) return;
      end();
      held = { card, id: card.dataset.card, from: card.closest<HTMLElement>('[data-column]')?.dataset.column, x: e.clientX, y: e.clientY, copy: null, over: null };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', end);
      window.addEventListener('keydown', key, true);
    };
    const still = (e: Event) => e.preventDefault();
    area.addEventListener('pointerdown', down);
    area.addEventListener('dragstart', still);
    return () => {
      end();
      area.removeEventListener('pointerdown', down);
      area.removeEventListener('dragstart', still);
    };
  }, [board]);
}
