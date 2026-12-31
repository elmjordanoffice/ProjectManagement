/**
 * On a phone a row is held, slid and let go. The page scrolls under a finger as it always does, until the row has lifted: from
 * then on sideways is working days, and nothing scrolls. The row keeps its place under the thumb, its day stands in a bubble
 * over it, and the rows change their days where they are; only once it is let go do they take the order of their new days, and
 * the row stays where the thumb left it. Held and let go without a slide, it asks for the day it should start on.
 */
import { useEffect, useLayoutEffect, useRef, type ComponentRef, type RefObject } from 'react';
import type { View } from 'react-native';
import { glide, scrollerOf } from '../kit/parts/bringUp';
import { vibrate } from '../kit/vibrate';
import { isWeb } from '../ui/web';
import type { Bubble } from './bubble';
import { stepped, type Pull, type PulledOn, type Shifted } from './pull';

const HOLD = 450;
/** A finger that keeps still moves so little, in points. */
const STILL = 8;
/** The slide to another working day. */
const STEP = 14;
/** This near the window's edge the days go on by themselves, one after each wait. */
const EDGE = 26;
const EACH = 140;
/** How far the bubble's middle is from the row's edge that its neck holds. */
const HOLDS = 14;
/** The neck holds the row at least this far from the window's side, where the bubble still stands over it. */
const SIDE = 52;
/** How long a row that was let go is kept where the thumb left it, while the list takes its new order. */
const LANDS = 1000;

export interface SlidesOf {
  on: PulledOn;
  rtl: boolean;
  still: boolean;
  bubble: Bubble;
  bubbleHeight: number;
  /** What lies over the page at the window's head as it stands now, and at its foot with the bar that answers. */
  head: () => number;
  foot: number;
  /** Everything that hangs on a task along the links, itself among it. */
  hangs: (id: string) => ReadonlySet<string>;
  /** What a slide changes; null where the row's days aren't its own, and undefined where a hold asks nothing of it. */
  takes: (id: string) => Shifted['kind'] | null | undefined;
  onPull: (pull: Pull | null) => void;
  onDrop: (pull: Shifted) => void;
  onHold: (id: string) => void;
}

const lineOf = (node: Element | null): HTMLElement | null => node?.closest<HTMLElement>('[role="listitem"]') ?? null;
const rowOf = (area: HTMLElement, id: string) => lineOf(area.querySelector(`[data-row="${CSS.escape(id)}"]`));
/** How far down a row stands in what scrolls it, wherever that has scrolled to and however far the row is off the paper. */
function downOf(line: HTMLElement, scroller: HTMLElement | null): number {
  let down = 0;
  for (let node: Element | null = line; node instanceof HTMLElement && node !== scroller; node = node.offsetParent) down += node.offsetTop;
  return down;
}
/** How far down in what scrolls it a row lies just now, on the paper: a row that is lifted is seen a little higher. */
const lies = (line: HTMLElement, scroller: HTMLElement): number => downOf(line, scroller) - scroller.scrollTop;

/** The press that a hold ends in is no press on the row. */
function unpressed(): void {
  const not = (e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };
  window.addEventListener('click', not, { capture: true, once: true });
  setTimeout(() => window.removeEventListener('click', not, true), 350);
}

