/**
 * The first thing to do on Today stands whole over a phone's tab bar, whichever phone it is, in both languages.
 *
 *   node sheet/acts.ts                    every page below, on every phone
 *   node sheet/acts.ts p1-today/many      those whose name holds the words
 *
 * Each line says how far the action's foot stands over the bar. The run fails where one stands nearer than `CLEAR`, and
 * where something else lies over it.
 */
import { chromium } from '@playwright/test';
import { buildSheet } from './build.ts';
import { openStory, steady } from './picture.ts';

const CLEAR = 8;
/** What a browser leaves of the window on the phones of today, and on the smallest one still in use. */
const PHONES = [
  [390, 664],
  [375, 629],
  [360, 640],
  [430, 739],
  [375, 553],
] as const;
/** Today where its matters are cards: the action is at the foot of each, so it is there on every phone. */
const CARDS = ['p1-today/trouble', 'p1-today/asides', 'p1-today/delivered', 'p1-today/many', 'p1-today/retrospective'];
/** Today with one question: it is asked under what it is about, which the smallest phone scrolls to. */
const ASKED = ['p1-mine/late', 'p1-mine/asked', 'p1-mine/two'];

async function main() {
  const only = process.argv[2] ?? '';
  const sheet = await buildSheet();
  const browser = await chromium.launch(steady);
  let wrong = 0;
  for (const story of [...CARDS, ...ASKED].filter((name) => name.includes(only)))
    for (const lang of ['en', 'ar'] as const) {
      const line: string[] = [];
      for (const [width, height] of PHONES) {
        if (ASKED.includes(story) && height < 600) continue;
        const page = await openStory(browser, sheet, { story, lang, look: 'light', text: 100, width, height, sharp: false });
        const over = await page.evaluate(() => {
          const act = [...document.querySelectorAll('[role=main] [role=button], [role=main] [role=link]')].find((el) => getComputedStyle(el).backgroundColor === 'rgb(255, 95, 26)');
          const bar = [...document.querySelectorAll('[role=navigation]')].at(-1);
          if (!act || !bar) return null;
          const at = act.getBoundingClientRect();
          const on = [at.top + 2, at.bottom - 2].map((y) => document.elementFromPoint(at.left + at.width / 2, y));
          return on.every((el) => el && act.contains(el)) ? Math.round(bar.getBoundingClientRect().top - at.bottom) : null;
        });
        await page.close();
        if (over === null || over < CLEAR) wrong += 1;
        line.push(`${width}x${height}: ${over ?? 'not seen'}`);
      }
      console.log(`${story} ${lang}  ${line.join('  ')}`);
    }
  await browser.close();
  if (wrong) throw new Error(`${wrong} of them stand under the bar, or nearer to it than ${CLEAR}`);
}

await main();
