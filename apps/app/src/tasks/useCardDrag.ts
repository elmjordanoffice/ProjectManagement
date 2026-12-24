import { useEffect, useRef, type ComponentRef } from 'react';
import type { View } from 'react-native';
import { isWeb } from '../ui/web';

/** How far a pointer goes before a press is a pull. */
const PULL = 6;

/**
 * A card is picked up and let go over another column. Escape puts it back. A finger scrolls the page instead, and moves
 * a card by its menu, as the keyboard does. It is heard once for the whole board: a card has `data-card`, a column
 * `data-column`. With `onPlace` the cards of a column have an order, and one let go in its own column is told its new
 * place there, which a line shows in the meantime. The board is given as it stands on the page now, not as a ref: it can
 * come later than the page, and be another one after a phone is turned.
 */
export function useCardDrag<To extends string>(board: ComponentRef<typeof View> | null, onDrop: (id: string, to: To) => void, onPlace?: { line: string; put: (id: string, at: number) => void }): void {
  const drop = useRef(onDrop);
  const place = useRef(onPlace);
  useEffect(() => {
    drop.current = onDrop;
    place.current = onPlace;
  });
  useEffect(() => {
    const area = board as unknown as HTMLElement | null;
    if (!isWeb || !area) return;
    let held: { card: HTMLElement; id: string; from: string | undefined; x: number; y: number; copy: HTMLElement | null; over: HTMLElement | null; line: HTMLElement | null; at: number | null } | null = null;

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
    /** Where it would stand among the others of its own column, and the line that says so. */
    const rank = (y: number) => {
      const { line } = place.current ?? {};
      if (!held || !line) return;
      const column = held.over;
      const cards = column && column.dataset.column === held.from ? [...column.querySelectorAll<HTMLElement>('[data-card]')] : [];
      const own = cards.indexOf(held.card);
      if (own < 0) {
        held.line?.remove();
        held.line = null;
        held.at = null;
        return;
      }
      const boxes = cards.map((card) => card.getBoundingClientRect());
      const before = boxes.findIndex(({ top, height }) => y < top + height / 2);
      const slot = before < 0 ? cards.length : before;
      held.at = slot > own ? slot - 1 : slot;
      held.line ??= document.body.appendChild(document.createElement('div'));
      const edge = slot < cards.length ? boxes[slot]!.top : boxes.at(-1)!.bottom;
      Object.assign(held.line.style, { position: 'fixed', inset: `${edge - 1.5}px auto auto ${boxes[0]!.x}px`, width: `${boxes[0]!.width}px`, height: '3px', borderRadius: '2px', background: line, zIndex: '61', pointerEvents: 'none', display: held.at === own ? 'none' : 'block' });
    };
    const end = () => {
      if (!held) return;
      show(null);
      held.copy?.remove();
      held.line?.remove();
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
      rank(e.clientY);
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
      const { id, from, over, at, card } = held;
      const own = [...(over?.querySelectorAll('[data-card]') ?? [])].indexOf(card);
      end();
      const to = over?.dataset.column;
      if (to && to !== from) drop.current(id, to as To);
      else if (to && at !== null && at !== own) place.current?.put(id, at);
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
      held = { card, id: card.dataset.card, from: card.closest<HTMLElement>('[data-column]')?.dataset.column, x: e.clientX, y: e.clientY, copy: null, over: null, line: null, at: null };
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
