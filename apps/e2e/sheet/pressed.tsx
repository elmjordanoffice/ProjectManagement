import { useEffect, useState, type ReactNode } from 'react';
import { layoutClass } from '@almodeer/tokens';

/**
 * How the app lays out its pages in this window. What is offered in one place on a computer can be in another on a phone, or not
 * at all: a story says so in what it presses, and is the page as it opens where there is nothing to press.
 */
export const form = layoutClass(window.innerWidth);
/** The reader's text size, in per cent, by which some pages change their form too. */
export const text = Number(new URLSearchParams(window.location.hash.slice(1)).get('text') ?? 100);

/** A name as it is read aloud: without the marks that keep its words together or apart. */
export const bare = (words: string) =>
  words
    .replace(/[\u2060\u2066-\u2069]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
export const called = (el: HTMLElement) => {
  const own = el.cloneNode(true) as HTMLElement;
  for (const unheard of own.querySelectorAll('[aria-hidden="true"]')) unheard.remove();
  return bare(el.getAttribute('aria-label') ?? own.textContent ?? '');
};
/** What a button is called, in both languages, or how it begins where what follows is worked out. */
export type Name = readonly [en: string, ar: string] | RegExp;

/** A phone shows one column of a board at a time. What stands in another is reached by that one's name, which its count follows. */
export const inColumn = (names: readonly [en: string, ar: string]): readonly Name[] => (form === 'phone' ? [new RegExp(`^(${names.join('|')}) [\\d٠-٩]+$`)] : []);

const named = (el: HTMLElement, name: Name) =>
  name instanceof RegExp ? name.test(called(el)) : name.some((words) => called(el) === words || (el.role?.startsWith('menuitem') && called(el).startsWith(words)));

/** What is to be pressed: how a fault names it, and whether something is it. */
export interface Wanted {
  name: string;
  is: (el: HTMLElement) => boolean;
}

/** Says on the page's root how its presses stand. `picture.ts` reads no page before they are made, and none in which one of them was lost. */
const says = (how: string | null) => {
  if (how) document.documentElement.dataset.pressing = how;
  else delete document.documentElement.dataset.pressing;
};
const PRESSED = 'button, a, [role="button"], [role^="menuitem"], [role="checkbox"], [role="radio"], [role="option"]';
/** How often it looks for what to press next, in milliseconds, and how often in vain before that is a fault. */
const EVERY = 60;
const TRIES = 100;

/**
 * Presses, and says whether the page took it. A box lets no press through before it has been on the screen (`kit/frame/moving.ts`),
 * and what opens something else doesn't shut it again before that is there (`kit/pressed.ts`).
 */
function taken(el: HTMLElement): boolean {
  let heard: Event | null = null;
  const hears = (e: Event) => void (heard = e);
  el.addEventListener('click', hears);
  el.click();
  el.removeEventListener('click', hears);
  // The app follows its own links itself, and keeps the browser from it.
  return heard !== null && (el.tagName === 'A' || !(heard as Event).defaultPrevented);
}

/**
 * Presses one thing after another as a person does: what is in sight, and has been for a moment, and once more where the page
 * didn't take it. One that never comes, or is never taken, is said, and nothing after it is pressed.
 */
export function usePresses(each: readonly Wanted[]): void {
  const [all] = useState(each);
  useEffect(() => {
    if (!all.length) return;
    let [next, tries] = [0, 0];
    let seen: HTMLElement | undefined;
    says('yes');
    const wait = setInterval(() => {
      const { name, is } = all[next]!;
      // In an open panel first, since that is in front: the page behind it may have a button of the same name.
      const at = [...document.querySelectorAll('[role="dialog"]'), document].flatMap((front) => [...front.querySelectorAll<HTMLElement>(PRESSED)]).find((el) => is(el) && !el.closest('[data-leaving], [inert]') && el.checkVisibility({ visibilityProperty: true }));
      if (at && at === seen && taken(at)) {
        [next, tries, seen] = [next + 1, 0, undefined];
        if (next < all.length) return;
      } else {
        seen = at;
        if (++tries < TRIES) return;
      }
      clearInterval(wait);
      says(next === all.length ? null : `"${name}" ${at ? 'is there, and takes no press' : 'was to be pressed, and never came'}`);
    }, EVERY);
    return () => clearInterval(wait);
  }, []);
}

/** Presses what a person would press, so that the picture shows what comes of it. */
export function Pressed({ each, children }: { each: readonly Name[]; children: ReactNode }) {
  usePresses(each.map((name) => ({ name: name instanceof RegExp ? name.source : name.join(' / '), is: (el) => named(el, name) })));
  return children;
}

/** The same by its words, or a part of them, as they are said or written. */
export function usePressed(each: readonly RegExp[]): void {
  usePresses(each.map((words) => ({ name: words.source, is: (el) => (el.tagName !== 'A' || !!el.closest('main')) && [el.getAttribute('aria-label'), el.textContent].some((one) => words.test(bare(one ?? ''))) })));
}
