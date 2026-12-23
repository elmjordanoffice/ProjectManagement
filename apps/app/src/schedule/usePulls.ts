/**
 * Bars that are dragged, and pressed. The rows only mark what can be taken hold of; one listener on the drawing follows
 * the hand, so hundreds of rows cost nothing. A pointer takes any bar. A finger takes the bar of a chosen row, so that it
 * can still scroll over every other one, and holding still on a bar asks when it should start.
 */
import { useEffect, useRef, type ComponentRef, type RefObject } from 'react';
import type { View } from 'react-native';
import { isWeb } from '../ui/web';
import { mark } from './mark';
import type { Pull } from './pull';

/** What marks a part of a bar for the hand: `bar:` moves its start and `end:` its length, each with the row's id. */
export const grip = (kind: 'bar' | 'end', id: string) => mark({ grip: `${kind}:${id}` });

const HOLD = 450;
const STILL = 4;

export interface PullsOf {
  /** Points to a day. */
  per: number;
  rtl: boolean;
  rowHeight: number;
  rowAt: (id: string, rowsDown: number) => string | null;
  canDrag: (id: string, touch: boolean) => boolean;
  onPull: (pull: Pull | null) => void;
  onDrop: (pull: Pull) => void;
  onPress: (id: string, e: PointerEvent) => void;
  onHold: (id: string) => void;
}

export function usePulls(area: RefObject<ComponentRef<typeof View> | null>, of: PullsOf): void {
  const now = useRef(of);
  useEffect(() => {
    now.current = of;
  });
  useEffect(() => {
    const node = area.current as unknown as HTMLElement | null;
    if (!isWeb || !node) return;
    let stop: (() => void) | null = null;
    const down = (e: PointerEvent) => {
      const at = (e.target as HTMLElement).closest<HTMLElement>('[data-grip]');
      if (!at || e.button !== 0 || stop) return;
      const [part, id] = at.dataset.grip!.split(':') as ['bar' | 'end', string];
      const touch = e.pointerType !== 'mouse';
      const drags = now.current.canDrag(id, touch) && !e.shiftKey && !e.metaKey && !e.ctrlKey;
      let pull: Pull | null = null;
      let moved = false;
      const hold = touch ? setTimeout(() => {
        if (moved) return;
        stop?.();
        now.current.onHold(id);
      }, HOLD) : null;
      const move = (m: PointerEvent) => {
        const [x, y] = [m.clientX - e.clientX, m.clientY - e.clientY];
        if (!moved && Math.hypot(x, y) < STILL) return;
        moved = true;
        if (!drags) return;
        m.preventDefault();
        const { per, rtl, rowHeight, rowAt, onPull } = now.current;
        const rows = Math.round(y / rowHeight);
        const next: Pull = part === 'end' && rows !== 0 ? { id, kind: 'link', to: rowAt(id, rows) } : { id, kind: part === 'end' ? 'length' : 'start', days: Math.round((rtl ? -x : x) / per) };
        if (pull && JSON.stringify(pull) === JSON.stringify(next)) return;
        pull = next;
        onPull(next);
      };
      const end = (u: PointerEvent) => {
        stop?.();
        if (!moved) now.current.onPress(id, u);
        else if (pull) now.current.onDrop(pull);
      };
      const cancel = () => {
        stop?.();
        now.current.onPull(null);
      };
      const key = (k: KeyboardEvent) => {
        if (k.key !== 'Escape') return;
        k.stopPropagation();
        k.preventDefault();
        cancel();
      };
      stop = () => {
        stop = null;
        if (hold) clearTimeout(hold);
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', end);
        window.removeEventListener('pointercancel', cancel);
        window.removeEventListener('keydown', key, true);
      };
      window.addEventListener('pointermove', move, { passive: false });
      window.addEventListener('pointerup', end);
      window.addEventListener('pointercancel', cancel);
      window.addEventListener('keydown', key, true);
      if (!touch) e.preventDefault();
    };
    const menu = (e: Event) => {
      if ((e.target as HTMLElement).closest('[data-grip]') && stop) e.preventDefault();
    };
    node.addEventListener('pointerdown', down);
    node.addEventListener('contextmenu', menu);
    return () => {
      stop?.();
      node.removeEventListener('pointerdown', down);
      node.removeEventListener('contextmenu', menu);
    };
  }, [area]);
}
