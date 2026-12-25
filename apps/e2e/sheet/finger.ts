import type { Page } from '@playwright/test';

interface Spot {
  x: number;
  y: number;
}
/** A finger on the page as a browser gets it: down somewhere, along to other places in so many parts, and off again. */
export async function finger(page: Page) {
  const send = await page.context().newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', at?: Spot) => send.send('Input.dispatchTouchEvent', { type, touchPoints: at ? [at] : [] });
  let last: Spot = { x: 0, y: 0 };
  return {
    async down(at: Spot) {
      last = at;
      await touch('touchStart', at);
    },
    async to(at: Spot, parts: number, between?: () => Promise<unknown>) {
      const from = last;
      for (let part = 1; part <= parts; part += 1) {
        last = { x: from.x + ((at.x - from.x) * part) / parts, y: from.y + ((at.y - from.y) * part) / parts };
        await touch('touchMove', last);
        await between?.();
      }
      // The browser hands touches on with its own pictures, which a held clock knows nothing of.
      await page.evaluate(() => new Promise((then) => requestAnimationFrame(() => requestAnimationFrame(then))));
    },
    up: () => touch('touchEnd'),
  };
}
