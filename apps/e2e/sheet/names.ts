/**
 * Changes the room or the letters of a page that is open, and holds its names to those of a page that was opened that way.
 *
 *   node sheet/names.ts
 *
 * A long name is cut at the end of a word, by what a page measures as it is drawn. It isn't measured again for nothing, so it
 * has to be when its width or its letters really change: the window, the reader's text, a panel beside the page, and letters
 * that come after the first picture. Every name must then stand as on the other page, and at least one must stand otherwise
 * than before, or the change says nothing. The run fails where that is not so.
 */
import { chromium, type Browser, type Page } from '@playwright/test';
import { buildSheet } from './build.ts';
import type { View } from './options.ts';
import { atRest, openStory, steady } from './picture.ts';

const STORY = 'names/page';
const HEIGHT = 900;
/** How long the names have to end as they should, on a busy machine. */
const ENDS_WITHIN = 8000;

interface Open {
  story: string;
  width: number;
  text: number;
}
interface Change {
  name: string;
  from?: Partial<Open>;
  /** How the other page is opened. */
  to: Partial<Open>;
  make: (page: Page) => Promise<void>;
}

/** Every name of the page as it is seen: one that is cut as far as it goes, with its "…". */
const names = (page: Page): Promise<string[]> =>
  page.evaluate(() =>
    [...document.querySelectorAll('[role="main"] [dir], main [dir]')]
      .filter((el) => !el.closest('[inert], [data-gauge]') && el.getClientRects().length > 0)
      .map((el) => (el.firstElementChild?.getAttribute('aria-hidden') === 'true' && el.children.length === 2 ? el.firstElementChild.textContent : el.textContent) ?? ''),
  );

/** The app's letters come in once more, drawn this much wider. */
const letters = (page: Page, wide: number) =>
  page.evaluate(async (wide) => {
    const own = [...document.styleSheets].flatMap((sheet) => [...sheet.cssRules]).filter((rule): rule is CSSFontFaceRule => rule instanceof CSSFontFaceRule && !rule.cssText.includes('size-adjust'));
    if (!own.length) throw new Error('the page names no letters of its own');
    const style = document.createElement('style');
    style.textContent = own.map(({ cssText }) => cssText.replace(/\}\s*$/, `size-adjust: ${wide}%; }`)).join('\n');
    const came = new Promise((then) => document.fonts.addEventListener('loadingdone', then, { once: true }));
    document.head.append(style);
    await came;
  }, wide);

const changes: Change[] = [
  { name: 'the window is made narrower', to: { width: 1000 }, make: (page) => page.setViewportSize({ width: 1000, height: HEIGHT }) },
  { name: 'the window is made wider', from: { width: 1000 }, to: {}, make: (page) => page.setViewportSize({ width: 1440, height: HEIGHT }) },
  { name: 'the reader’s text is made larger', to: { text: 200 }, make: (page) => page.evaluate(() => void (document.documentElement.style.fontSize = '200%')) },
  // As the older pages do for Deputy's panel; one of tiles keeps its width under it.
  { name: 'a panel takes room beside them', to: { story: 'names/beside' }, make: (page) => page.getByRole('button', { name: /Room beside|مساحة جانبية/ }).click() },
];

async function main() {
  const asked = process.argv.slice(2);
  const sheet = await buildSheet();
  const browser: Browser = await chromium.launch(steady);
  const faults: string[] = [];
  let count = 0;
  const as = (lang: View['lang'], { story = STORY, width = 1440, text = 100 }: Partial<Open>) => openStory(browser, sheet, { story, lang, look: 'light', text, width, height: HEIGHT, still: true, sharp: false, touch: false });
  /** What is wrong once the names have had their time, or nothing. */
  const ends = async (page: Page, should: readonly string[]) => {
    const wrong = async () => {
      const are = await names(page);
      const i = should.findIndex((name, at) => name !== are[at]);
      return i < 0 && are.length === should.length ? null : `"${are[i] ?? ''}" stands where a page opened so has "${should[i] ?? ''}"`;
    };
    const until = Date.now() + ENDS_WITHIN;
    let now = await wrong();
    while (now && Date.now() < until) {
      await page.waitForTimeout(250);
      now = await wrong();
    }
    return now;
  };
  const check = async (name: string, lang: View['lang'], run: () => Promise<string | null>) => {
    if (!asked.every((word) => name.includes(word))) return;
    count += 1;
    const wrong = await run().catch((error: Error) => error.message.split('\n')[0]!);
    if (wrong) faults.push(`${name} (${lang}): ${wrong}`);
  };
  try {
    for (const lang of ['en', 'ar'] as const) {
      for (const { name, from = {}, to, make } of changes)
        await check(name, lang, async () => {
          const [page, fresh] = [await as(lang, from), await as(lang, { ...from, ...to, ...(from.width && !to.width ? { width: 1440 } : {}) })];
          const [before, should] = [await names(page), await names(fresh)];
          await fresh.close();
          if (before.join('\n') === should.join('\n')) return 'every name stands as before, so nothing is checked';
          await make(page);
          await atRest(page);
          const wrong = await ends(page, should);
          await page.close();
          return wrong;
        });
      await check('its letters come after the first picture', lang, async () => {
        const page = await as(lang, {});
        const should = await names(page);
        await letters(page, 140);
        await atRest(page);
        // Drawn in other letters its names are cut elsewhere, and as before once its own are there.
        if ((await ends(page, should)) === null) return 'the names stand in wider letters as in their own';
        await letters(page, 100);
        const wrong = await ends(page, should);
        await page.close();
        return wrong;
      });
    }
  } finally {
    await browser.close();
  }
  for (const fault of faults) console.log(fault);
  console.log(faults.length ? `${faults.length} of ${count} checks of names fail.` : `All ${count} checks of names pass.`);
  if (faults.length || count === 0) process.exitCode = 1;
}

await main();
