import { useLayoutEffect, useRef, type ComponentRef, type RefObject } from 'react';
import { AccessibilityInfo, type TextInput, type View } from 'react-native';
import { isWeb } from '../../ui/web';
import { LEAVING } from '../frame/smooth';
import type { TargetNode } from '../Target';
import type { TextNode } from '../Words';
import type { Land } from './contract';

/**
 * Where the keyboard goes when a press takes its own control away. A control has a key, `landing`, and what takes its
 * place has the same one: the keyboard goes from the first to the second by itself. A page calls `land(key)` only
 * where a press should lead somewhere else. Where nothing takes the place, it goes to the nearest heading before it.
 * It never falls to the top of the page, and nothing takes it out of a panel that stays open.
 */

type Node = TargetNode | TextNode | ComponentRef<typeof View> | ComponentRef<typeof TextInput>;

/** What can be landed on, by its key, the latest last. */
const places = new Map<string, Node[]>();
/** Those that are landed on at the first thing in them that can be pressed or typed in. */
const holders = new WeakSet<object>();
const REACHED = 'a[href], button, input, textarea, select, [tabindex="0"]';
/** Where the keyboard is on its way to, what it was on, and the headings it falls back to, the nearest first. */
let wanted: { key: string | undefined; from: HTMLElement | null; headings: HTMLElement[]; asked: boolean; /** It was in a panel. */ over: boolean } | null = null;
let falling: ReturnType<typeof setTimeout> | undefined;
/** How long something may take to come in the place of what went, such as an answer the server keeps. */
const COMES = 600;

const element = (node: unknown) => (isWeb ? (node as HTMLElement | null) : null);

/** It is there for whoever goes to it. What the page has let go of is still seen while it leaves, and can't take the keyboard. */
export const stands = (node: Element | null | undefined): boolean => !!node?.isConnected && !node.closest(`[${LEAVING}]`);

/** The headings before a control, the nearest first. */
export function headingsBefore(node: HTMLElement | null): HTMLElement[] {
  const found = new Set<HTMLElement>();
  for (let part = node?.parentElement; part; part = part.parentElement) {
    const before = Array.from(part.querySelectorAll<HTMLElement>('h1, h2, h3, [role="heading"]')).filter((h) => h.compareDocumentPosition(node!) & 4);
    for (const heading of before.reverse()) found.add(heading);
  }
  return [...found];
}

/** What the page is called: for what was open before the keyboard was anywhere on it. A page that didn't load has only the words that say so. */
const firstHeading = () => ['h1, [role="heading"]', 'main [role="alert"]'].flatMap((what) => Array.from(document.querySelectorAll<HTMLElement>(what))).find(stands);

/** Whether the keyboard has nowhere to be: what it stood on has gone. */
function lost(): boolean {
  const at = document.activeElement;
  return !at || at === document.body || !at.isConnected;
}

/**
 * Puts the keyboard on something. The page stays where it is, unless the keyboard is in use and would be out of sight;
 * `coming` is for what is on its way into sight by itself.
 */
export function putOn(node: Node | HTMLElement, coming = false): void {
  const whole = element(node);
  const at = whole && holders.has(whole) ? (whole.querySelector<HTMLElement>(REACHED) ?? whole) : whole;
  if (!at) {
    // On a device a field is written in as soon as it is gone to, and anything else is only read out.
    if ('isFocused' in node) node.focus();
    else AccessibilityInfo.sendAccessibilityEvent(node as Node, 'focus');
    return;
  }
  if (!at.hasAttribute('tabindex') && !at.matches('a[href], button, input, textarea, select')) {
    at.tabIndex = -1;
    at.style.outline = 'none';
  }
  at.focus({ preventScroll: true });
  if (!coming && at.matches(':focus-visible')) at.scrollIntoView({ block: 'nearest' });
}

const seen = (node: Node) => {
  const at = element(node);
  return !at || (at.isConnected && at.getClientRects().length > 0);
};
const placeOf = (key: string | undefined) => (key === undefined ? undefined : places.get(key)?.findLast(seen));

/** The keyboard is in something that stands over the page, and this isn't in there. An answer may come long after its press, when another panel is open. */
function heldFrom(node: Node): boolean {
  const layer = isWeb ? document.activeElement?.closest('[data-layer]') : null;
  return !!layer && !layer.contains(element(node));
}

function arrive(): boolean {
  const at = placeOf(wanted?.key);
  if (!at || heldFrom(at)) return false;
  wanted = null;
  clearTimeout(falling);
  putOn(at);
  return true;
}

function want(key: string | undefined, from: HTMLElement | null, asked: boolean): void {
  wanted = { key, from, headings: headingsBefore(from), asked, over: !!from?.closest('[data-layer]') };
  clearTimeout(falling);
  falling = setTimeout(fall, COMES);
}

