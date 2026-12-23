import { useContext, useLayoutEffect, useRef, type RefObject } from 'react';
import { isWeb } from '../../ui/web';
import type { TargetNode } from '../Target';
import { OpenersContext, type Openers } from './openers';

/** What the keyboard was on in the bar that has just gone: the button that opens something, a page's address, or the keys of a button. */
let left: string | null = null;

function placeOf(on: Element, openers: Openers | null): string | null {
  const opens = openers && (Object.keys(openers) as (keyof Openers)[]).find((what) => (openers[what].current as unknown) === on);
  return opens ?? on.getAttribute('href') ?? on.getAttribute('aria-keyshortcuts');
}

/**
 * The sidebar and the rail take each other's place, whether a person folds it or makes the window or the text larger. The
 * keyboard would go with the bar that goes, and fall to the top of the page. It comes to the same place in the bar that
 * takes over; where that has none, to the space the page belongs to, else to the bar's first stop. `ref` goes on the bar.
 */
export function useSamePlace(): RefObject<TargetNode | null> {
  const openers = useContext(OpenersContext);
  const ref = useRef<TargetNode>(null);
  useLayoutEffect(() => {
    if (!isWeb) return;
    const bar = ref.current as unknown as HTMLElement;
    if (left !== null && document.activeElement === document.body) {
      const stops = Array.from(bar.querySelectorAll<HTMLElement>('[tabindex="0"], a[href]'));
      (stops.find((stop) => placeOf(stop, openers) === left) ?? bar.querySelector<HTMLElement>('[aria-current]') ?? stops[0])?.focus();
    }
    left = null;
    return () => {
      const on = document.activeElement;
      left = on && bar.contains(on) ? placeOf(on, openers) : null;
    };
  }, [openers]);
  return ref;
}
