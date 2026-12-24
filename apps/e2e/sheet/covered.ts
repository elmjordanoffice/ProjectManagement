/**
 * Holds that what can be pressed answers where it is drawn, for a pointer or a finger: keys and a reader's own list find a
 * button wherever it lies, so nothing else says that another one lies over it.
 *
 *   node sheet/covered.ts                    every story, on a desktop and a phone
 *   node sheet/covered.ts p2-sprint chain    only the stories with one of these in their names
 *   node sheet/covered.ts --part=1/4         one part of them, for machines that share it
 *
 * Two faults are named: a button or link with something else at its middle, pressed itself or not, and one whose cover, by which
 * a whole row or card is pressed, reaches past that row. Where a panel is open only what is in the panel is asked.
 */
import { chromium, type Browser, type Page } from '@playwright/test';
import { buildSheet } from './build.ts';
import { shareOf } from './part.ts';
import { atRest, openStory, steady, storyNames } from './picture.ts';

const AT_ONCE = 3;
const WIDTHS = [1440, 390] as const;

const faultsOf = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const PRESSED = 'a[href], button, [role="button"], [role="link"], [role="menuitem"], [role="menuitemradio"], [role="radio"], [role="tab"]';
    const said = (el: Element) => (el.getAttribute('aria-label') ?? el.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 60);
    const within = [...document.querySelectorAll('[role="dialog"], [role="menu"]')].at(-1) ?? document;
    const faults = new Set<string>();
    for (const el of within.querySelectorAll<HTMLElement>(PRESSED)) {
      if (el.closest('[inert]') || el.matches(':disabled, [aria-disabled="true"]') || el.getClientRects().length === 0) continue;
      const row = el.closest('[role="listitem"], [role="row"], li')?.getBoundingClientRect();
      const past = row && [...el.querySelectorAll('*')].some((part) => {
        const cover = part.getBoundingClientRect();
        return getComputedStyle(part).position === 'absolute' && (cover.height > row.height + 24 || cover.width > row.width + 24);
      });
      if (past) faults.add(`the cover of "${said(el)}" reaches past its row`);
      el.scrollIntoView({ block: 'center', inline: 'center' });
      const { x, y, width, height } = el.getBoundingClientRect();
      const at = document.elementFromPoint(x + width / 2, y + height / 2);
      const over = at?.closest(PRESSED);
      if (!at || el.contains(at) || over?.contains(el)) continue;
      faults.add(`"${said(over ?? at)}"${over ? '' : ', which is not pressed itself,'} lies over "${said(el)}"`);
    }
    return [...faults];
  });

async function main() {
  const { named: asked, mine } = shareOf(process.argv.slice(2));
  const sheet = await buildSheet();
  const browser: Browser = await chromium.launch(steady);
  const said: string[] = [];
  let count = 0;
  try {
    const stories = (await storyNames(browser, sheet)).filter((story) => !asked.length || asked.some((part) => story.includes(part))).filter((_, at) => mine(at));
    const jobs = stories.flatMap((story) => WIDTHS.map((width) => ({ story, width })));
    await Promise.all(
      Array.from({ length: AT_ONCE }, async () => {
        for (let job = jobs.shift(); job; job = jobs.shift()) {
          const page = await openStory(browser, sheet, { ...job, lang: 'en', look: 'light', text: 100, height: 900, still: true, sharp: false, touch: job.width === 390 });
          await atRest(page);
          for (const fault of await faultsOf(page)) said.push(`${job.story} at ${job.width}: ${fault}`);
          count += 1;
          await page.context().close();
        }
      }),
    );
  } finally {
    await browser.close();
  }
  for (const fault of said) console.log(fault);
  console.log(said.length ? `${said.length} of what can be pressed is covered.` : `In ${count} pictures everything that can be pressed answers where it is drawn.`);
  if (said.length || count === 0) process.exitCode = 1;
}

await main();
