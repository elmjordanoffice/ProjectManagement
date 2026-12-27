import { useEffect, type ReactNode } from 'react';

/** A name as it is read aloud: without the marks that keep its words together or apart. */
export const bare = (words: string) =>
  words
    .replace(/[\u2060\u2066-\u2069]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
const called = (el: HTMLElement) => {
  const own = el.cloneNode(true) as HTMLElement;
  for (const unheard of own.querySelectorAll('[aria-hidden="true"]')) unheard.remove();
  return bare(el.getAttribute('aria-label') ?? own.textContent ?? '');
};
/** What a button is called, in both languages, or how it begins where what follows is worked out. */
export type Name = readonly [en: string, ar: string] | RegExp;

const named = (el: HTMLElement, name: Name) =>
  name instanceof RegExp ? name.test(called(el)) : name.some((words) => called(el) === words || (el.role?.startsWith('menuitem') && called(el).startsWith(words)));

/** Says on the page's root that presses are still to come, so that nobody reads the page between two of them. One that finds nothing to press holds it no longer than this many tries. */
const holding = (on: boolean) => {
  if (on) document.documentElement.dataset.pressing = 'yes';
  else delete document.documentElement.dataset.pressing;
};
const TRIES = 40;

/** Presses what a person would press, one after the other, so that the picture shows what comes of it: in an open panel first, since that is in front. */
export function Pressed({ each, children }: { each: readonly Name[]; children: ReactNode }) {
  useEffect(() => {
    let left = [...each];
    let tries = 0;
    holding(left.length > 0);
    const wait = setInterval(() => {
      const next = left[0];
      const at =
        next && [...document.querySelectorAll('[role="dialog"]'), document].flatMap((el) => [...el.querySelectorAll<HTMLElement>('button, [role="button"], [role^="menuitem"], [role="checkbox"], [role="radio"], a')]).find((el) => named(el, next));
      if (at) {
        at.click();
        left = left.slice(1);
      }
      if (!left.length || ++tries > TRIES) {
        clearInterval(wait);
        holding(false);
      }
    }, 60);
    return () => (clearInterval(wait), holding(false));
  }, [each]);
  return children;
}

/** Presses, one after another, what a page offers, by its words in either language, as a person who opens a panel of it does. */
export function usePressed(press: readonly RegExp[]) {
  useEffect(() => {
    let at = 0;
    let tries = 0;
    holding(press.length > 0);
    const tick = setInterval(() => {
      const next = press[at];
      if (!next || ++tries === TRIES) holding(false);
      if (!next) return clearInterval(tick);
      const found = Array.from(document.querySelectorAll<HTMLElement>('button, main a, [role="menuitem"], [role="radio"]')).find((x) => next.test(bare(x.getAttribute('aria-label') ?? '')) || next.test(bare(x.textContent ?? '')));
      if (!found) return;
      found.click();
      at += 1;
      tries = 0;
    }, 150);
    return () => (clearInterval(tick), holding(false));
  }, [press]);
}
