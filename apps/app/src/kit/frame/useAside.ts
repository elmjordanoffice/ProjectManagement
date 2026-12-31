import { useEffect, useLayoutEffect, useRef } from 'react';
import { movement } from '@almodeer/tokens';
import { usePathname } from '../../lib/here';
import { isWeb } from '../../ui/web';
import { useLook } from '../look';
import { asideFor } from './aside';
import { moves } from './smooth';

/**
 * A panel beside the page lies over the page's end, and the page stays in use. A pointer goes to what it sees. The keyboard
 * goes to every button in its turn, and some of them lie under the panel: when it comes to one, what stands on the page
 * slides towards the bar beside it, just far enough to show that button. The grounds stay where they are. It slides back for
 * what would then be under the bar, and when the panel closes. Nothing here listens while no panel is open.
 */

/** Marks what stands on a page's ground and slides over it. */
export const slides: object = isWeb ? { dataSet: { aside: '' } } : {};
const PART = '[data-aside]';
const ROW = '[role="row"], [role="listitem"]';

/** From the bar to the page's own words there is at least this much: what stands nearer to it than that is under its light. */
const CLEAR = 32;
/** Between a stop, with its ring, and the panel. */
const AIR = 12;

/** How far everything that slides has gone, or is on its way to, and which way across the window that is. */
let gone = 0;
let way: 1 | -1 = -1;
let said: HTMLStyleElement | null = null;
let ending: ReturnType<typeof setTimeout> | undefined;

/** Said to the browser once, so what the page draws meanwhile stands with the rest of it. */
function slide(to: number, rtl: boolean, takes: number): void {
  if (to === gone) return;
  gone = to;
  way = rtl ? 1 : -1;
  said ??= document.head.appendChild(document.createElement('style'));
  const at = to ? `translateX(${way * to}px)` : 'none';
  said.textContent = `main ${PART}{transform:${at};transition:transform ${takes}ms cubic-bezier(${movement.curve.join()})}`;
  clearTimeout(ending);
  if (!to) ending = setTimeout(() => said && (said.textContent = ''), takes);
}

/** How far across the window a part has slid so far. */
const slidBy = (part: Element) => new DOMMatrixReadOnly(getComputedStyle(part).transform).m41;

/** How far across the window something still goes before it rests: what is drawn beside it in that moment stands where it will be. */
export function onItsWay(node: Element | null): number {
  const part = said?.textContent ? node?.closest(PART) : null;
  return part ? way * gone - slidBy(part) : 0;
}

/** The timeline, the board and a wide table bring what they hold into sight by themselves. */
function hasOwnWay(node: Element, part: Element): boolean {
  for (let up = node.parentElement; up && up !== part; up = up.parentElement) if (up.scrollWidth > up.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(up).overflowX)) return true;
  return false;
}

/** The first words of the row a stop stands in, unless they are the stop's own. */
function nameOf(stop: Element): DOMRect | null {
  const row = stop.closest(ROW);
  if (!row) return null;
  const texts = document.createTreeWalker(row, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let text = texts.nextNode(); text; text = texts.nextNode()) {
    range.selectNodeContents(text);
    const box = range.getBoundingClientRect();
    if (box.width) return stop.contains(text) ? null : box;
  }
  return null;
}

/** For a panel beside the page: how much of the window's end it takes. Null for one that stands over everything. */
export function useAside(takes: number | null): void {
  const { columns, keyboard, rtl, still, window: seen } = useLook();
  const on = isWeb && takes !== null;
  const from = columns.start - CLEAR;
  const to = seen.width - (takes ?? 0) - AIR;
  const how = useRef({ keyboard, still });
  useLayoutEffect(() => {
    how.current = { keyboard, still };
  });
  useEffect(() => {
    if (!on) return;
    const go = (by: number) => slide(Math.ceil(by), rtl, how.current.still ? 0 : movement.standard);
    const comes = ({ target }: FocusEvent) => {
      if (!how.current.keyboard || !(target instanceof HTMLElement) || !target.closest('main')) return;
      const part = target.closest(PART);
      if (!part || hasOwnWay(target, part)) return go(0);
      // Where each stands on a page that hasn't moved.
      const by = Math.abs(slidBy(part));
      const startOf = (box: DOMRect) => by + (rtl ? seen.width - box.right : box.left);
      const box = target.getBoundingClientRect();
      const name = nameOf(target);
      go(asideFor({ start: startOf(box), end: startOf(box) + box.width }, name && startOf(name), { start: from, end: to }, gone));
    };
    // On its way in: what is drawn beside the stop, as its label is, asks where it will stand.
    document.addEventListener('focusin', comes, true);
    return () => document.removeEventListener('focusin', comes, true);
  }, [on, from, to, rtl, seen.width]);
  // Deputy's stays open from one page to the next, and each page begins in its place.
  const page = usePathname();
  const was = useRef(page);
  useLayoutEffect(() => {
    if (was.current !== page) slide(0, rtl, 0);
    was.current = page;
  }, [page, rtl]);
  useEffect(() => {
    if (!on) return;
    // Together with the panel.
    return () => slide(0, rtl, how.current.still ? 0 : moves.panel.closes * 1000);
  }, [on, rtl]);
}