/**
 * Where the keyboard falls to: the nearest heading before what went. One panel may have taken the place of another by then,
 * and what went in the first never leaves the keyboard on the page under the second, where Escape isn't heard as the panel's.
 */
function heads(): HTMLElement | undefined {
  const left = wanted?.headings.filter(stands) ?? [];
  const panel = wanted?.over ? Array.from(document.querySelectorAll('[data-layer] [role="dialog"]')).findLast(stands) : undefined;
  if (panel) return left.find((heading) => panel.contains(heading)) ?? Array.from(panel.querySelectorAll<HTMLElement>('h1, h2, h3, [role="heading"]')).find(stands);
  return left[0] ?? firstHeading();
}

/** Nothing came with its key. While a page is read again it has no heading at all, so its first is waited for. */
function fall(): void {
  const heading = isWeb && lost() ? heads() : null;
  if (isWeb && lost() && !heading) {
    falling = setTimeout(fall, COMES);
    return;
  }
  wanted = null;
  if (heading) putOn(heading);
}

/** Moves the keyboard to what has a key, as soon as the page has drawn it. */
export const land: Land = (key) => {
  want(key, isWeb ? (document.activeElement as HTMLElement | null) : null, true);
  setTimeout(arrive, 0);
};

export function useLanding(): Land {
  return land;
}

/** What is typed in, or else what is chosen, or else the first that can be pressed. */
const reachedIn = (part: Element): HTMLElement | null =>
  part.querySelector<HTMLElement>('input, textarea, select') ?? part.querySelector<HTMLElement>('[aria-checked="true"]') ?? Array.from(part.querySelectorAll<HTMLElement>(REACHED)).find((el) => el.tabIndex >= 0) ?? null;

/**
 * Moves the keyboard to the field that `node` stands under, once the page is drawn: for what is pressed there to change the
 * field and goes with that press.
 */
export function landOver(node: Node | null): void {
  const from = element(node);
  if (!from) return;
  want(undefined, from, true);
  let over: Element | null = null;
  for (let part: Element | null = from; part && !over && !part.matches('main, [role="dialog"]'); part = part.parentElement)
    for (let near = part.previousElementSibling; near && !over; near = near.previousElementSibling) if (reachedIn(near)) over = near;
  setTimeout(() => {
    const field = over && stands(over) ? reachedIn(over) : null;
    if (!field) return;
    wanted = null;
    clearTimeout(falling);
    putOn(field);
  }, 0);
}

/** For whatever is pressed and has no key: when it goes while the keyboard is on it, the keyboard goes to the nearest heading before it. */
export function gone(node: Node | null): void {
  const from = element(node);
  if (from?.contains(document.activeElement) && !wanted?.asked && wanted?.from !== from) want(undefined, from, false);
}

/** The key of a control, for whoever kept hold of it after it was gone. */
const keys = new WeakMap<object, string>();

/** Gives the keyboard back to what it came from, or to what stands there now. */
export function giveBack(from: HTMLElement | null, headings: HTMLElement[]): void {
  if (wanted?.asked) return void arrive();
  if (!lost()) return;
  if (from && stands(from)) {
    putOn(from);
    return;
  }
  const now = placeOf(from ? keys.get(from) : undefined) ?? headings.find(stands) ?? firstHeading();
  if (now) putOn(now);
}

/**
 * Makes something a place the keyboard can land on. When it goes while the keyboard is on it, whatever comes with its
 * key takes the keyboard over. `leaves` is a control that only hands its place on: "Undo" gives it back to the button.
 * `inside`: the keyboard goes to the first thing in it that can be pressed, where there is one.
 */
export function usePlace<N extends Node>(key: string | undefined, { leaves = false, inside = false }: { leaves?: boolean; inside?: boolean } = {}): RefObject<N | null> {
  const ref = useRef<N>(null);
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (inside) holders.add(node);
    if (key !== undefined) {
      keys.set(node, key);
      if (!leaves) {
        places.set(key, [...(places.get(key) ?? []), node]);
        if (wanted?.key === key) arrive();
      }
    }
    return () => {
      if (key !== undefined && !leaves) {
        const left = (places.get(key) ?? []).filter((n) => n !== node);
        if (left.length) places.set(key, left);
        else places.delete(key);
      }
      // A page that said where the press leads is obeyed.
      if (isWeb && !wanted?.asked && element(node)?.contains(document.activeElement)) {
        want(key, element(node), false);
        // What takes its place may have been there all along, as the words beside an "Undo" are.
        setTimeout(arrive, 0);
      }
    };
  }, [key, leaves, inside]);
  return ref;
}
