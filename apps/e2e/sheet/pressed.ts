import { useEffect } from 'react';

/** Presses, one after another, what a page offers, by its words in either language, as a person who opens a panel of it does. */
export function usePressed(press: readonly RegExp[]) {
  useEffect(() => {
    let at = 0;
    const tick = setInterval(() => {
      const next = press[at];
      if (!next) return clearInterval(tick);
      const found = Array.from(document.querySelectorAll<HTMLElement>('button, main a, [role="menuitem"]')).find((x) => next.test(x.getAttribute('aria-label') ?? '') || next.test(x.textContent ?? ''));
      if (!found) return;
      found.click();
      at += 1;
    }, 150);
    return () => clearInterval(tick);
  }, [press]);
}
