import { useContext, useEffect, useRef, type ComponentRef, type RefObject } from 'react';
import type { View } from 'react-native';
import { movement } from '@almodeer/tokens';
import { isWeb } from '../../ui/web';
import { PageInFrameContext, useTabBarTop } from '../frame/room';
import { useLook } from '../look';
import { missing } from './cut';

/** The hand that moves the page itself ends any movement of ours. */
const HANDS = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;

/** What scrolls the part of the page a node stands in. */
export function scrollerOf(node: HTMLElement): HTMLElement | null {
  for (let up = node.parentElement; up; up = up.parentElement) if (up.scrollHeight > up.clientHeight && /auto|scroll/.test(getComputedStyle(up).overflowY)) return up;
  return null;
}

/** Scrolls by so much, and stops at once where a hand takes the page. Gives the way to stop it. */
export function glide(scroller: HTMLElement, by: number, still: boolean): () => void {
  if (still) {
    scroller.scrollTop += by;
    return () => undefined;
  }
  const start = performance.now();
  let gone = 0;
  let frame = 0;
  const stop = () => {
    cancelAnimationFrame(frame);
    for (const hand of HANDS) window.removeEventListener(hand, stop, true);
  };
  const step = (now: number) => {
    const t = Math.min(1, Math.max(0, now - start) / movement.standard);
    // Step by step from where it is: what else moves the page meanwhile is kept.
    const from = scroller.scrollTop;
    scroller.scrollTop = from + by * (1 - (1 - t) ** 3) - gone;
    gone += scroller.scrollTop - from;
    if (t < 1) frame = requestAnimationFrame(step);
    else stop();
  };
  for (const hand of HANDS) window.addEventListener(hand, stop, { capture: true, passive: true });
  frame = requestAnimationFrame(step);
  return stop;
}

/**
 * For what an answer opens under itself on a phone: where its end isn't whole over the tab bar, the page scrolls until it is.
 * The keyboard stays on the answer. `opened` names what is open, and null is nothing.
 */
export function useBringUp(opened: string | null): RefObject<ComponentRef<typeof View> | null> {
  const { layout, still } = useLook();
  const { covered } = useContext(PageInFrameContext);
  const foot = useTabBarTop();
  const node = useRef<ComponentRef<typeof View>>(null);
  const phone = layout === 'phone';
  useEffect(() => {
    if (!isWeb || !phone || opened === null) return;
    let stop: (() => void) | undefined;
    // After whatever the browser does by itself to show a field the keyboard was put on.
    const frame = requestAnimationFrame(() => {
      const el = node.current as unknown as HTMLElement | null;
      const scroller = el && scrollerOf(el);
      if (!scroller) return;
      const [part, view] = [el.getBoundingClientRect(), scroller.getBoundingClientRect()];
      const by = missing({ top: part.top, bottom: part.bottom, from: Math.max(view.top, covered), to: Math.min(view.bottom, window.innerHeight - foot) });
      if (by > 0) stop = glide(scroller, by, still);
    });
    return () => {
      cancelAnimationFrame(frame);
      stop?.();
    };
  }, [opened, phone, still, covered, foot]);
  return node;
}
