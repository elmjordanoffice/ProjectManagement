/**
 * Works the frame and the parts by keyboard, in both languages, as a person without a pointer does, and finds a page's
 * first action on a phone whose browser takes the most of its window.
 *
 *   node sheet/keys.ts                 every check
 *   node sheet/keys.ts space           those whose name holds the word
 *   node sheet/keys.ts first           the first action of every page of tiles
 *   node sheet/keys.ts pressed         Enter and Space on what each story has to press
 *   node sheet/keys.ts pressed p2-     the same, in the stories whose name holds the word
 *
 * What a press takes away must leave the keyboard on what took its place, Space must do what Enter does wherever a
 * button, a choice or a menu's row is pressed, and what changes must be told. The run fails where any of it is not so.
 */
import { chromium, type Browser, type Page } from '@playwright/test';
import { buildSheet } from './build.ts';
import type { View } from './options.ts';
import { openStory, steady, storyNames } from './picture.ts';

type Lang = View['lang'];
interface Check {
  name: string;
  story: string;
  width: number;
  /** The window's height, where it isn't the usual one. */
  height?: number;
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

/** Words as they were written, without the marks that keep a name in one piece. */
const asWritten = (words: string) => words.replaceAll('\u00a0', ' ').replaceAll('\u2060', '');

/** The stories that are a whole page of tiles, each with its lead tile. A page made of tiles adds its own. */
const TILE_PAGES = [
  ...['look-today/page', 'look-today/long', 'p4-reports/waiting', 'p4-reports/next', 'p4-reports/late', 'p4-contract/points', 'p4-contract/asks', 'p4-facts/toCheck'],
  ...['p4-documents/missing', 'p4-documents/found', 'p4-plans/drafts', 'p4-plans/ready', 'p4-knowledge/offered', 'p4-archive/one'],
];
/** What Safari leaves of the window on a phone of today, and on the smallest one still in use. */
const SAFARI = [
  { width: 390, height: 664 },
  { width: 375, height: 553 },
] as const;

/** The orange action of the page, as far as it can be seen: under the bar at the head, and over the one at the foot. */
async function firstAction(page: Page): Promise<string | null> {
  const found = await page.evaluate(() => {
    const seen = (el: Element) => el.getBoundingClientRect();
    const orange = [...document.querySelectorAll('main [role=button], main [role=link], [role=main] [role=button], [role=main] [role=link]')].find((el) => getComputedStyle(el).backgroundColor === 'rgb(255, 95, 26)');
    const tabs = document.querySelector('[role=navigation]');
    if (!orange || !tabs) return null;
    const at = seen(orange);
    // What a finger would press at its four ends and its middle: the action itself, and nothing that lies over it.
    const points = [
      [at.left + at.height / 2, at.top + 2],
      [at.right - at.height / 2, at.top + 2],
      [at.left + at.width / 2, at.top + at.height / 2],
      [at.left + at.height / 2, at.bottom - 2],
      [at.right - at.height / 2, at.bottom - 2],
    ];
    return { bottom: at.bottom, tabs: seen(tabs).top, whole: points.every(([x, y]) => orange.contains(document.elementFromPoint(x!, y!))) };
  });
  if (!found) return 'the page has no orange action, or the window no tab bar';
  if (found.bottom > found.tabs) return `the action ends at ${Math.round(found.bottom)}, and the tab bar starts at ${Math.round(found.tabs)}`;
  return found.whole ? null : 'something lies over the action';
}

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
  ...TILE_PAGES.flatMap((story) => SAFARI.map(({ width, height }): Check => ({ name: `first action: whole above the tab bar on ${story} at ${width} by ${height}`, story, width, height, run: firstAction }))),
  {
    name: 'stack: an answer leads on to the next question, and the last one to what says there are none',
    story: 'look-parts/stacks',
    width: 390,
    run: async (page, lang) => {
      const questions = [
        pick(lang, 'Which of the two dates holds?', 'أي الموعدين هو المعتمد؟'),
        pick(lang, 'Where is Annex A?', 'أين الملحق أ؟'),
        pick(lang, 'Who reviews a delivery for the client?', 'من يراجع التسليم لدى العميل؟'),
        pick(lang, 'Every question has its answer.', 'لكل سؤال جوابه.'),
      ];
      await page.getByRole('button', { name: pick(lang, 'Yes, we have it', 'نعم، تمّ ذلك') }).first().focus();
      for (const [i, next] of questions.entries()) {
        await page.keyboard.press('Enter');
        await page.waitForTimeout(150);
        const on = await focused(page);
        if (asWritten(on.name) !== next) return `after answer ${i + 1} the keyboard is on ${on.tag} "${on.name}"`;
        await page.keyboard.press('Tab');
      }
      return null;
    },
  },
  {
    name: 'stack: a card behind comes to the front with the keyboard on its question, and the front one goes to the back',
    story: 'look-parts/stacks',
    width: 1440,
    run: async (page, lang) => {
      const annex = pick(lang, 'Where is Annex A?', 'أين الملحق أ؟');
      await page.getByRole('button', { name: annex }).focus();
      await page.keyboard.press('Space');
      await page.waitForTimeout(150);
      const on = await focused(page);
      if (asWritten(on.name) !== annex || on.role !== 'heading') return `the keyboard is on ${on.tag} "${on.name}"`;
      const behind = await page.getByRole('button', { name: pick(lang, 'Show it first', 'عرضه أولًا') }).allTextContents();
      return behind[0]?.includes('Bayan Hosting') ? null : `the furthest card is "${behind[0]}"`;
    },
  },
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
  ...[900, 720, 560].map(
    (height): Check => ({
      name: `sidebar: in a window ${height} high, the person, Deputy and the page they are on are all in view`,
      story: 'frame/plan',
      width: 1440,
      height,
      run: (page) =>
        page.evaluate(() => {
          const bar = document.querySelector('[role=navigation]');
          const pages = bar && [...bar.querySelectorAll('*')].find((e) => getComputedStyle(e).overflowY === 'auto');
          const on = bar?.querySelector('[aria-current]');
          const foot = bar ? [...bar.querySelectorAll('[aria-expanded]')].slice(-2) : [];
          if (!bar || !pages || !on || foot.length < 2) return 'the sidebar has no pages, no current page or no foot';
          const within = (part: Element, whole: Element) => part.getBoundingClientRect().top >= whole.getBoundingClientRect().top && part.getBoundingClientRect().bottom <= whole.getBoundingClientRect().bottom;
          if (!within(on, pages)) return 'the page they are on is scrolled away';
          return foot.every((part) => within(part, bar) && !pages.contains(part)) ? null : 'the foot is cut off or scrolls away';
        }),
    }),
  ),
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
    name: 'knowledge: its field keeps the keyboard while the page becomes what was found, and when it is emptied',
    story: 'p4-knowledge/offered',
    width: 1440,
    run: async (page) => {
      const field = page.getByRole('searchbox').or(page.getByRole('main').getByRole('textbox')).first();
      await field.click();
      const before = await focused(page);
      await page.keyboard.type('hosting', { delay: 20 });
      await page.waitForTimeout(400);
      const found = await focused(page);
      if (found.tag !== 'INPUT') return `while it looks, the keyboard is on ${found.tag} "${found.name}"`;
      if ((await page.locator('h1, [role=heading][aria-level="1"]').count()) !== 1) return 'what was found has no heading of its own';
      const top = await standsAt(page);
      if (top === null || top < 0 || top > HEIGHT) return `the field stands at ${top}`;
      for (let i = 0; i < 'hosting'.length; i++) await page.keyboard.press('Backspace');
      await page.waitForTimeout(400);
      const after = await focused(page);
      return after.tag === 'INPUT' && after.name === before.name ? null : `once emptied, the keyboard is on ${after.tag} "${after.name}"`;
    },
  },
  {
    name: 'contract: each date that is answered brings the next one and puts the keyboard on its title, and the last says what was kept',
    story: 'p4-contract/noReader',
    width: 1440,
    run: async (page, lang) => {
      await listen(page);
      await page.getByRole('button', { name: pick(lang, 'Go through the dates', 'مراجعة المواعيد') }).click();
      const panel = page.getByRole('dialog');
      const title = () => panel.locator('h1, h2, [role=heading]').first().textContent();
      await panel.getByRole('radio', { name: pick(lang, 'A milestone', 'مَعلَم') }).click();
      const seen = new Set<string>();
      for (let i = 0; i < 10; i++) {
        const now = asWritten((await title()) ?? '');
        if (seen.has(now)) return `"${now}" was asked twice`;
        seen.add(now);
        await panel.getByRole('button', { name: i ? pick(lang, 'Not one of ours', 'لا يخص المشروع') : pick(lang, 'Keep this date', 'الاحتفاظ بهذا الموعد') }).click();
        if (i < 9) await page.waitForFunction((was) => !document.querySelector('[role=dialog]')?.textContent?.includes(was), pick(lang, `Date ${i + 1} of 10`, `الموعد ${i + 1} من 10`), { timeout: 3000 });
        const on = await focused(page);
        if (i < 9 && !(await panel.evaluate((el) => el.contains(document.activeElement)))) return `after the date ${i + 1} the keyboard is outside, on ${on.tag} "${on.name}"`;
      }
      await panel.waitFor({ state: 'detached', timeout: 3000 });
      const told = await heard(page);
      return told.includes(pick(lang, '1 date kept', 'حُفظ موعد واحد')) ? null : `what was kept isn’t told: ${told || 'silence'}`;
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

/**
 * What is pressed and is no button or link of the browser's own. The browser makes a click of a key on those two; on these the
 * app hears the key itself, Enter in one way and Space in another.
 */
const PRESSED = ['menuitem', 'menuitemradio', 'menuitemcheckbox', 'radio', 'checkbox', 'switch', 'tab', 'option'];

/** The first of each kind that the keyboard can stand on, one that isn't chosen yet where there is one; `null` finds out which kinds there are. */
const stand = (page: Page, kind: string | null) =>
  page.evaluate(
    ({ kind, roles }) => {
      const free = [...document.querySelectorAll<HTMLElement>('[role][tabindex], a[role]')].filter((el) => roles.includes(el.getAttribute('role')!) && el.getAttribute('aria-disabled') !== 'true' && !el.closest('[inert]') && el.getClientRects().length > 0);
      const called = (el: HTMLElement) => `${el.getAttribute('role')}${el.tagName === 'A' ? ' that is a link' : ''}`;
      if (kind === null) return [...new Set(free.map(called))];
      const own = free.filter((el) => called(el) === kind);
      const one = own.find((el) => (el.getAttribute('aria-checked') ?? el.getAttribute('aria-selected')) === 'false') ?? own[0];
      one?.focus();
      return one && document.activeElement === one ? [kind] : [];
    },
    { kind, roles: PRESSED },
  );

/** All that a press can change: what is there, what is chosen or open, where the keyboard is, and where it led. */
const seen = (page: Page) =>
  page.evaluate(() => {
    const says = (el: Element) => ['role', 'aria-label', 'aria-checked', 'aria-selected', 'aria-expanded', 'aria-pressed', 'aria-current'].map((name) => el.getAttribute(name) ?? '').join(' ');
    const there = [...document.querySelectorAll('[role]')].filter((el) => !el.closest('[data-leaving]'));
    return [document.documentElement.dataset.went ?? '', document.activeElement ? says(document.activeElement) : '', document.body.innerText, ...there.map(says)].join('\n');
  });

/** Enter and Space on one of each kind in a story, each on a page nothing was done to yet: they do the same, and neither breaks. */
async function pressedIn(open: () => Promise<Page>, does: Set<string>, holds: Set<string>, wait = 400): Promise<string[]> {
  const faults: string[] = [];
  const broke: string[] = [];
  const fresh = async () => {
    const page = await open();
    page.setDefaultTimeout(5000);
    page.on('pageerror', (error) => broke.push(error.message));
    return page;
  };
  let page = await fresh();
  try {
    for (const kind of await stand(page, null)) {
      const after: string[] = [];
      for (const key of ['Enter', 'Space']) {
        if (!(await stand(page, kind)).length) continue;
        holds.add(kind);
        const before = await seen(page);
        await page.keyboard.press(key);
        await page.waitForTimeout(wait);
        const now = await seen(page);
        after.push(now);
        if (now !== before) does.add(`${key} on a ${kind}`);
        if (broke.length) faults.push(`${key} on a ${kind}: ${broke[0]}`);
        // Where the press led nowhere, the page is as it was.
        if (now === before && !broke.length) continue;
        broke.length = 0;
        await page.close();
        page = await fresh();
      }
      if (after.length === 2 && after[0] !== after[1] && !faults.length) faults.push(`Enter and Space on a ${kind} do two things`);
    }
  } finally {
    await page.close();
  }
  return faults;
}

/** So many pages at once. */
const AT_ONCE = 4;

async function main() {
  const asked = process.argv.slice(2);
  const sheet = await buildSheet();
  const browser: Browser = await chromium.launch(steady);
  let count = 0;
  let failed = 0;
  /** One check, with all that is wrong in it. */
  const done = (wrong: string[]) => {
    count += 1;
    if (wrong.length) failed += 1;
    for (const fault of wrong) console.log(fault);
  };
  try {
    for (const check of checks.filter(({ name }) => asked.every((word) => name.includes(word)))) {
      for (const lang of ['en', 'ar'] as const) {
        const page = await openStory(browser, sheet, { story: check.story, lang, look: 'light', text: 100, width: check.width, height: check.height ?? HEIGHT, still: true, sharp: false });
        page.setDefaultTimeout(5000);
        const wrong = await check.run(page, lang).catch((error: Error) => error.message.split('\n')[0]!);
        done(wrong ? [`${check.name} (${lang}): ${wrong}`] : []);
        await page.close();
      }
    }
    if (!asked.length || asked[0] === 'pressed') {
      const names = (await storyNames(browser, sheet)).filter((name) => asked.slice(1).every((word) => name.includes(word)));
      const does = new Set<string>();
      const holds = new Set<string>();
      const slow: string[] = [];
      const all = names.flatMap((story) => [1440, 390].map((width) => ({ story, width })));
      const next = async () => {
        for (let one = all.shift(); one; one = all.shift()) {
          const { story, width } = one;
          const open = () => openStory(browser, sheet, { story, lang: 'en', look: 'light', text: 100, width, height: HEIGHT, still: true, sharp: false });
          const press = (wait?: number) => pressedIn(open, does, holds, wait).catch((error: Error) => [error.message.split('\n')[0]!]);
          // On a busy machine one of the two can be slow to show, so what is wrong is tried once more with more time.
          const first = await press();
          const wrong = first.length ? await press(2500) : [];
          if (first.length && !wrong.length) slow.push(`${story} at ${width}: ${first[0]}`);
          done(wrong.map((words) => `pressed: ${story} at ${width}: ${words}`));
        }
      };
      await Promise.all(Array.from({ length: AT_ONCE }, next));
      // Said on its own, so that a page that is slow to answer a key is seen.
      if (slow.length) console.log(`${slow.length} of ${names.length * 2} needed a second try with more time:\n${slow.map((one) => `  ${one}`).join('\n')}`);
      // In many stories a press leads nowhere, so for each kind there has to be one where it is seen to do something.
      if (asked.length < 2) for (const kind of holds) for (const key of ['Enter', 'Space']) done(does.has(`${key} on a ${kind}`) ? [] : [`pressed: ${key} on a ${kind} does nothing in any story`]);
    }
  } finally {
    await browser.close();
  }
  console.log(failed ? `${failed} of ${count} checks by keyboard fail.` : `All ${count} checks by keyboard pass.`);
  if (failed || count === 0) process.exitCode = 1;
}

await main();
