/**
 * Works the frame and the parts by keyboard, in both languages, as a person without a pointer does.
 *
 *   node sheet/keys.ts                 every check
 *   node sheet/keys.ts space           those whose name holds the word
 *
 * What a press takes away must leave the keyboard on what took its place, Space must do what Enter does wherever a
 * button, a choice or a menu's row is pressed, and what changes must be told. The run fails where any of it is not so.
 */
import { chromium, type Browser, type Page } from '@playwright/test';
import { buildSheet } from './build.ts';
import type { View } from './options.ts';
import { openStory, steady } from './picture.ts';

type Lang = View['lang'];
interface Check {
  name: string;
  story: string;
  width: number;
  /** What is wrong, in words; nothing where all is well. */
  run: (page: Page, lang: Lang) => Promise<string | null>;
}

const HEIGHT = 900;
const pick = (lang: Lang, en: string, ar: string) => (lang === 'ar' ? ar : en);

/** What has the keyboard: its name, its role, and whether it stands within a part of the page. */
const focused = (page: Page) =>
  page.evaluate(() => {
    const on = document.activeElement as HTMLElement;
    return { tag: on.tagName, id: on.id, role: on.getAttribute('role') ?? '', name: (on.getAttribute('aria-label') ?? on.textContent ?? '').trim(), keys: on.getAttribute('aria-keyshortcuts') ?? '', href: on.getAttribute('href') ?? '' };
  });

/** How far down the window the thing with the keyboard stands. */
const standsAt = (page: Page) => page.evaluate(() => (document.activeElement === document.body ? null : document.activeElement!.getBoundingClientRect().top));

/** Everything the page's live lines said while it was worked. */
const listen = (page: Page) =>
  page.evaluate(() => {
    const said: string[] = [];
    (window as unknown as { heard: string[] }).heard = said;
    new MutationObserver(() => {
      for (const line of document.querySelectorAll('[aria-live="polite"], [role="status"]')) if (line.textContent && said.at(-1) !== line.textContent) said.push(line.textContent);
    }).observe(document.body, { subtree: true, childList: true, characterData: true });
  });
const heard = (page: Page) => page.evaluate(() => (window as unknown as { heard: string[] }).heard.join(' | '));

const FOLD = '[aria-keyshortcuts*="Backslash"]';

/** Space on something that is chosen: it must be chosen, and stay where it is in the window. */
async function spaceOn(page: Page, what: string, chosen: string): Promise<string | null> {
  const one = page.locator(what).first();
  await one.focus();
  const before = await standsAt(page);
  await page.keyboard.press('Space');
  await page.waitForTimeout(150);
  const after = await standsAt(page);
  if (before !== null && after !== null && Math.abs(after - before) > 1 && (await one.count())) return `Space scrolled the page by ${before - after}`;
  return (await page.locator(chosen).count()) > 0 ? null : 'Space did nothing';
}