export function useSlide(area: RefObject<ComponentRef<typeof View> | null>, of: SlidesOf): void {
  const now = useRef(of);
  /** The row that was let go: how far down the window it lay on the paper, and whether it has come down there. */
  const landed = useRef<{ id: string; at: number; down: boolean } | null>(null);
  const held = useRef<{ line: HTMLElement; scroller: HTMLElement | null; down: number } | null>(null);
  useEffect(() => {
    now.current = of;
  });
  // The rows over it say their new days too, and may take a line more for them: the row in the hand keeps its place.
  useLayoutEffect(() => {
    if (!held.current) return;
    const { line, scroller, down } = held.current;
    const by = downOf(line, scroller) - down;
    if (!by) return;
    held.current.down += by;
    if (scroller) scroller.scrollTop += by;
  });
  // The list has its new order, and isn't painted yet: the row is brought back to where it was let go of.
  useLayoutEffect(() => {
    const node = area.current as unknown as HTMLElement | null;
    if (!isWeb || !node || !landed.current) return;
    const line = rowOf(node, landed.current.id);
    const scroller = line && scrollerOf(line);
    if (!line || !scroller) return;
    const { at, down } = landed.current;
    const by = lies(line, scroller) - at;
    if (Math.abs(by) >= 1) scroller.scrollTop += by;
    // It comes down once, from where the thumb had it, also as another part of the list. What is drawn after that only keeps it there.
    if (down) return;
    landed.current.down = true;
    line.dataset.lifted = '';
    line.style.setProperty('--rises', `${at - lies(line, scroller)}px`);
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        delete line.dataset.lifted;
        line.style.removeProperty('--rises');
      }),
    );
  });
  useEffect(() => {
    const node = area.current as unknown as HTMLElement | null;
    if (!isWeb || !node) return;
    let stop: (() => void) | null = null;
    let lifted: HTMLElement | null = null;
    const down = (e: PointerEvent) => {
      landed.current = null;
      // A second finger puts it back.
      if (stop) return giveUp();
      const id = (e.target as HTMLElement).closest<HTMLElement>('[data-row]')?.dataset.row;
      const kind = id && e.button === 0 ? now.current.takes(id) : undefined;
      if (!id || kind === undefined) return;
      let x = e.clientX;
      let from = 0;
      /** The working days it has gone, those that the edge gave it among them, and what that is in days. */
      let gone = 0;
      let given = 0;
      let days = 0;
      let slid = false;
      let edge: ReturnType<typeof setInterval> | undefined;
      let glides: (() => void) | undefined;
      /** How far the row came up by itself, where the page couldn't bring it. */
      let rises = 0;

      const aims = () => {
        if (!lifted) return;
        const { bubble, bubbleHeight, head } = now.current;
        const { top, bottom } = lifted.getBoundingClientRect();
        const under = top - bubbleHeight - 24 < head();
        bubble.aims({ x: Math.max(SIDE, Math.min(x, window.innerWidth - SIDE)), y: under ? bottom - HOLDS : top + HOLDS, under });
      };
      const goesTo = (goal: number) => {
        const { on, onPull } = now.current;
        if (kind === null || goal === gone) return;
        const was = days;
        while (gone !== goal) {
          const by = goal > gone ? 1 : -1;
          const next = stepped(on, id, kind, days, by);
          if (!next) break;
          days = next.days;
          gone += by;
        }
        // It can't go further that way, and turns back as soon as the thumb does.
        given += gone - goal;
        if (days === was) return;
        slid = true;
        vibrate('passed');
        onPull({ id, kind, days });
      };
      const follow = () => {
        const { rtl } = now.current;
        const way = rtl ? -1 : 1;
        aims();
        goesTo(Math.trunc(((x - from) * way) / STEP) + given);
        const side = x > window.innerWidth - EDGE ? 1 : x < EDGE ? -1 : 0;
        const goes = side !== 0 && (x - from) * side > STEP;
        if (!goes) {
          clearInterval(edge);
          edge = undefined;
        } else
          edge ??= setInterval(() => {
            given += side * way;
            goesTo(Math.trunc(((x - from) * way) / STEP) + given);
          }, EACH);
      };
      const lift = () => {
        if (kind === null) {
          stop?.();
          unpressed();
          return now.current.onHold(id);
        }
        const { head, foot, still, hangs, onPull } = now.current;
        lifted = rowOf(node, id);
        if (!lifted) return stop?.();
        from = x;
        const all = hangs(id);
        for (const row of node.querySelectorAll<HTMLElement>('[data-row]')) if (all.has(row.dataset.row!)) (lineOf(row) ?? row).dataset.hangs = '';
        node.dataset.slides = 'on';
        lifted.dataset.lifted = '';
        // Where the bar that answers would lie on it, the page brings it up first, and what the page can't is made up by the row itself.
        const { top, bottom } = lifted.getBoundingClientRect();
        const by = Math.max(0, bottom - (window.innerHeight - foot)) || Math.min(0, top - head());
        const scroller = scrollerOf(lifted);
        held.current = { line: lifted, scroller, down: downOf(lifted, scroller) };
        if (scroller && by) {
          const can = by > 0 ? Math.min(by, scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop) : Math.max(by, -scroller.scrollTop);
          glides = glide(scroller, can, still);
          if (by > can) {
            rises = can - by;
            lifted.style.setProperty('--rises', `${rises}px`);
          }
        }
        aims();
        onPull({ id, kind, days: 0 });
      };
      const hold = setTimeout(lift, HOLD);

      const move = (m: PointerEvent) => {
        if (m.pointerId !== e.pointerId) return;
        x = m.clientX;
        if (lifted) follow();
        else if (Math.hypot(m.clientX - e.clientX, m.clientY - e.clientY) > STILL) stop?.();
      };
      const end = (u: PointerEvent) => {
        if (u.pointerId !== e.pointerId) return;
        const scroller = lifted && scrollerOf(lifted);
        const row = lifted && scroller && { id, at: lies(lifted, scroller) + rises, down: false };
        const was = lifted;
        stop?.();
        if (!was || kind === null) return;
        unpressed();
        const { onPull, onDrop, onHold } = now.current;
        if (!slid || !days) {
          onPull(null);
          if (!slid) onHold(id);
          return;
        }
        vibrate('letGo');
        landed.current = row;
        setTimeout(() => {
          if (landed.current === row) landed.current = null;
        }, LANDS);
        onDrop({ id, kind, days });
      };
      const cancel = (c: PointerEvent) => {
        if (c.pointerId === e.pointerId) giveUp();
      };
      const key = (k: KeyboardEvent) => {
        if (k.key !== 'Escape' || !lifted) return;
        k.stopPropagation();
        k.preventDefault();
        giveUp();
      };
      stop = () => {
        stop = null;
        clearTimeout(hold);
        clearInterval(edge);
        glides?.();
        node.dataset.slides = '';
        for (const row of node.querySelectorAll<HTMLElement>('[data-hangs]')) delete row.dataset.hangs;
        lifted?.style.removeProperty('--rises');
        delete lifted?.dataset.lifted;
        lifted = null;
        held.current = null;
        window.removeEventListener('scroll', aims, true);
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', end);
        window.removeEventListener('pointercancel', cancel);
        window.removeEventListener('keydown', key, true);
      };
      window.addEventListener('scroll', aims, { capture: true, passive: true });
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', end);
      window.addEventListener('pointercancel', cancel);
      window.addEventListener('keydown', key, true);
    };
    const giveUp = () => {
      const was = lifted;
      stop?.();
      if (was) now.current.onPull(null);
    };
    // Heard from the start and not passively, or the browser would scroll away with a row that has lifted.
    const drags = (e: TouchEvent) => {
      if (lifted && e.cancelable) e.preventDefault();
    };
    const menu = (e: Event) => {
      if (stop) e.preventDefault();
    };
    node.dataset.slides = '';
    node.addEventListener('pointerdown', down);
    node.addEventListener('touchmove', drags, { passive: false });
    node.addEventListener('contextmenu', menu);
    return () => {
      giveUp();
      delete node.dataset.slides;
      node.removeEventListener('pointerdown', down);
      node.removeEventListener('touchmove', drags);
      node.removeEventListener('contextmenu', menu);
    };
  }, [area]);
}
