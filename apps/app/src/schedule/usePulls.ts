/**
 * Bars that are dragged, and pressed. The rows only mark what can be taken hold of; one listener on the drawing follows
 * the hand, so hundreds of rows cost nothing. A pointer takes any bar. A finger takes the bar of a chosen row, so that it
 * can still scroll over every other one, and holding still on a bar asks when it should start. The bar is under the hand in
 * every frame (hand.ts), with its day in a bubble over it (bubble.ts), and the plan is worked out again only when the hand has
 * come to another day.
 */
import { useEffect, useRef, type ComponentRef, type RefObject } from 'react';
import type { View } from 'react-native';
import { vibrate } from '../kit/vibrate';
import { isWeb } from '../ui/web';
import { slideBy, type Ends, type Hand } from './hand';
import { turnBack } from './keys';
import { mark } from './mark';
import type { Pull } from './pull';

/** What marks a part of a bar for the hand: `bar:` moves its start and `end:` its length, each with the row's id. */
export const grip = (kind: 'bar' | 'end', id: string) => mark({ grip: `${kind}:${id}` });

const HOLD = 450;
const STILL = 4;

export interface PullsOf {
  hand: Hand;
  /** Points to a day. */
  per: number;
  rtl: boolean;
  rowHeight: number;
  /** What stays at the reading side, over the days. */
  pane: number;
  /** What the bar that answers takes of the drawing's foot. */
  foot: number;
  still: boolean;
  rowAt: (id: string, rowsDown: number) => string | null;
  /** Whether the hand moves it, or its end alone wherever it is taken, or finds that something else gives it its days. */
  takes: (id: string, touch: boolean) => 'moves' | 'ends' | 'fixed' | null;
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
      const scroller = node.closest<HTMLElement>('[role="region"]');
      if (!at || !scroller || e.button !== 0 || stop) return;
      const [part, id] = at.dataset.grip!.split(':') as ['bar' | 'end', string];
      const touch = e.pointerType !== 'mouse';
      const takes = e.shiftKey || e.metaKey || e.ctrlKey ? null : now.current.takes(id, touch);
      const [left, top] = [scroller.scrollLeft, scroller.scrollTop];
      const line = at.getBoundingClientRect();
      const { cursor } = at.style;
      // A row that the answer would lie on comes up from behind it as it is taken, and never later. The hand's own way down is counted from there.
      let climbs = 0;
      let rest = top;
      const pulls = takes === 'moves' || takes === 'ends';
      const byEnd = part === 'end' || takes === 'ends';
      let pull: Pull | null = null;
      let moved = false;
      let ends: Ends | null = null;
      let last = e;
      let frame = 0;
      const hold = touch
        ? setTimeout(() => {
            if (moved) return;
            stop?.();
            now.current.onHold(id);
          }, HOLD)
        : null;

      /** Once a frame: the bar first, and the page only when the hand has come to another day, or row. */
      const follow = () => {
        frame = 0;
        const { hand, per, rtl, rowHeight, pane, still, rowAt, onPull } = now.current;
        ends ??= hand.at(id);
        if (!ends) return;
        const seen = scroller.getBoundingClientRect();
        const slide = slideBy(last.clientX, rtl ? [seen.left, seen.right - pane] : [seen.left + pane, seen.right], last.clientX - e.clientX);
        const before = scroller.scrollLeft;
        if (slide) scroller.scrollLeft += slide;
        if (climbs) {
          const from = scroller.scrollTop;
          scroller.scrollTop = from + (still ? climbs : Math.max(1, climbs / 4));
          const by = scroller.scrollTop - from;
          rest += by;
          climbs = by > 0 && climbs - by > 0.5 ? climbs - by : 0;
        }
        const across = (last.clientX - e.clientX + scroller.scrollLeft - left) * (rtl ? -1 : 1);
        const rows = Math.round((last.clientY - e.clientY + scroller.scrollTop - rest) / rowHeight);
        const next: Pull = part === 'end' && rows !== 0 ? { id, kind: 'link', to: rowAt(id, rows) } : { id, kind: byEnd ? 'length' : 'start', days: Math.round(across / per) };
        const [from, to] = ends;
        const eye: Ends = next.kind === 'link' ? ends : next.kind === 'length' ? [from, Math.max(from + per / 2, to + across)] : [from + across, to + across];
        hand.hold(id, eye);
        // The bubble keeps to the bar's own end where that is what is pulled, else to the hand on it.
        const beside = next.kind === 'length' ? eye[1] - to - across : 0;
        hand.bubble.aims({ x: last.clientX + (rtl ? -beside : beside), y: line.top + line.height / 2 + top - scroller.scrollTop });
        at.style.cursor = next.kind === 'link' ? 'crosshair' : next.kind === 'length' ? 'ew-resize' : 'grabbing';
        if (!pull || JSON.stringify(pull) !== JSON.stringify(next)) {
          if (pull && next.kind !== 'link') vibrate('passed');
          pull = next;
          onPull(next);
        }
        if (scroller.scrollLeft !== before || climbs) frame = requestAnimationFrame(follow);
      };

      const move = (m: PointerEvent) => {
        last = m;
        if (!moved) {
          if (Math.hypot(m.clientX - e.clientX, m.clientY - e.clientY) < STILL) return;
          moved = true;
          node.dataset.held = '';
          if (takes) at.setPointerCapture(e.pointerId);
          if (takes === 'fixed') now.current.onPull({ id, kind: 'fixed' });
          if (pulls) climbs = Math.max(0, line.bottom - scroller.getBoundingClientRect().bottom + now.current.foot);
        }
        if (!pulls) return;
        m.preventDefault();
        again();
      };
      const again = () => {
        if (!frame) frame = requestAnimationFrame(follow);
      };
      // The rows may go on under a hand that keeps still.
      const slides = () => {
        if (moved && pulls) again();
      };
      const end = (u: PointerEvent) => {
        // Let go within the frame of its last movement, it is still put where the hand was.
        if (frame) {
          last = u;
          cancelAnimationFrame(frame);
          follow();
        }
        stop?.();
        const { hand, onPress, onPull, onDrop } = now.current;
        if (!moved) return onPress(id, u);
        if (!pull) return onPull(null);
        if ('days' in pull && pull.days) vibrate('letGo');
        hand.letGo();
        onDrop(pull);
      };
      const cancel = () => {
        stop?.();
        now.current.hand.letGo();
        now.current.onPull(null);
      };
      // The hand has the keyboard too: Escape puts the bar back, and nothing else that acts on a row, or undoes, is heard meanwhile.
      const key = (k: KeyboardEvent) => {
        const mod = k.ctrlKey || k.metaKey;
        if (k.key !== 'Escape' && (!moved || (mod && !turnBack(k)))) return;
        k.stopPropagation();
        k.preventDefault();
        if (k.key === 'Escape') cancel();
      };
      stop = () => {
        stop = null;
        delete node.dataset.held;
        if (hold) clearTimeout(hold);
        cancelAnimationFrame(frame);
        at.style.cursor = cursor;
        scroller.removeEventListener('scroll', slides);
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', end);
        window.removeEventListener('pointercancel', cancel);
        window.removeEventListener('keydown', key, true);
      };
      scroller.addEventListener('scroll', slides, { passive: true });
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