const checks: Check[] = [
  ...[1440, 390].flatMap((width): Check[] =>
    (['Enter'] as const).map((key) => ({
      name: `skip to content, ${key} at ${width}`,
      story: 'frame/today',
      width,
      run: async (page) => {
        await page.keyboard.press('Tab');
        const first = await focused(page);
        if (first.href !== '#main') return `the first stop is "${first.name}"`;
        await page.keyboard.press(key);
        await page.waitForTimeout(100);
        const on = await focused(page);
        return on.id === 'main' ? null : `the keyboard is on ${on.tag} "${on.name}"`;
      },
    })),
  ),
  {
    name: 'fold: a press on its button leaves the keyboard on the button in its place, and back',
    story: 'frame/today',
    width: 1440,
    run: async (page) => {
      for (const time of ['folding', 'unfolding']) {
        await page.locator(FOLD).focus();
        await page.keyboard.press('Enter');
        await page.waitForTimeout(150);
        const on = await focused(page);
        if (!on.keys.includes('Backslash')) return `after ${time} the keyboard is on ${on.tag} "${on.name}"`;
      }
      return null;
    },
  },
  {
    name: 'fold: its keys leave the keyboard on the same place in the other bar',
    story: 'frame/today',
    width: 1440,
    run: async (page) => {
      for (const time of ['folding', 'unfolding']) {
        await page.locator('nav a[href="/plan"], [role=navigation] a[href="/plan"]').first().focus();
        await page.keyboard.press('Control+\\');
        await page.waitForTimeout(150);
        const on = await focused(page);
        if (on.href !== '/plan') return `after ${time} the keyboard is on ${on.tag} "${on.name}"`;
      }
      return null;
    },
  },
  {
    name: 'fold: from a page the rail has no name for, the keyboard comes to its space',
    story: 'frame/plan',
    width: 1440,
    run: async (page) => {
      await page.locator('[role=navigation] a[href="/plan/budget"]').focus();
      await page.keyboard.press('Control+\\');
      await page.waitForTimeout(150);
      const on = await focused(page);
      return on.href === '/plan' ? null : `the keyboard is on ${on.tag} "${on.name}"`;
    },
  },
  { name: 'space: a choice', story: 'parts/judging', width: 390, run: (page) => spaceOn(page, '[role=radio][aria-checked=false]', '[role=radio][aria-checked=true]:focus') },
  { name: 'space: a change to try', story: 'slip/change', width: 390, run: (page) => spaceOn(page, '[role=radio][aria-checked=false]', '[role=radio][aria-checked=true]:focus') },
  { name: 'space: finished projects', story: 'frame/projects', width: 1440, run: (page) => spaceOn(page, '[role=menuitem][aria-expanded=false]', '[role=menuitem][aria-expanded=true]:focus') },
  { name: 'space: a menu’s row, which closes it', story: 'frame/projects', width: 1440, run: (page) => spaceOn(page, '[role=menuitemradio][aria-checked=false]', 'body:not(:has([role=menu]))') },
  {
    name: 'space: the kit’s own menu',
    story: 'parts/fields',
    width: 1440,
    run: async (page) => {
      await page.locator('[aria-haspopup=menu]').first().focus();
      await page.keyboard.press('Space');
      await page.waitForTimeout(200);
      if (!(await page.locator('[role=menu]').count())) return 'its button didn’t open it';
      return spaceOn(page, '[role^=menuitem]', 'body:not(:has([role=menu]))');
    },
  },
  {
    name: 'space: a menu where many can be on stays open for the next, with the keyboard on the one pressed',
    story: 'p3-register/log',
    width: 1440,
    run: async (page, lang) => {
      const button = page.getByRole('button', { name: pick(lang, 'Columns', 'الأعمدة'), exact: true });
      await button.focus();
      await page.keyboard.press('Space');
      await page.waitForTimeout(200);
      const off = page.locator('[role=menuitemcheckbox][aria-checked=false]');
      const first = (await off.first().textContent()) ?? '';
      const was = await off.count();
      await off.first().focus();
      await page.keyboard.press('Space');
      await page.waitForTimeout(200);
      const on = await focused(page);
      if (on.role !== 'menuitemcheckbox' || on.name !== first) return `the keyboard is on ${on.tag} "${on.name}"`;
      if ((await off.count()) !== was - 1) return 'it isn’t on';
      await page.keyboard.press('Escape');
      await page.waitForTimeout(200);
      return (await button.evaluate((el) => el === document.activeElement)) ? null : 'Escape didn’t give the keyboard back to its button';
    },
  },
  {
    name: 'many projects: the field to find one stands beside the menu, not in it, and Down goes on into it',
    story: 'frame/projects-many',
    width: 1440,
    run: async (page) => {
      if (await page.locator('[role=menu] input, [role=menu] [role=status]').count()) return 'the field or what it says stands in the menu';
      const first = await focused(page);
      if (first.tag !== 'INPUT') return `the keyboard starts on ${first.tag} "${first.name}"`;
      await page.keyboard.press('ArrowDown');
      const on = await focused(page);
      return on.role.startsWith('menuitem') ? null : `Down went to ${on.tag} "${on.name}"`;
    },
  },
  {
    name: 'open list: opening a record tells its heading',
    story: 'parts/openlist',
    width: 1440,
    run: async (page) => {
      await listen(page);
      const row = page.locator('[role=listitem] [role=button]').nth(1);
      await row.focus();
      await page.keyboard.press('Enter');
      await page.waitForTimeout(400);
      const heading = (await page.locator('[role=heading]').allTextContents()).find((words) => words.length > 0 && !!words && words !== '');
      const controls = await page.evaluate(() => document.getElementById(document.activeElement?.getAttribute('aria-controls') ?? '')?.querySelector('[role=heading]')?.textContent ?? null);
      if (!controls) return `the row doesn’t say which part of the page it opens (${heading})`;
      const told = await heard(page);
      return told.includes(controls) ? null : `nothing was told of "${controls}": ${told || 'silence'}`;
    },
  },
  {
    name: 'search: what an answer says is told, and none of its buttons',
    story: 'frame/search-answer',
    width: 1440,
    run: async (page, lang) => {
      const live = await page.evaluate(() => [...document.querySelectorAll('[aria-live="polite"], [role=status]')].map((el) => el.textContent ?? '').join(' | '));
      return live.includes(pick(lang, 'Helpful', 'إجابة مفيدة')) ? `a live line holds its buttons: ${live}` : null;
    },
  },
];

async function main() {
  const asked = process.argv.slice(2);
  const sheet = await buildSheet();
  const browser: Browser = await chromium.launch(steady);
  const faults: string[] = [];
  let count = 0;
  try {
    for (const check of checks.filter(({ name }) => asked.every((word) => name.includes(word)))) {
      for (const lang of ['en', 'ar'] as const) {
        count += 1;
        const page = await openStory(browser, sheet, { story: check.story, lang, look: 'light', text: 100, width: check.width, height: HEIGHT, still: true, sharp: false });
        page.setDefaultTimeout(5000);
        const wrong = await check.run(page, lang).catch((error: Error) => error.message.split('\n')[0]!);
        if (wrong) faults.push(`${check.name} (${lang}): ${wrong}`);
        await page.close();
      }
    }
  } finally {
    await browser.close();
  }
  for (const fault of faults) console.log(fault);
  console.log(faults.length ? `${faults.length} of ${count} checks by keyboard fail.` : `All ${count} checks by keyboard pass.`);
  if (faults.length || count === 0) process.exitCode = 1;
}

await main();
