import { useEffect, useRef, type RefObject } from 'react';
import { isWeb } from '../ui/web';

const HANDS = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;

/** When a hand or a key last did something on the page, in a browser. */
export function useHand(): RefObject<number> {
  const last = useRef(0);
  useEffect(() => {
    if (!isWeb) return;
    const note = (e: Event) => {
      last.current = e.timeStamp;
    };
    for (const hand of HANDS) window.addEventListener(hand, note, { capture: true, passive: true });
    return () => {
      for (const hand of HANDS) window.removeEventListener(hand, note, true);
    };
  }, []);
  return last;
}

const top = (node: Element) => node.getBoundingClientRect().top;

/** `node` has just come over what the keyboard is on: the page is scrolled by as much, so that nothing goes from under a press. */
export function giveRoom(node: HTMLElement): void {
  const on = document.activeElement;
  let scroller = node.parentElement;
  while (scroller && !/auto|scroll/.test(getComputedStyle(scroller).overflowY)) scroller = scroller.parentElement;
  if (!on || !scroller?.contains(on) || !(node.compareDocumentPosition(on) & Node.DOCUMENT_POSITION_FOLLOWING)) return;
  const now = top(on);
  const { display } = node.style;
  node.style.display = 'none';
  const was = top(on);
  node.style.display = display;
  scroller.scrollTop += now - was;
}
