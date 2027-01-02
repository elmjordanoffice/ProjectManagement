/**
 * Works the frame and the parts by keyboard, in both languages, as a person without a pointer does, and finds a page's
 * first action on a phone whose browser takes the most of its window.
 *
 *   node sheet/keys.ts                 every check
 *   node sheet/keys.ts space           those whose name holds the word
 *   node sheet/keys.ts first           the first action of every page of tiles
 *   node sheet/keys.ts pressed         Enter and Space on what each story has to press
 *   node sheet/keys.ts pressed p2-     the same, in the stories whose name holds the word
 *   node sheet/keys.ts --part=1/4      one part of it all, for machines that share it
 *
 * What a press takes away must leave the keyboard on what took its place, Space must do what Enter does wherever a
 * button, a choice or a menu's row is pressed, and what changes must be told. The run fails where any of it is not so.
 */
import { chromium, type Browser, type Locator, type Page } from '@playwright/test';
import { buildSheet } from './build.ts';
import { hold } from './held.ts';
import type { View } from './options.ts';
import { shareOf } from './part.ts';
import { washesOf } from './held.ts';
import { openStory, steady, storyNames } from './picture.ts';

type Lang = View['lang'];
interface Check {
  name: string;
  story: string;
  width: number;
  /** The window's height, where it isn't the usual one. */
  height?: number;
  look?: View['look'];
  /** The reader's text size in per cent, where it isn't the usual one. */
  text?: number;
  /** What is wrong, in words; nothing where all is well. */
  run: (page: Page, lang: Lang) => Promise<string | null>;
}

const HEIGHT = 900;
const pick = <T>(lang: Lang, en: T, ar: T): T => (lang === 'ar' ? ar : en);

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

/** Lets the oldest answer that waits (`onceAsked` in served.tsx) through, once there is one: the press before it may still be on its way to the server. */
const answers = async (page: Page) => {
  await page.locator('html[data-held]').waitFor({ state: 'attached' });
  await page.evaluate(() => window.dispatchEvent(new Event('answer')));
};

/** The menu that a key has just opened holds the keyboard and has been on the screen. Until then a key does nothing in it, since nobody can mean it. */
const menuOnScreen = async (page: Page): Promise<void> => {
  await page.waitForFunction(() => document.activeElement?.closest('[role="menu"]'));
  await page.evaluate(() => new Promise<void>((then) => requestAnimationFrame(() => requestAnimationFrame(() => then()))));
};

/** Words as they were written, without the marks that keep a name in one piece. */
const asWritten = (words: string) => words.replaceAll('\u00a0', ' ').replaceAll('\u2060', '');

/** What a cell of a table shows, and what it is heard as: words for the ear alone stand beside the ones that are drawn. */
const holds = async (cell: Locator): Promise<{ drawn: string; heard: string }> => {
  const [drawn, heard] = await cell.evaluate((el) => {
    const ear = el.cloneNode(true) as HTMLElement;
    const hidden = [...ear.querySelectorAll('[aria-hidden=true]')];
    const eye = hidden.map((part) => part.textContent ?? '').join('');
    for (const part of hidden) part.remove();
    return [eye, ear.textContent ?? ''] as const;
  });
  return { drawn: asWritten(drawn).trim(), heard: asWritten(heard).trim() };
};

/** The stories that are a whole page of tiles, each with its lead tile. A page made of tiles adds its own. */
const TILE_PAGES = [
  ...['look-today/page', 'look-today/long'],
  ...['p3-run/late', 'p3-run/long', 'p3-run/member', 'p3-run/sponsor', 'p3-run/unheard', 'p3-run/none'],
  ...['p5-budget/budget', 'p5-budget/many', 'p5-budget/behind', 'p5-budget/none'],
  ...['p5-health/health', 'p5-health/one', 'p5-health/empty'],
  ...['p5-stages/start', 'p5-stages/ready', 'p5-stages/closing', 'p5-stages/lead-mark'],
  ...['p5-benefits/due', 'p5-benefits/drafts', 'p5-benefits/empty', 'p5-benefits/gaps'],
  ...['p5-benefit/due', 'p5-benefit/unset', 'p5-benefit/met'],
  ...['p5-report/trouble', 'p5-report/told', 'p5-report/first', 'p5-report/closing', 'p5-report/sponsor', 'p5-report/client'],
  ...['p5-portfolio/risk', 'p5-portfolio/many', 'p5-portfolio/empty'],
  ...['p5-project/risk', 'p5-project/unmanaged'],
  ...['p4-reports/waiting', 'p4-reports/next', 'p4-reports/late'],
  ...['p4-contract/points', 'p4-contract/asks'],
  ...['p4-facts/toCheck'],
  ...['p4-documents/missing', 'p4-documents/found'],
  ...['p4-plans/drafts', 'p4-plans/ready'],
  ...['p4-knowledge/offered'],
  ...['p4-archive/one'],
  ...['p1-today/trouble', 'p1-today/many', 'p1-today/asides', 'p1-today/new', 'p1-today/contract'],
  ...['p1-mine/late', 'p1-mine/two', 'p1-mine/word', 'p1-mine/standup', 'p1-mine/long'],
  ...['p1-sponsor/decide', 'p1-sponsor/own', 'p1-sponsor/value'],
  ...['p1-all/day', 'p1-all/longer', 'p1-all/team', 'p1-all/sponsor'],
  ...['p1-party/client', 'p1-party/delivery', 'p1-party/late', 'p1-party/said'],
  ...['p1-observer/value'],
  ...['p2-plan/worked', 'p2-plan/noPace', 'p2-plan/day1', 'p2-plan/noContract', 'p2-plan/noGoLive'],
];
/** Pages that stand by themselves some seconds after they were opened. What a key did in them can't be told from that. */
const NEVER_WHOLE = ['p2-plan/slow', 'p2-plan/clientSlow'];
const STAND_LATER = [...NEVER_WHOLE, 'p2-plan/coming'];
/** What Safari leaves of the window on a phone of today, and on the smallest one still in use. */
const SAFARI = [
  { width: 390, height: 664 },
  { width: 375, height: 553 },
] as const;

/** Lets an answer through, and says what is wrong where its words don't follow. */
async function answered(page: Page, words: string): Promise<string | null> {
  const said = async () => asWritten(await heard(page)).replace(/[\u2066-\u2069]/g, '');
  if ((await said()).includes(words)) return `"${words}" is said before the server has answered`;
  await answers(page);
  for (let tries = 0; tries < 50 && !(await said()).includes(words); tries += 1) await page.waitForTimeout(100);
  return (await said()).includes(words) ? null : `"${words}" isn’t said. What is said: ${await said()}`;
}

/** What is uploaded waits on its way until the check lets it through, and then the line breaks. */
const uploadsBreak = (page: Page) =>
  page.evaluate(() => {
    window.fetch = () =>
      new Promise((_, broken) => {
        document.documentElement.toggleAttribute('data-held', true);
        window.addEventListener('answer', () => broken(new TypeError('Failed to fetch')), { once: true });
      });
  });
const noAnswer = (lang: Lang) => pick(lang, 'No answer came back.', 'لم يصل أي رد.');

/** The first button or link that is called something else than the words that stand on it, so that nobody who says those words could press it. */
const misnamed = (page: Page): Promise<string | null> =>
  page.evaluate(() => {
    const plain = (words: string) => words.replace(/[\u2060\u2066-\u2069]/g, '').replace(/[\s\p{P}]+/gu, ' ').trim().toLowerCase();
    for (const el of document.querySelectorAll<HTMLElement>('button[aria-label], a[aria-label], [role="button"][aria-label], [role="link"][aria-label]')) {
      if (el.closest('[inert]') || !el.getClientRects().length) continue;
      const [seen, called] = [plain(el.innerText), plain(el.getAttribute('aria-label')!)];
      if (seen && !called.startsWith(seen)) return `"${el.innerText}" is called "${el.getAttribute('aria-label')}"`;
    }
    return null;
  });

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

/** Presses something that opens a panel as a hand does, which holds the button down for a moment. */
async function pressedUnder(page: Page, what: Locator): Promise<string | null> {
  await what.scrollIntoViewIfNeeded();
  const at = (await what.boundingBox())!;
  await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(120);
  const now = (await what.boundingBox())!;
  await page.mouse.up();
  if (Math.abs(now.y - at.y) > 1) return `it moved by ${Math.round(now.y - at.y)} under the press`;
  return page.getByRole('dialog').waitFor({ timeout: 3000 }).then(
    () => null,
    () => 'the press opened nothing',
  );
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

/** Where in a table the keyboard is: the row's name, or the column of one of its cells; with the first words of the row's name. */
const inTable = (page: Page) =>
  page.evaluate(() => {
    const on = document.activeElement as HTMLElement;
    const row = on.closest('[data-line]');
    const name = (row?.querySelector('[data-row]')?.textContent ?? '').replaceAll('\u00a0', ' ');
    return { at: on.dataset.row ? 'name' : (on.dataset.cell ?? on.tagName.toLowerCase()), row: name.match(/^[A-Z]\d+/)?.[0] ?? name.slice(0, 24), words: (on as HTMLTextAreaElement).value ?? '' };
  });

/** The rows of the Schedule on a phone as they are heard, and one that shows a line it isn't heard with: whoever speaks to their phone says what they read. */
async function phoneRows(page: Page): Promise<{ heard: string[]; wrong: string | null }> {
  const rows = await page.locator('main [role=listitem] [data-row]').evaluateAll((all) =>
    all.map((row) => {
      const plain = (words: string | null) => (words ?? '').replaceAll('\u00a0', ' ').replace(/[\u2060\u2066-\u2069]/g, '').trim();
      const lines = (within: Element) => {
        const texts = document.createTreeWalker(within, NodeFilter.SHOW_TEXT, (node) => (node.parentElement!.closest('[aria-hidden=true]') === within ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT));
        const words: string[] = [];
        while (texts.nextNode()) words.push(plain(texts.currentNode.textContent).replace(/^[,،.·]\s*/, ''));
        return words.filter((one) => /[\p{L}\d]/u.test(one));
      };
      const drawn = row.querySelector(':scope > [aria-hidden=true]');
      const heard = [...row.children].filter((part) => part !== drawn).map((part) => part.textContent);
      return { heard: plain(row.getAttribute('aria-label') ?? heard.join(' ')), shown: drawn ? lines(drawn) : [] };
    }),
  );
  const unsaid = rows.flatMap(({ heard, shown }) => shown.filter((one) => !heard.includes(one)).map((one) => `a row shows "${one}" and is heard as "${heard}"`));
  return { heard: rows.map(({ heard }) => heard), wrong: rows.length ? (unsaid[0] ?? null) : 'no row was found' };
}

const RISKS = 'p3-register/log';
/** Presses keys one after another in a table, and says where the first one that leads somewhere else than expected led. */
async function walks(page: Page, lang: Lang, steps: readonly (readonly [key: string, at: string, row: string])[]): Promise<string | null> {
  for (const [key, at, row] of steps) {
    // The arrows that point across follow the page.
    const turned = lang === 'ar' ? key.replace(/Arrow(Left|Right)/, (_, side) => (side === 'Left' ? 'ArrowRight' : 'ArrowLeft')) : key;
    await page.keyboard.press(turned);
    await page.waitForTimeout(120);
    const now = await inTable(page);
    if (now.at !== at || now.row !== row) return `${turned} led to ${now.at} of ${now.row || 'no row'}, not to ${at} of ${row}`;
  }
  return null;
}
/** Tab from the last thing before the table's rows, so that whatever is a stop in them is found. */
async function intoTable(page: Page): Promise<string | null> {
  const stops = await page.locator('[data-line] a[href], [data-line] button, [data-line] input, [data-line] [tabindex]').evaluateAll((all) => all.filter((el) => (el as HTMLElement).tabIndex >= 0).length);
  await page.locator('[role=table] [role=columnheader] button').last().focus();
  await page.keyboard.press('Tab');
  return stops === 1 ? null : `Tab stops ${stops} times in its rows`;
}

/** How far what stands on the page has slid across it, one figure for each distance: a page that hasn't moved gives [0]. */
const slid = (page: Page) => page.evaluate(() => [...new Set([...document.querySelectorAll('main [data-aside]')].map((el) => Math.round(new DOMMatrixReadOnly(getComputedStyle(el).transform).m41)))]);

/** The stop of the page that has the keyboard: what hides it, if anything does. Nothing once the keyboard has left the page. */
const stopSeen = (page: Page) =>
  page.evaluate(() => {
    const on = document.activeElement!;
    if (!on.closest('main')) return null;
    const rtl = document.documentElement.dir === 'rtl';
    const across = (el: Element) => {
      const box = el.getBoundingClientRect();
      return rtl ? { start: window.innerWidth - box.right, end: window.innerWidth - box.left } : { start: box.left, end: box.right };
    };
    const [bar, panel, stop] = [across(document.querySelector('[role=navigation], nav')!), across(document.querySelector('[role=dialog]')!), across(on)];
    let own = false;
    for (let up = on.parentElement; up && up.tagName !== 'MAIN'; up = up.parentElement) if (up.scrollWidth > up.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(up).overflowX)) own = true;
    // Of what is wider than the room between the two, its first words.
    const end = stop.end - stop.start > panel.start - bar.end - 40 ? stop.start + 100 : stop.end;
    const name = (on.getAttribute('aria-label') ?? on.textContent ?? '').trim().slice(0, 60) || on.tagName;
    return { name, own, hidden: stop.start < bar.end ? 'the bar beside the page' : end > panel.start ? 'the panel' : null };
  });

/**
 * A panel beside a page that stays in use covers the page's end. `opens` are the presses that open it, the last of two a
 * menu's. Opening moves nothing, every stop of the page is seen as the keyboard comes to it, and closing puts the page back.
 */
const besidePanel = (what: string, story: string, ...opens: (readonly [en: string, ar: string])[]): Check[] =>
  [1440, 1920].map((width) => ({
    name: `a panel beside ${what} at ${width}: opening it moves nothing, no stop of the page is hidden from the keyboard, and closing it puts the page back`,
    story,
    width,
    run: async (page, lang) => {
      const main = page.getByRole('main');
      const [first, then] = opens.map((name) => pick(lang, ...name));
      await main.getByRole('button', { name: first }).first().press('Enter');
      if (then) await page.getByRole('menuitem', { name: then }).press('Enter');
      const panel = page.getByRole('dialog');
      await panel.waitFor();
      await page.waitForFunction(() => document.activeElement?.closest('[role=dialog]'));
      const opened = await slid(page);
      if (opened.join() !== '0') return `opening it moved the page by ${opened}`;
      await main.focus();
      const hidden: string[] = [];
      const far = new Set<number>();
      for (let i = 0; i < 400; i++) {
        await page.keyboard.press('Tab');
        const at = await stopSeen(page);
        if (!at) break;
        for (const by of await slid(page)) far.add(by);
        if (at.hidden && !at.own) hidden.push(`"${at.name}" under ${at.hidden}`);
      }
      if (hidden.length) return `${hidden.length} are hidden: ${hidden.slice(0, 4).join(', ')}`;
      // It may move once for the first stop and stand there for all the others, where none of them comes under the bar.
      if (![...far].some((by) => by !== 0)) return 'the page never moved, so nothing was tried';
      await panel.getByRole('button', { name: pick(lang, 'Close', 'إغلاق'), exact: true }).press('Enter');
      await panel.waitFor({ state: 'detached' });
      const closed = await slid(page);
      return closed.join() === '0' ? null : `it is closed and the page still stands ${closed} from its place`;
    },
  }));

/**
 * A colleague changes the same record while a person writes. Their first save is refused and says so, and the second keeps
 * the colleague's change and adds theirs. `writes` is what the person does, `saves` the button, `theirs` what must stand in the end.
 */
const colleague = ({ name, story, writes, saves, ends }: { name: string; story: string; writes: (page: Page, lang: Lang) => Promise<unknown>; saves: readonly [string, string]; ends: (page: Page, lang: Lang) => Promise<string | null> }): Check => ({
  name: `meanwhile: ${name}`,
  story,
  width: 1440,
  run: async (page, lang) => {
    await writes(page, lang);
    const save = page.getByRole('button', { name: pick(lang, ...saves) }).last();
    const told = page.getByRole('alert').filter({ hasText: pick(lang, 'Someone changed', 'غيّر شخص آخر') });
    if (story !== 'p2-planning/goalElsewhere') await save.click();
    await told.waitFor({ timeout: 5000 }).catch(() => undefined);
    if (!(await told.count())) return 'nobody is told that somebody else changed it';
    await save.click();
    for (let tries = 0; tries < 50 && (await page.getByRole('alert').count()); tries += 1) await page.waitForTimeout(100);
    if (await page.getByRole('alert').count()) return `saving again says "${await page.getByRole('alert').first().innerText()}"`;
    return ends(page, lang);
  },
});
/** The refusal goes at the second press, and what was saved stands on the page once the answer has come and the record is read again. */
const stands = (page: Page, words: string) =>
  page.getByText(words).first().waitFor({ timeout: 5000 }).then(
    () => null,
    () => `"${words}" doesn’t stand on the page`,
  );
const goalOf = (page: Page, lang: Lang) => page.getByRole('textbox', { name: pick(lang, 'The goal of Sprint 5', 'هدف الدورة 5') });

const meantime: Check[] = [
  colleague({
    name: 'a release keeps the day a colleague gave it, with the name written here',
    story: 'p2-backlog/releaseElsewhere',
    writes: (page, lang) => page.getByRole('dialog').getByRole('textbox').first().fill(pick(lang, 'Branches', 'الفروع')),
    saves: ['Save', 'حفظ'],
    ends: async (page, lang) => (await stands(page, pick(lang, 'Branches', 'الفروع'))) ?? stands(page, pick(lang, '15 April', '15 أبريل')),
  }),
  colleague({
    name: 'an item keeps the condition a colleague wrote, with the name written here',
    story: 'p2-backlog/itemElsewhere',
    writes: async (page, lang) => {
      await page.getByRole('dialog').getByRole('button', { name: pick(lang, 'Change', 'تغيير') }).first().click();
      await page.getByRole('dialog').getByRole('textbox').first().fill('Choose the nearest branch');
    },
    saves: ['Save', 'حفظ'],
    ends: async (page) => (await stands(page, 'Choose the nearest branch')) ?? stands(page, 'Shows how far each branch is.'),
  }),
  colleague({
    name: 'a column keeps the limit a colleague set, with the names written here',
    story: 'p2-sprint/columnsElsewhere',
    writes: async (page) => {
      const fields = page.getByRole('dialog').getByRole('textbox');
      await fields.nth(0).fill('Ready');
      await fields.nth(2).fill('Being built');
    },
    saves: ['Save', 'حفظ'],
    ends: async (page, lang) => (await stands(page, 'Ready')) ?? (await stands(page, 'Being built')) ?? stands(page, pick(lang, 'of 4', 'من 4')),
  }),
  colleague({
    name: 'a goal written over a colleague’s says theirs first',
    story: 'p2-planning/goalElsewhere',
    writes: async (page, lang) => {
      await goalOf(page, lang).fill('Every branch can hand over a refill.');
      await goalOf(page, lang).press('Enter');
      await page.getByText('Pick up a refill without waiting at the counter.').waitFor({ timeout: 5000 }).catch(() => undefined);
    },
    saves: ['Save', 'حفظ'],
    ends: async (page, lang) => ((await goalOf(page, lang).inputValue()) === 'Every branch can hand over a refill.' ? null : `the goal is "${await goalOf(page, lang).inputValue()}"`),
  }),
  {
    name: 'meanwhile: once what a colleague wrote is taken, the keyboard is on the field that holds it',
    story: 'p2-planning/goalElsewhere',
    width: 1440,
    run: async (page, lang) => {
      await goalOf(page, lang).fill('Every branch can hand over a refill.');
      await goalOf(page, lang).press('Enter');
      await page.getByRole('button', { name: pick(lang, 'Use what stands now', 'اعتماد المحفوظ الآن') }).press('Enter');
      const field = goalOf(page, lang);
      for (let tries = 0; tries < 20 && (await field.inputValue()) !== 'Pick up a refill without waiting at the counter.'; tries += 1) await page.waitForTimeout(50);
      if ((await field.inputValue()) !== 'Pick up a refill without waiting at the counter.') return `the field holds "${await field.inputValue()}"`;
      // The keyboard comes to it once the words are in it.
      const here = () => field.evaluate((el) => el === document.activeElement);
      for (let tries = 0; tries < 20 && !(await here()); tries += 1) await page.waitForTimeout(50);
      return (await here()) ? null : `the keyboard is on "${(await focused(page)).name}"`;
    },
  },
  {
    name: 'meanwhile: a goal written on while its first words are being saved is kept to the last letter',
    story: 'p2-planning/goal',
    width: 1440,
    run: async (page, lang) => {
      const field = goalOf(page, lang);
      await field.fill('Every branch');
      await field.press('Enter');
      await field.focus();
      await page.keyboard.press('End');
      await page.keyboard.type(' can hand over a refill.');
      await field.press('Enter');
      await page.waitForTimeout(800);
      if (await page.getByRole('alert').count()) return `it says "${await page.getByRole('alert').first().innerText()}"`;
      return (await field.inputValue()) === 'Every branch can hand over a refill.' ? null : `the goal is "${await field.inputValue()}"`;
    },
  },
];

/**
 * What was saved stands in its fields as it was written until the page has read it again, however long that takes. `holds` is what the
 * fields say then, and what stood there before must never come back meanwhile; `ends` is what stands once it has been read.
 */
const readAgain = ({ name, story, writes, holds, mine, ends }: { name: string; story: string; writes: (page: Page, lang: Lang) => Promise<unknown>; holds: (page: Page, lang: Lang) => Promise<string>; mine: (lang: Lang) => string; ends: (page: Page, lang: Lang) => Promise<string | null> }): Check => ({
  name: `read again: ${name}`,
  story,
  width: 1440,
  run: async (page, lang) => {
    await writes(page, lang);
    await page.locator('html[data-held]').waitFor({ state: 'attached' });
    for (let looks = 0; looks < 5; looks += 1) {
      const stands = await holds(page, lang);
      if (stands !== mine(lang)) return `saved and not read again yet, it holds "${stands}"`;
      await page.waitForTimeout(100);
    }
    await answers(page);
    return ends(page, lang);
  },
});
const closes = (page: Page) =>
  page.getByRole('dialog').waitFor({ state: 'detached', timeout: 5000 }).then(
    () => null,
    () => 'once it is read, the panel stays open',
  );
const field = (page: Page, lang: Lang, name: readonly [string, string]) => page.getByRole('dialog').getByLabel(pick(lang, ...name), { exact: true });
const presses = (page: Page, lang: Lang, name: readonly [string, string]) => page.getByRole('dialog').getByRole('button', { name: pick(lang, ...name), exact: true }).click();
const COMMENT = ['Write a comment', 'كتابة تعليق'] as const;

const reading: Check[] = [
  readAgain({
    name: 'the days of a report keep the day that was typed until they are read',
    story: 'p4-reports/daysReadSlowly',
    writes: async (page, lang) => {
      await page.getByRole('button', { name: lang === 'ar' ? /^تغيير مواعيد:/ : /^Change the days of:/ }).first().click();
      await field(page, lang, ['The first one', 'أول موعد']).fill(pick(lang, '26 March 2027', '26 مارس 2027'));
      await presses(page, lang, ['Set these days', 'اعتماد هذه المواعيد']);
    },
    holds: (page, lang) => field(page, lang, ['The first one', 'أول موعد']).inputValue(),
    mine: (lang) => pick(lang, '26 March 2027', '26 مارس 2027'),
    ends: closes,
  }),
  readAgain({
    name: 'a meeting that is prepared keeps its name and its day until the list of meetings is read',
    story: 'typed/meetingReadSlowly',
    writes: async (page, lang) => {
      await page.getByRole('button', { name: pick(lang, 'Prepare another meeting', 'التحضير لاجتماع آخر') }).first().click();
      await presses(page, lang, ['The team', 'الفريق']);
      await field(page, lang, ['The day', 'يوم الاجتماع']).fill('24 March 2027');
      await field(page, lang, ['What to call it (optional)', 'اسم للاجتماع (اختياري)']).fill('The rehearsal');
      await presses(page, lang, ['Prepare it', 'تحضير الإحاطة']);
    },
    holds: async (page, lang) => `${await field(page, lang, ['The day', 'يوم الاجتماع']).inputValue()} | ${await field(page, lang, ['What to call it (optional)', 'اسم للاجتماع (اختياري)']).inputValue()}`,
    mine: () => '24 March 2027 | The rehearsal',
    ends: closes,
  }),
  readAgain({
    name: 'a comment stands in its box until it stands among what was said',
    story: 'p2-task/commentReadSlowly',
    writes: async (page, lang) => {
      await field(page, lang, COMMENT).fill('Section 4 is with the hospital.');
      await presses(page, lang, ['Send', 'إرسال']);
    },
    holds: (page, lang) => field(page, lang, COMMENT).inputValue(),
    mine: () => 'Section 4 is with the hospital.',
    ends: async (page, lang) => {
      const said = page.getByRole('list', { name: pick(lang, 'What was said', 'ما قيل') }).getByText('Section 4 is with the hospital.');
      if (await said.waitFor({ timeout: 5000 }).then(() => false, () => true)) return 'once it is read, it doesn’t stand among what was said';
      const left = await field(page, lang, COMMENT).inputValue();
      return left === '' ? null : `once it stands there, its box still holds "${left}"`;
    },
  }),
];

/** Types a day in a ruler, and watches the button after it from the moment the field has gone. */
async function typedDayStays(page: Page, ruler: Locator): Promise<string | null> {
  await ruler.getByRole('button', { name: /Type a date|كتابة موعد/ }).click();
  await ruler.getByRole('textbox').fill('2027-03-30');
  await page.waitForTimeout(700);
  const watched = await ruler.evaluateHandle((group) => {
    const seen: { words: string; at: number; whole: boolean }[] = [];
    const look = () => {
      if (!group.querySelector('input:not([inert] *)')) {
        const button = [...document.querySelectorAll('button')].find((one) => group.compareDocumentPosition(one) === Node.DOCUMENT_POSITION_FOLLOWING && !one.closest('[inert]'));
        if (button) {
          const { x, y, width, height } = button.getBoundingClientRect();
          seen.push({ words: button.innerText, at: Math.round(y), whole: [y + 2, y + height - 2].every((edge) => button.contains(document.elementFromPoint(x + width / 2, edge))) });
        }
      }
      requestAnimationFrame(look);
    };
    look();
    return seen;
  });
  await page.keyboard.press('Enter');
  await page.waitForTimeout(900);
  const seen = await watched.jsonValue();
  const [came] = seen;
  if (!came) return 'the typed day isn’t taken';
  if (!/30/.test(came.words) && !/٣٠/.test(came.words)) return `the button after the ruler says “${came.words}”, not the typed day`;
  if (!came.whole) return `“${came.words}” comes under something, at ${came.at}`;
  const moved = seen.find(({ at }) => Math.abs(at - came.at) > 1);
  return moved ? `“${came.words}” came at ${came.at} and went to ${moved.at}` : null;
}

/** The rows of `p2-schedule/kinds` that today asks something of, with their wash and what is heard of it. The others have none. */
const TODAYS = {
  'Solution design accepted': ['amber', 'Due today', 'الاستحقاق اليوم'],
  'Set up development and test environments': ['blue', 'Under way today', 'قيد التنفيذ اليوم'],
  'Build appointment booking': ['amber', 'Should have started 1 Mar', 'كان بدؤها مقررًا في 1 مارس'],
  'Build test results and prescription renewals': ['blue', 'Starts today', 'تبدأ اليوم'],
  // It is behind the plan as well, and both are heard.
  'Build secure messaging': ['blue', 'Under way today', 'قيد التنفيذ اليوم'],
} as const;
const CHOSEN_ROWS: readonly string[] = ['Build appointment booking', 'Build test results and prescription renewals'];

const checks: Check[] = [
  ...([['kinds', 1440], ['kindsTable', 1440], ['kindsChosen', 1440], ['kinds', 390], ['kindsPhase', 390]] as const).flatMap(([story, width]) =>
    (['light', 'dark'] as const).map(
      (look): Check => ({
        name: `today: each row that today asks something of has its wash from side to side, and says why, in ${story} at ${width}, ${look}`,
        story: `p2-schedule/${story}`,
        width,
        height: 1900,
        look,
        run: async (page, lang) => {
          const rows = await washesOf(page);
          const plain = story === 'kindsChosen' ? CHOSEN_ROWS : [];
          for (const [name, [wash, en, ar]] of Object.entries(TODAYS)) {
            const row = rows[name];
            if (!row) return `"${name}" isn’t there`;
            const due = plain.includes(name) ? null : wash;
            if (row.wash !== due) return `"${name}" has ${row.wash ?? 'no wash'} and not ${due ?? 'the ground of a chosen row'}`;
            // By date a phone says it in the title over them.
            if (!(width === 390 && story === 'kinds') && !row.said.includes(pick(lang, en, ar))) return `"${name}" says "${row.said}"`;
          }
          const others = Object.entries(rows).filter(([name, { wash }]) => !(name in TODAYS) && wash);
          if (others.length) return `these have a wash as well: ${others.map(([name]) => name).join(', ')}`;
          // Late work, work that waits, what is planned and, but on a phone by date, the phases are among them.
          return Object.keys(rows).length < 13 ? `only ${Object.keys(rows).length} rows were read` : null;
        },
      }),
    ),
  ),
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
  // 660 is what a browser leaves of a laptop's screen of 768.
  ...([[1440, 660, 100], [1240, 800, 130], [1440, 900, 150]] as const).map(
    ([width, height, text]): Check => ({
      name: `sidebar: in a window ${height} high at ${text} per cent every place stands while Plan is open, and only its pages scroll`,
      story: 'frame/long-plan',
      width,
      height,
      text,
      run: (page, lang) =>
        page.evaluate(
          ([places, inPlan]) => {
            const bar = document.querySelector('[role=navigation]')!;
            const list = bar.querySelector(`[role=list][aria-label="${inPlan}"]`);
            const room = list?.parentElement?.parentElement;
            if (!list || !room || getComputedStyle(room).overflowY !== 'auto') return 'Plan’s pages have no room of their own';
            if (room.scrollHeight <= room.clientHeight) return 'all of Plan’s pages fit, so nothing was tried';
            /** Whether a press on each corner of a row, inside its round, is a press on that row. */
            const stands = (row: Element) => {
              const { left, right, top, bottom } = row.getBoundingClientRect();
              return [left + 14, right - 14].every((x) => [top + 4, bottom - 4].every((y) => row.contains(document.elementFromPoint(x, y))));
            };
            const rows = [...bar.querySelectorAll('a')].filter((row) => !room.contains(row));
            const names = rows.map((row) => row.textContent);
            if (!places!.every((place) => names.some((name) => name!.includes(place)))) return `only ${names.join(', ')} stand outside Plan’s pages`;
            const hidden = rows.filter((row) => !stands(row));
            if (hidden.length) return `${hidden.map((row) => row.textContent).join(', ')} can’t be seen whole`;
            return stands(list.querySelector('[aria-current]')!) ? null : 'the page they are on is scrolled away';
          },
          [pick(lang, ['Today', 'Plan', 'Run', 'Report', 'Knowledge'], ['اليوم', 'الخطة', 'التنفيذ', 'التقارير', 'المعرفة']), pick(lang, 'Pages in Plan', 'صفحات الخطة')] as const,
        ),
    }),
  ),
  {
    name: 'sidebar: in a window too low for its places all of it scrolls, down to Knowledge',
    story: 'frame/long-plan',
    width: 1440,
    height: 520,
    run: async (page, lang) => {
      const last = page.getByRole('navigation').getByRole('link', { name: pick(lang, 'Knowledge', 'المعرفة') }).first();
      await last.focus();
      await page.waitForTimeout(300);
      return last.evaluate((row) => {
        const { left, top, bottom } = row.getBoundingClientRect();
        return [top + 4, bottom - 4].every((y) => row.contains(document.elementFromPoint(left + 14, y))) ? null : 'Knowledge stays behind the foot';
      });
    },
  },
  {
    name: 'frame: an archived project’s line stays over its page, though the page were higher than its room and its foot were brought into sight',
    story: 'p1-observer/archived',
    width: 1440,
    run: (page) =>
      page.evaluate(() => {
        const line = [...document.querySelectorAll('[role=status]')].find((el) => el.getBoundingClientRect().height && /2027/.test(el.textContent!));
        if (!line) return 'the line isn’t there';
        let room = line.parentElement!;
        while (getComputedStyle(room).overflowY === 'visible') room = room.parentElement!;
        const foot = document.createElement('div');
        foot.style.cssText = `flex: none; height: 1px; margin-top: ${room.clientHeight + 60}px`;
        room.firstElementChild!.append(foot);
        if (foot.getBoundingClientRect().bottom <= room.getBoundingClientRect().bottom) return 'the page is no higher than its room, so nothing was tried';
        const stood = line.getBoundingClientRect().top;
        foot.scrollIntoView();
        const moved = stood - line.getBoundingClientRect().top;
        return moved ? `it has gone ${moved} up` : null;
      }),
  },
  ...['target', 'press'].map((which): Check => ({
    name: `at once: a press in the moment the ${which} changes does what it says now`,
    story: 'base/changes',
    width: 390,
    run: async (page, lang) => {
      const home = pick(lang, 'Go home', 'إلى الرئيسية');
      // Pressed from within the browser as soon as the words stand on the page: no hand is as quick, but a busy phone is as slow.
      await page.evaluate(
        ([id, words]) =>
          new Promise<void>((done) => {
            const control = document.querySelector<HTMLElement>(`[data-testid="changes-${id}"]`)!;
            new MutationObserver((_, watch) => {
              if (!control.textContent?.includes(words!)) return;
              watch.disconnect();
              control.click();
              done();
            }).observe(control, { subtree: true, childList: true, characterData: true });
            window.dispatchEvent(new Event('change-them'));
          }),
        [which, home],
      );
      await page.waitForTimeout(100);
      const did = await page.getByTestId(`did-${which}`).textContent();
      return did === home ? null : `it did "${did}"`;
    },
  })),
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
    name: 'workload: a week that a narrower window no longer shows is closed, the page stays, and each person’s weeks still have one stop',
    story: 'p2-tasks/weeksFit',
    width: 1440,
    run: async (page) => {
      const people = page.locator('[role=group]:has(> [aria-expanded])');
      const [weeks, rows] = [people.first().locator('[aria-expanded]'), await people.count()];
      const open = people.locator('> [aria-expanded=true]');
      const wide = await weeks.count();
      await weeks.first().focus();
      await page.keyboard.press('End');
      await page.keyboard.press('Enter');
      await page.waitForTimeout(300);
      if (!(await open.count())) return 'the last week didn’t open';
      const broke: string[] = [];
      page.on('pageerror', (error) => broke.push(error.message));
      await page.setViewportSize({ width: 1130, height: HEIGHT });
      for (let tries = 0; tries < 50 && (await weeks.count()) >= wide; tries += 1) await page.waitForTimeout(100);
      if (broke.length || (await people.count()) !== rows) return `the page broke: ${broke[0] ?? 'its rows are gone'}`;
      if ((await weeks.count()) >= wide) return `it still shows ${wide} weeks, so nothing was tried`;
      if (await open.count()) return 'a week is still open';
      const stops = await people.evaluateAll((all) => all.map((one) => one.querySelectorAll('[tabindex="0"]').length));
      return stops.every((n) => n === 1) ? null : `the weeks have ${stops.join(', ')} stops`;
    },
  },
  ...meantime,
  ...reading,
  {
    name: 'what if: a change made while the one before it is being kept isn’t lost, and is still to be kept',
    story: 'p2-whatif/slowly',
    width: 1440,
    run: async (page, lang) => {
      const [hand, keep] = [page.getByRole('slider').first(), page.getByRole('button', { name: pick(lang, 'Save it', 'حفظه'), exact: true })];
      const at = () => hand.getAttribute('aria-valuenow');
      const on = pick(lang, 'ArrowRight', 'ArrowLeft');
      await hand.press(on);
      await keep.click();
      const sent = await at();
      await hand.press(on);
      const later = await at();
      if (later === sent) return `the handle doesn’t go on from ${sent}`;
      await listen(page);
      await page.waitForTimeout(2600);
      if (!asWritten(await heard(page))) return 'nothing says that it is kept';
      if ((await at()) !== later) return `it stands at ${await at()} and not at ${later}`;
      return (await keep.isVisible()) ? null : 'it is said to be kept though a part of it isn’t';
    },
  },
  {
    name: 'what if: what a change comes to is told once it is moved with the keys, and nothing before',
    story: 'p2-whatif/overlap',
    width: 1440,
    run: async (page) => {
      await listen(page);
      await page.waitForTimeout(700);
      if (await heard(page)) return `before anything is moved this is heard: ${await heard(page)}`;
      const answer = page.getByRole('main').getByRole('heading', { level: 2 }).first();
      // What stands there, what was heard last and whether it is still being worked out, all in one moment: between two readings the page goes on.
      const now = async () => {
        const [shown, last, busy] = await answer.evaluate((el: HTMLElement) => [el.innerText, (window as unknown as { heard: string[] }).heard.at(-1) ?? '', el.closest('main, [role=main]')!.querySelectorAll('[aria-busy=true]').length] as const);
        return { shown: asWritten(shown).trim(), last: asWritten(last), busy };
      };
      const hand = page.getByRole('slider').first();
      for (const key of ['End', 'Home']) {
        const before = (await now()).shown;
        await hand.press(key);
        let at = await now();
        for (let tries = 0; tries < 100 && (at.busy > 0 || at.shown === before || !at.last.includes(at.shown)); tries += 1) {
          await page.waitForTimeout(100);
          at = await now();
        }
        if (at.shown === before) return `${key} on the handle leaves the page at "${before}"`;
        if (!at.last.includes(at.shown)) return `after ${key} the page says "${at.shown}", and this is heard: ${at.last} (${at.busy} busy)`;
      }
      return null;
    },
  },
  {
    name: 'what if, side by side: the choices are one stop, the arrows choose between them, and each number is heard with what it counts',
    story: 'p2-whatif/side',
    width: 1440,
    run: async (page, lang) => {
      const choices = page.getByRole('main').getByRole('radiogroup').filter({ has: page.getByRole('link') });
      const picks = choices.getByRole('radio');
      const stops = () => choices.locator('[role=radio][tabindex="0"]').count();
      const count = await picks.count();
      if (count < 2) return `there are ${count} choices`;
      if ((await stops()) !== 1) return `${await stops()} of ${count} choices are stops for the keyboard`;
      await choices.locator('[role=radio][tabindex="0"]').focus();
      for (const [key, at] of [['Home', 0], ['ArrowDown', 1], [pick(lang, 'ArrowRight', 'ArrowLeft'), 2 % count], ['End', count - 1], ['ArrowDown', 0]] as const) {
        await page.keyboard.press(key);
        await page.waitForTimeout(150);
        const on = await picks.evaluateAll((all) => all.map((one) => [one.getAttribute('aria-checked') === 'true', one === document.activeElement, one.getAttribute('tabindex') === '0']));
        if (on.some((is, i) => is.some((yes) => yes !== (i === at)))) return `after ${key} the choices are ${JSON.stringify(on)} and not on number ${at + 1}`;
      }
      const said = asWritten(await choices.innerText());
      for (const words of pick(lang, 'contract date|commitment', 'العقد|التزام').split('|')) if (!said.includes(words)) return `"${words}" isn’t heard in the rows: ${said}`;
      return null;
    },
  },
  {
    name: 'a new link: Enter ties nothing while the field is empty, and with a row’s number takes that row, which is marked and told',
    story: 'p2-task/addLink',
    width: 1440,
    run: async (page, lang) => {
      const [takes, field] = [pick(lang, 'Enter adds it', 'يضيفها مفتاح Enter'), page.getByRole('dialog').getByRole('searchbox')];
      const marked = page.getByRole('dialog').getByRole('listitem').filter({ hasText: takes });
      await field.press('Enter');
      await page.waitForTimeout(300);
      if (!(await field.isVisible())) return 'Enter on an empty field tied the first task of the plan';
      if (await marked.count()) return 'a task is marked though nothing is written';
      await listen(page);
      await field.fill('12');
      await marked.first().waitFor({ timeout: 3000 }).catch(() => undefined);
      if ((await marked.count()) !== 1) return `${await marked.count()} tasks are marked`;
      const row = asWritten(await marked.innerText()).split('\n').map((line) => line.trim());
      if (!row.includes('12')) return `Enter would take "${row.join(' ')}"`;
      await page.waitForTimeout(700);
      const [name] = row.filter((line) => line && line !== takes && line !== '12');
      return asWritten(await heard(page)).includes(name!) ? null : `it told "${await heard(page)}" and not "${name}"`;
    },
  },
  ...(['releaseChangeLoading', 'releaseChangeFailed'] as const).map((story): Check => ({
    name: `release: its panel opens at once, though the milestones ${story === 'releaseChangeLoading' ? 'are still on their way' : 'couldn’t be loaded'}, and its name can be written`,
    story: `p2-backlog/${story}`,
    width: 1440,
    run: async (page, lang) => {
      const name = page.getByRole('dialog').getByRole('textbox').first();
      if (!(await name.isVisible().catch(() => false))) return 'the panel isn’t there';
      await name.fill('Branches');
      const again = page.getByRole('dialog').getByRole('button', { name: pick(lang, 'Try again', 'إعادة المحاولة') });
      return (await again.count()) === (story === 'releaseChangeFailed' ? 1 : 0) ? null : 'what it says of the milestones isn’t so';
    },
  })),
  {
    name: 'a button pressed as soon as the pointer comes to it: its label doesn’t come over the panel that it opened',
    story: 'p2-backlog/epics',
    width: 390,
    run: async (page, lang) => {
      const add = page.getByRole('button', { name: pick(lang, 'Add an epic', 'إضافة محور'), exact: true });
      await add.hover();
      const label = page.getByRole('tooltip');
      if (!(await label.waitFor({ timeout: 3000 }).then(() => true, () => false))) return 'a pointer that rests on the button shows no label';
      await page.mouse.move(5, 5);
      await label.waitFor({ state: 'detached' });
      await add.click();
      await page.getByRole('dialog').waitFor();
      await page.waitForTimeout(700);
      return (await label.count()) === 0 ? null : 'its label stands over the panel';
    },
  },
  {
    name: 'a new backlog: the first items typed in it are pulled and moved with the keys at once',
    story: 'p2-backlog/typedIn',
    width: 1440,
    run: async (page, lang) => {
      const field = page.getByRole('textbox', { name: pick(lang, 'Name of the item', 'اسم البند') });
      const lines = page.getByTestId('backlog-list').locator('[data-line]');
      const order = async () => (await lines.allInnerTexts()).map((words) => ['Sign in', 'Order again', 'See the queue'].find((name) => asWritten(words).includes(name))).join(', ');
      for (const [i, name] of ['Sign in', 'Order again', 'See the queue'].entries()) {
        await field.fill(name);
        await field.press('Enter');
        await lines.nth(i).waitFor({ timeout: 5000 });
      }
      await field.press('Escape');
      const [from, to] = [(await lines.nth(2).boundingBox())!, (await lines.nth(0).boundingBox())!];
      await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
      await page.mouse.down();
      await page.mouse.move(to.x + to.width / 2, to.y + 4, { steps: 6 });
      await page.mouse.up();
      await page.waitForTimeout(400);
      if ((await order()) !== 'See the queue, Sign in, Order again') return `after a pull it is "${await order()}"`;
      await lines.nth(0).getByRole('button', { name: 'See the queue' }).first().focus();
      await page.keyboard.press('Alt+ArrowDown');
      await page.waitForTimeout(400);
      return (await order()) === 'Sign in, See the queue, Order again' ? null : `after Alt with the arrow it is "${await order()}"`;
    },
  },
  {
    name: 'my stand-up: a second try sends what is left and not the check-in that was kept',
    story: 'p2-sprint/formRefused',
    width: 1440,
    run: async (page, lang) => {
      const panel = page.getByRole('dialog');
      await panel.getByRole('textbox', { name: pick(lang, 'What would help?', 'ما الذي يساعد؟') }).first().fill('A second pair of eyes');
      const save = panel.getByRole('button', { name: pick(lang, 'Save', 'حفظ'), exact: true }).last();
      const sent = () => page.evaluate(() => performance.getEntriesByName('checkIn').length);
      const before = await sent();
      for (let tries = 1; tries <= 2; tries += 1) {
        await save.click();
        await page.waitForTimeout(700);
        if (!(await panel.getByRole('alert').count())) return 'nothing says that it wasn’t saved';
        if ((await sent()) - before !== 1) return `after ${tries} ${tries === 1 ? 'try' : 'tries'} the check-in was sent ${(await sent()) - before} times`;
      }
      return null;
    },
  },
  {
    name: 'a removed note: Undo puts it back where it stood, and is offered again when the server failed',
    story: 'p2-rituals/retroRemoving',
    width: 1440,
    run: async (page, lang) => {
      const list = page.getByRole('main').getByRole('list', { name: pick(lang, 'What helped', 'ما ساعدنا') });
      const mine = 'Trying each story on a pharmacist’s own phone.';
      const undo = page.getByRole('button', { name: pick(lang, 'Undo', 'تراجع') });
      const before = asWritten(await list.innerText());
      await list.getByRole('button', { name: mine }).focus();
      await page.keyboard.press('Enter');
      await menuOnScreen(page);
      await page.getByRole('menuitem', { name: pick(lang, 'Remove', 'حذف'), exact: true }).press('Enter');
      await undo.waitFor();
      if ((await list.innerText()).includes(mine)) return 'the note is still there';
      await page.waitForTimeout(700);
      if ((await standsAt(page)) === null) return 'the keyboard is nowhere once the note is gone';
      await listen(page);
      for (const [press, says] of [['first', pick(lang, 'That did not save', 'لم يُحفظ ذلك')], ['second', pick(lang, 'Undone.', 'تم التراجع.')]] as const) {
        await undo.click();
        for (let tries = 0; tries < 40 && !(await heard(page)).includes(says); tries += 1) await page.waitForTimeout(100);
        if (!(await heard(page)).includes(says)) return `after the ${press} press on Undo this was heard: ${await heard(page)}`;
        // A message takes no press that could be the second of the double press that brought it.
        await page.waitForTimeout(700);
      }
      return asWritten(await list.innerText()) === before ? null : `the list holds: ${asWritten(await list.innerText())}`;
    },
  },
  {
    name: 'a date typed in a task’s panel: what can be saved comes whole in sight and stays where it came, so a press on it isn’t lost',
    story: 'p2-task/start',
    width: 1440,
    run: (page, lang) => typedDayStays(page, page.getByRole('group', { name: pick(lang, 'Start', 'البداية'), exact: true })),
  },
  {
    name: 'a length saved with Enter: the keyboard stays in the field, and what is typed on goes after what is there',
    story: 'p2-task/start',
    width: 1440,
    run: async (page, lang) => {
      await page.getByRole('button', { name: pick(lang, 'Length: ', 'المدة: ') }).press('Enter');
      const field = page.getByRole('textbox', { name: pick(lang, 'Length', 'المدة'), exact: true });
      await field.fill('30');
      const left = await field.evaluateHandle((input) => {
        const times = { count: 0 };
        input.addEventListener('blur', () => (times.count += 1));
        return times;
      });
      await page.keyboard.press('Enter');
      await page.waitForTimeout(50);
      await page.keyboard.type('1');
      const { count } = await left.jsonValue();
      if (count) return 'the keyboard left the field on Enter';
      const value = await field.inputValue();
      return value === '301' ? null : `the field holds ${value}`;
    },
  },
  {
    name: 'a date typed on a phone, for the task that waits for one: the button that gives it stays where it is once the field has gone',
    story: 'p2-tasks/mine',
    width: 390,
    run: (page) => typedDayStays(page, page.getByRole('group').filter({ has: page.getByRole('slider') }).last()),
  },
  {
    name: 'tool: what it opens never has its name lying over it, and the name is there again when the pointer or the keyboard comes back',
    story: 'p3-decisions/demo',
    width: 390,
    run: async (page, lang) => {
      const add = page.getByRole('button', { name: pick(lang, 'Add a question', 'إضافة سؤال'), exact: true });
      const named = page.getByRole('tooltip', { includeHidden: true });
      const lies = async (press: () => Promise<unknown>) => {
        await press();
        await page.getByRole('dialog').waitFor();
        // Longer than a pointer has to rest before a name is drawn.
        await page.waitForTimeout(700);
        const over = await named.count();
        await page.keyboard.press('Escape');
        await page.getByRole('dialog').waitFor({ state: 'detached' });
        return over > 0;
      };
      if (await lies(() => add.dispatchEvent('click'))) return 'a finger opens the panel under the name of what it pressed';
      const drawn = () => named.waitFor({ timeout: 3000 }).then(() => true, () => false);
      if (await lies(() => add.click())) return 'a pointer opens the panel under the name of what it pressed';
      if (!(await drawn())) return 'its name isn’t drawn for the pointer that still rests on it once the panel is shut';
      await page.mouse.move(0, 0);
      await add.blur();
      await named.waitFor({ state: 'detached' });
      await add.hover();
      if (!(await drawn())) return 'its name isn’t drawn for a pointer that comes back to it';
      await page.mouse.move(0, 0);
      await add.focus();
      if (await lies(() => page.keyboard.press('Enter'))) return 'the keyboard opens the panel under the name of what it pressed';
      const back = asWritten((await focused(page)).name);
      if (back !== pick(lang, 'Add a question', 'إضافة سؤال')) return `the keyboard is on "${back}" once the panel is shut`;
      return (await drawn()) ? null : 'its name isn’t drawn when the keyboard is back on it';
    },
  },
  ...([[1440, 8, 'أسابيع'], [820, 4, 'أسابيع'], [390, 2, 'أسبوعين']] as const).map(
    ([width, weeks, ar]): Check => ({
      name: `flow over time: ${weeks} weeks are drawn at ${width}, and the words for the picture say so`,
      story: 'p2-sprint/flowEightWeeks',
      width,
      run: async (page, lang) => {
        const picture = page.getByRole('main').getByRole('img').filter({ has: page.locator('svg') });
        const said = asWritten((await picture.getAttribute('aria-label'))!);
        const words = pick(lang, `In the last ${weeks} weeks`, `في آخر ${weeks === 2 ? ar : `${weeks} ${ar}`}`);
        if (!said.startsWith(words)) return `it says "${said}"`;
        // A bar is a box for each of its columns, one over another.
        const starts = await picture.locator('path:not([fill="none"])').evaluateAll((all) => all.map((one) => parseFloat(one.getAttribute('d')!.slice(1))).sort((a, b) => a - b));
        const days = starts.filter((x, i) => i === 0 || x - starts[i - 1]! > 3).length;
        return days === weeks * 5 ? null : `${days} days are drawn`;
      },
    }),
  ),
  ...(
    [
      ['plan', [1440, 820, 390], '1 contract date missed', 'فات موعد واحد في العقد'],
      ['missedToo', [1440, 820, 390], '1 contract date missed, 1 met late', 'فات موعد واحد في العقد، وأُنجز عمل موعد آخر بعد فواته'],
      ['delivered', [1440], '1 contract date met late', 'موعد واحد في العقد أُنجز عمله بعد فواته'],
      ['inTime', [1440, 390], 'No contract date missed', 'لم يفت أي موعد في العقد'],
      // None is missed, and some would be: that is for "From today" to say, with what it rests on.
      ['kinds', [1440], null, null],
    ] as const
  ).flatMap(([story, widths, en, ar]) =>
    widths.map(
      (width): Check => ({
        name: `the contract’s dates: ${en ? `“${en}”` : 'nothing'} stands by the Schedule’s name in ${story} at ${width}`,
        story: `p2-schedule/${story}`,
        width,
        run: async (page, lang) => {
          const said = page.getByTestId('schedule-contract-dates');
          const words = pick<string | null>(lang, en, ar);
          if (!words) return (await said.count()) ? `it says "${asWritten(await said.innerText())}"` : null;
          if (!(await said.isVisible().catch(() => false))) return 'nothing is said of them';
          if (asWritten(await said.innerText()) !== words) return `it says "${asWritten(await said.innerText())}"`;
          const [its, name] = await Promise.all([said.boundingBox(), page.getByRole('heading', { level: 1 }).boundingBox()]);
          // A tablet's tools leave no room for it beside the name: it has one whole line under it.
          if (width === 820 && its!.height > 30) return `it takes ${its!.height} of height, more than one line`;
          return its!.y < name!.y + name!.height + (width === 820 ? 20 : 8) ? null : `it stands at ${its!.y}, and the name ends at ${name!.y + name!.height}`;
        },
      }),
    ),
  ),
  ...([1440, 390] as const).map(
    (width): Check => ({
      name: `the contract’s dates: from today, those that would be missed are counted apart from the one that is, at ${width}`,
      story: 'p2-schedule/today',
      width,
      run: async (page, lang) => {
        const main = asWritten(await page.getByRole('main').innerText());
        return main.includes(pick(lang, '5 more contract dates would be missed.', 'تفوت 5 مواعيد أخرى في العقد.')) ? null : 'it doesn’t say so';
      },
    }),
  ),
  ...([1440, 820] as const).map(
    (width): Check => ({
      name: `the words of a row: of a milestone missed on the project’s first day they stand beside its marks, at ${width}`,
      story: 'p2-schedule/missedFirst',
      width,
      run: async (page) => {
        const row = page.locator('[data-line]').first();
        await row.locator('[data-patch]').waitFor({ timeout: 5000 }).catch(() => undefined);
        return row.evaluate((row) => {
          const words = row.querySelector('[data-patch]')?.getBoundingClientRect();
          if (!words) return 'it says nothing';
          if (!words.width) return 'its words have no width';
          const marks = [...row.querySelectorAll('[data-marks] path')].map((mark) => mark.getBoundingClientRect());
          if (!marks.length) return 'it has no marks';
          const over = Math.max(...marks.map((mark) => Math.min(mark.right, words.right) - Math.max(mark.left, words.left)));
          return over <= 1 ? null : `the words lie ${Math.round(over)} px over a mark`;
        });
      },
    }),
  ),
  ...([1440, 820] as const).map(
    (width): Check => ({
      name: `the board: a column that holds nothing keeps its name on one line, at ${width}`,
      story: 'p2-tasks/unbegun',
      width,
      run: async (page) => {
        await page.locator('[data-column]').first().waitFor({ timeout: 5000 });
        const names = await page.locator('[data-column] h2').evaluateAll((all) =>
          all.map((name) => {
            const words = document.createRange();
            words.selectNodeContents(name);
            return { name: name.textContent ?? '', lines: new Set([...words.getClientRects()].filter((line) => line.width > 1).map((line) => Math.round(line.top))).size };
          }),
        );
        if (names.length !== 3) return `the board has ${names.length} names`;
        const broken = names.find((name) => name.lines !== 1);
        return broken ? `"${broken.name}" stands on ${broken.lines} lines` : null;
      },
    }),
  ),
  ...(['timeline', 'table'] as const).map(
    (view): Check => ({
      name: `adding a task in the ${view}: a row opens under the one the keyboard is on, Enter adds the name in it, and the next is typed under that`,
      story: 'p2-schedule/adding',
      width: 1440,
      run: async (page, lang) => {
        if (view === 'table') await page.getByRole('main').getByRole('button', { name: pick(lang, 'Table', 'قائمة المهام'), exact: true }).click();
        const rows = () => page.locator('[data-line]').evaluateAll((all) => all.map((row) => (row as HTMLElement).dataset.line!));
        const named = (name: string) => page.locator('[data-row]').filter({ hasText: name });
        const field = page.getByRole('textbox', { name: pick(lang, 'Name of the new task', 'اسم المهمة الجديدة') });
        await named('Write the solution design document').focus();
        const [under] = await Promise.all([named('Write the solution design document').getAttribute('data-row')]);
        const was = await rows();
        await listen(page);
        await page.keyboard.press('Insert');
        await field.waitFor({ timeout: 5000 });
        if (!(await field.evaluate((el) => el === document.activeElement))) return 'the keyboard isn’t in the field';
        const opened = await rows();
        if (opened.length !== was.length + 1 || opened[was.indexOf(under!) + 1] !== 'new') return `the row stands at ${opened.indexOf('new')}, and the one before it at ${was.indexOf(under!)}`;
        for (const name of ['Agree the icons', 'Agree the colours']) {
          await field.fill(name);
          await page.keyboard.press('Enter');
          if (await field.inputValue()) return `after Enter the field still holds "${await field.inputValue()}"`;
          if (!(await field.evaluate((el) => el === document.activeElement))) return 'Enter took the keyboard out of the field';
        }
        await named('Agree the colours').waitFor({ timeout: 5000 });
        const [first, second] = [await named('Agree the icons').getAttribute('data-row'), await named('Agree the colours').getAttribute('data-row')];
        const at = was.indexOf(under!);
        const now = await rows();
        if (now.slice(at, at + 4).join() !== [under, first, second, 'new'].join()) return `the rows stand as ${now.slice(at, at + 5).join(', ')}`;
        await page.waitForTimeout(300);
        const told = asWritten(await heard(page)).replace(/[\u2066-\u2069]/g, '');
        if (!told.includes(pick(lang, 'Agree the colours is added', 'أُضيفت «Agree the colours»'))) return `it told "${told}"`;
        await page.keyboard.press('Escape');
        await field.waitFor({ state: 'detached', timeout: 5000 });
        await page.waitForTimeout(400);
        if ((await rows()).includes('new')) return 'Escape leaves the row there';
        return (await page.evaluate(() => (document.activeElement as HTMLElement).dataset.row)) === second ? null : `after Escape the keyboard is on "${(await focused(page)).name}"`;
      },
    }),
  ),
  {
    name: 'adding a task: who changes their mind leaves nothing behind, and what was typed is there the next time, and can be cleared',
    story: 'p2-schedule/adding',
    width: 1440,
    run: async (page, lang) => {
      const rows = () => page.locator('[data-line]').count();
      const add = page.getByRole('button', { name: pick(lang, 'Add a task', 'إضافة مهمة'), exact: true });
      const field = page.getByRole('textbox', { name: pick(lang, 'Name of the new task', 'اسم المهمة الجديدة') });
      const back = page.getByText(pick(lang, 'You wrote this earlier. It isn’t saved yet.', 'هذا ما كتبته من قبل، ولم يُحفظ بعد.'));
      await add.waitFor();
      const was = await rows();
      await add.click();
      await field.waitFor({ timeout: 5000 });
      await page.keyboard.press('Enter');
      if ((await rows()) !== was + 1) return 'Enter with no name adds a row';
      await page.keyboard.press('Escape');
      await field.waitFor({ state: 'detached', timeout: 5000 });
      if ((await rows()) !== was) return `the plan has ${await rows()} rows in place of ${was}`;
      if ((await focused(page)).tag === 'BODY') return 'the keyboard is nowhere';
      await add.click();
      if (await back.count()) return 'it says that something was written before anything was';
      await field.fill('Agree the');
      await page.getByRole('button', { name: pick(lang, 'Stop adding', 'إنهاء الإضافة') }).click();
      await field.waitFor({ state: 'detached', timeout: 5000 });
      if ((await rows()) !== was) return 'half a name was added';
      await add.click();
      await back.waitFor({ timeout: 5000 });
      if ((await field.inputValue()) !== 'Agree the') return `opened again, it holds "${await field.inputValue()}"`;
      await page.getByRole('button', { name: pick(lang, 'Clear it', 'مسح ما كُتب') }).click();
      if (await field.inputValue()) return 'cleared, it still holds the name';
      return (await rows()) === was + 1 ? null : 'something was added';
    },
  },
  {
    name: 'adding a task: a name that isn’t added stays, with why and the ways on, and the next one can be added',
    story: 'p2-schedule/adding',
    width: 1440,
    run: async (page, lang) => {
      const field = page.getByRole('textbox', { name: pick(lang, 'Name of the new task', 'اسم المهمة الجديدة') });
      await page.getByRole('button', { name: pick(lang, 'Add a task', 'إضافة مهمة'), exact: true }).click();
      await field.waitFor({ timeout: 5000 });
      await field.fill('Refused');
      await page.keyboard.press('Enter');
      const kept = page.getByRole('main').getByRole('listitem').filter({ has: page.getByRole('button', { name: /Refused/ }) });
      await kept.waitFor({ timeout: 5000 }).catch(() => undefined);
      if (!(await kept.count())) return `the name isn’t kept: ${asWritten(await page.getByRole('main').innerText()).slice(0, 200)}`;
      await field.fill('Agree the icons');
      await page.keyboard.press('Enter');
      await page.locator('[data-row]').filter({ hasText: 'Agree the icons' }).waitFor({ timeout: 5000 });
      await kept.getByRole('button').last().click();
      await kept.waitFor({ state: 'detached', timeout: 5000 });
      return (await page.locator('[data-row]').filter({ hasText: 'Refused' }).count()) ? 'the refused name is in the plan' : null;
    },
  },
  {
    name: 'adding the first task: the empty Schedule turns into the timeline with its row, and back when nothing is added',
    story: 'p2-schedule/addingFirst',
    width: 1440,
    run: async (page, lang) => {
      const add = page.getByRole('button', { name: pick(lang, 'Add a task', 'إضافة مهمة'), exact: true });
      const field = page.getByRole('textbox', { name: pick(lang, 'Name of the new task', 'اسم المهمة الجديدة') });
      await add.click();
      await field.waitFor({ timeout: 5000 });
      await page.keyboard.press('Escape');
      await field.waitFor({ state: 'detached', timeout: 5000 });
      if (!(await add.evaluate((el) => el === document.activeElement))) return `after Escape the keyboard is on "${(await focused(page)).name}"`;
      if (await page.locator('[data-line]').count()) return 'a row is left behind';
      await add.click();
      await field.fill('Agree the icons');
      await page.keyboard.press('Enter');
      const one = page.locator('[data-row]').filter({ hasText: 'Agree the icons' });
      await one.waitFor({ timeout: 5000 });
      if (!(await field.evaluate((el) => el === document.activeElement))) return 'the first task took the keyboard out of the field';
      return (await page.locator('[data-line]').count()) === 2 ? null : 'the field isn’t under the first task';
    },
  },
  {
    name: 'adding a milestone on a phone: its name is asked for first, and nothing is added without one',
    story: 'p2-schedule/adding',
    width: 390,
    run: async (page, lang) => {
      const panel = page.getByRole('dialog', { name: pick(lang, 'Add a milestone', 'إضافة مَعلَم') });
      await page.getByRole('main').getByRole('button', { name: pick(lang, 'More', 'المزيد'), exact: true }).click();
      await page.getByRole('menuitem', { name: pick(lang, 'Add a milestone', 'إضافة مَعلَم'), exact: true }).click();
      await panel.waitFor({ timeout: 5000 });
      const go = panel.getByRole('button', { name: pick(lang, 'Add milestone', 'إضافة المَعلَم'), exact: true });
      await go.click();
      if (!(await panel.getByText(pick(lang, 'Give the milestone a name.', 'المَعلَم يحتاج إلى اسم.')).count())) return 'it doesn’t ask for the name';
      await panel.getByRole('textbox', { name: pick(lang, 'Milestone name', 'اسم المَعلَم') }).fill('Design handed over');
      await go.click();
      await panel.waitFor({ state: 'detached', timeout: 5000 });
      const row = page.locator('[data-row]').filter({ hasText: 'Design handed over' });
      await row.waitFor({ timeout: 5000 }).catch(() => undefined);
      return (await row.count()) === 1 ? null : `${await row.count()} rows have its name`;
    },
  },
  {
    name: 'a link to a deleted task: it is named, with who deleted it and when, and the one who did brings it back into its own panel with Enter',
    story: 'p2-task/deleted',
    width: 1440,
    run: async (page, lang) => {
      const panel = page.getByRole('dialog');
      const back = panel.getByRole('button', { name: pick(lang, 'Bring it back', 'استرجاعها'), exact: true });
      await back.waitFor({ timeout: 5000 }).catch(() => undefined);
      const said = asWritten(await panel.innerText());
      for (const words of [pick(lang, 'This task was deleted', 'حُذفت هذه المهمة'), 'Write the solution design document', pick(lang, 'You deleted it today at ', 'حذفتها اليوم في ')]) if (!said.includes(words)) return `"${words}" isn’t in the panel: ${said}`;
      await listen(page);
      await back.press('Enter');
      const owner = panel.getByRole('button', { name: 'Yousef Karim' }).first();
      await owner.waitFor({ timeout: 5000 }).catch(() => undefined);
      if (!(await owner.isVisible())) return `the task’s own panel doesn’t come: ${asWritten(await panel.innerText())}`;
      await page.waitForTimeout(700);
      if (!asWritten(await heard(page)).includes(pick(lang, 'is back in the plan', 'إلى الخطة'))) return `it told "${asWritten(await heard(page))}"`;
      return (await panel.evaluate((el) => el.contains(document.activeElement))) ? null : `the keyboard is on "${(await focused(page)).name}" once the task is back`;
    },
  },
  {
    name: 'a link to a deleted task: anybody else who works in the plan reads who deleted it, and has nothing to press for it',
    story: 'p2-task/deletedBy',
    width: 390,
    run: async (page, lang) => {
      const panel = page.getByRole('dialog', { name: pick(lang, 'This task was deleted', 'حُذفت هذه المهمة') });
      await panel.waitFor({ timeout: 5000 }).catch(() => undefined);
      if (!(await panel.isVisible())) return 'the panel isn’t there';
      const said = asWritten(await panel.innerText());
      for (const words of ['Write the solution design document', 'Layla Haddad', pick(lang, 'yesterday at ', 'أمس في ')]) if (!said.includes(words)) return `"${words}" isn’t in the panel: ${said}`;
      const more = await panel.getByRole('button', { name: pick(lang, 'Bring it back', 'استرجاعها') }).count();
      return more ? 'it can be brought back by somebody who didn’t delete it' : null;
    },
  },
  {
    name: 'a link to a deleted task: to a reader whom the server tells nothing it is only gone, and the panel closes with that word',
    story: 'p2-task/deletedUntold',
    width: 1440,
    run: async (page, lang) => {
      await page.getByRole('dialog').waitFor({ state: 'detached', timeout: 5000 }).catch(() => undefined);
      if (await page.getByRole('dialog').count()) return 'the panel stays open';
      const said = asWritten(await page.locator('body').innerText());
      if (said.includes('Write the solution design document')) return 'the page names what was deleted';
      return said.includes(pick(lang, 'This task isn’t in the plan any more.', 'لم تعد هذه المهمة في الخطة.')) ? null : 'nothing says that it is gone';
    },
  },
  {
    name: 'a deleted comment: Undo puts the same one back in its place, and the keyboard stays in the part it was used in',
    story: 'p2-task/commented',
    width: 1440,
    run: async (page, lang) => {
      const list = page.getByRole('list', { name: pick(lang, 'What was said', 'ما قيل') });
      await list.waitFor();
      const before = asWritten(await list.innerText());
      await list.getByRole('button', { name: pick(lang, 'What to do with this comment', 'خيارات هذا التعليق') }).focus();
      await page.keyboard.press('Enter');
      await menuOnScreen(page);
      await page.getByRole('menuitem', { name: pick(lang, 'Delete it', 'حذفه') }).press('Enter');
      // The page's head has an Undo of its own, there from the start: this one comes in the panel.
      const undo = page.getByRole('dialog').getByRole('button', { name: pick(lang, 'Undo', 'تراجع') });
      await undo.waitFor();
      if ((await list.innerText()).includes('Please share section 4 first.')) return 'the comment is still there';
      await page.waitForTimeout(700);
      const told = asWritten((await focused(page)).name);
      if (told !== pick(lang, 'The comment is deleted.', 'حُذف التعليق.')) return `the keyboard is on "${told}" once the comment is gone`;
      await undo.focus();
      await page.keyboard.press('Enter');
      for (let tries = 0; tries < 40 && asWritten(await list.innerText()) !== before; tries += 1) await page.waitForTimeout(100);
      if (asWritten(await list.innerText()) !== before) return `the list holds: ${asWritten(await list.innerText())}`;
      const now = asWritten((await focused(page)).name);
      return now === pick(lang, 'Undone.', 'تم التراجع.') ? null : `the keyboard is on "${now}" after Undo`;
    },
  },
  {
    name: 'a card beside a paper that is answered leaves no room behind: what stands under it follows what is there now',
    story: 'p4-pack/settle',
    width: 1440,
    run: async (page, lang) => {
      const notes = page.getByRole('note');
      const [opening, late] = [notes.filter({ hasText: pick(lang, 'Write it again', 'إعادة كتابتها') }), notes.filter({ hasText: pick(lang, 'The pack doesn’t say why', 'لا تذكر الحزمة سبب') })];
      await late.waitFor();
      const between = async () => {
        const [over, under] = [(await opening.boundingBox())!, (await late.boundingBox())!];
        return Math.round(under.y - over.y - over.height);
      };
      await page.waitForTimeout(700);
      const before = await between();
      await opening.getByRole('button', { name: pick(lang, 'Keep the words', 'الإبقاء على الكلمات') }).press('Enter');
      await opening.getByRole('button', { name: pick(lang, 'Keep the words', 'الإبقاء على الكلمات') }).waitFor({ state: 'detached' });
      await page.waitForTimeout(700);
      const after = await between();
      return after > before + 12 ? `${after} pixels stand between them, and ${before} did while it was a card` : null;
    },
  },
  ...(['leave', 'change'] as const).map(
    (does): Check => ({
      name: `one panel after another: a fact that is ${does === 'leave' ? 'left out' : 'changed'} is the one on the screen, also where another was open before it`,
      story: does === 'leave' ? 'p4-facts/kept' : 'p4-facts/goesOn',
      width: 1440,
      run: async (page, lang) => {
        const main = page.getByRole('main');
        const confirm = page.getByRole('button', { name: pick(lang, 'Confirm', 'تأكيد') });
        const more = page.getByRole('button', { name: pick(lang, 'More for this fact', 'المزيد لهذه المعلومة') });
        const [waits, checked] = [main.getByRole('listitem').filter({ has: confirm }), main.getByRole('listitem').filter({ hasNot: confirm })];
        // Those that somebody has checked are folded away while others of their kind wait.
        if (does === 'change') await main.getByRole('button', { name: pick(lang, 'Show the', 'إظهار') }).first().click();
        const [first, then] = [(does === 'leave' ? waits : checked).getByRole('button').and(more).first(), waits.getByRole('button').and(more).nth(1)];
        const [one, other] = [(await first.getAttribute('aria-label'))!, (await then.getAttribute('aria-label'))!];
        const named = (name: string) => main.getByRole('button', { name, exact: true });
        const panel = page.getByRole('dialog', { name: does === 'leave' ? pick(lang, 'Leave this fact out?', 'استبعاد هذه المعلومة؟') : pick(lang, 'Change the fact', 'تعديل المعلومة') });
        const held: string[] = [];
        for (const name of [one, other]) {
          // By keyboard: the panel that is open lies over the ends of the rows, at every width, and a pointer doesn't reach them.
          await named(name).press('Enter');
          await menuOnScreen(page);
          await page.getByRole('menuitem', { name: does === 'leave' ? pick(lang, 'It isn’t in the ', 'ليست في ') : pick(lang, 'Change it', 'تعديلها') }).press('Enter');
          await panel.waitFor();
          await page.waitForTimeout(400);
          const fields = await panel.getByRole('textbox').evaluateAll((all) => all.map((el) => (el as HTMLInputElement).value));
          held.push([await panel.innerText(), ...fields].join(' | '));
        }
        if (held[0] === held[1]) return `the panel still holds "${one}"`;
        if (does === 'leave') await panel.getByRole('radio').first().click();
        await panel.getByRole('button', { name: does === 'leave' ? pick(lang, 'Leave it out', 'استبعادها') : pick(lang, 'Save', 'حفظ'), exact: true }).click();
        await panel.waitFor({ state: 'detached', timeout: 5_000 }).catch(() => undefined);
        if (await panel.count()) return `it isn’t kept: ${(await panel.innerText()).slice(-160)}`;
        if (!(await named(one).count())) return `what was kept is said of "${one}", which nobody pressed`;
        if (await named(other).count()) return `"${other}" still waits`;
        // It says what it said: nothing in it was changed.
        const plain = (words: string) => asWritten(words).replace(/[\u2066-\u2069]/g, '').replace(/\s+/g, ' ');
        const says = plain(other.slice(other.indexOf(': ') + 2));
        return plain(await main.innerText()).includes(says) ? null : `"${says}" is nowhere on the page any more`;
      },
    }),
  ),
  {
    name: 'one panel after another: a report that has no days yet starts with its own, and nobody is said to have stopped it',
    story: 'p4-reports/oneDated',
    width: 1440,
    run: async (page, lang) => {
      const main = page.getByRole('main');
      const panel = page.getByRole('dialog', { name: pick(lang, 'The days of this report', 'مواعيد هذا التقرير') });
      const first = panel.getByRole('textbox', { name: pick(lang, 'The first one', 'أول موعد') });
      await main.getByRole('button', { name: pick(lang, 'Change the days of', 'تغيير مواعيد') }).press('Enter');
      if (!(await first.inputValue())) return 'the one that has its days shows none';
      await main.getByRole('button', { name: pick(lang, 'Set the days of', 'تحديد مواعيد') }).press('Enter');
      await page.waitForTimeout(700);
      if (await first.inputValue()) return `it starts on the other report’s day, ${await first.inputValue()}`;
      return (await panel.getByText(pick(lang, 'Someone stopped these reports', 'أوقف شخص آخر هذه التقارير')).count()) ? 'it says that somebody stopped it' : null;
    },
  },
  {
    name: 'one panel after another: somebody else on a new project’s list opens with their own name, and nobody’s place is taken',
    story: 'p5-new-project/people',
    width: 1440,
    run: async (page, lang) => {
      const main = page.getByRole('main');
      const panel = page.getByRole('dialog');
      const names = ['Omar Saleh', 'Lina Farouk'];
      for (const name of names) {
        await main.getByRole('button', { name, exact: true }).click();
        await panel.waitFor();
        const field = panel.getByRole('textbox', { name: pick(lang, 'Name', 'الاسم'), exact: true });
        if ((await field.inputValue()) !== name) return `pressed ${name}, and the panel holds ${await field.inputValue()}`;
      }
      await panel.getByRole('button', { name: pick(lang, 'Save the changes', 'حفظ التعديل') }).click();
      await panel.waitFor({ state: 'detached' });
      for (const name of names) if ((await main.getByRole('button', { name, exact: true }).count()) !== 1) return `${name} is on the list ${await main.getByRole('button', { name, exact: true }).count()} times`;
      return null;
    },
  },
  {
    name: 'typed lines: two that are refused both stay with why, the field closed or not, and each goes when it is asked for again',
    story: 'p2-backlog/typingRefused',
    width: 1440,
    run: async (page, lang) => {
      const field = page.getByRole('textbox', { name: pick(lang, 'Name of the item', 'اسم البند') });
      const lines = ['Ask before the pharmacy closes', 'Show how long the walk is'];
      for (const line of lines) {
        await field.fill(line);
        await field.press('Enter');
      }
      await field.fill('A third, still being typed');
      const again = page.getByRole('button', { name: pick(lang, 'Try again', 'إعادة المحاولة') });
      await again.nth(1).waitFor();
      if ((await field.inputValue()) !== 'A third, still being typed') return `the field holds "${await field.inputValue()}"`;
      await field.press('Escape');
      if (await field.count()) return 'the field didn’t close';
      for (const line of lines) if (!(await page.getByText(line, { exact: true }).isVisible())) return `"${line}" is gone once the field is closed`;
      for (const left of [1, 0]) {
        await again.first().click();
        for (let tries = 0; tries < 50 && (await again.count()) > left; tries += 1) await page.waitForTimeout(100);
        if ((await again.count()) !== left) return `${await again.count()} are left after a press on Try again`;
      }
      await page.getByRole('button', { name: pick(lang, 'Add an item', 'إضافة بند') }).first().click();
      return (await field.inputValue()) === 'A third, still being typed' ? null : `opened again, the field holds "${await field.inputValue()}"`;
    },
  },
  {
    name: 'typed lines: a task whose name was refused stands as a line of its own while the next is typed, and what is typed is back once the field is opened again',
    story: 'typed/taskName',
    width: 1440,
    run: async (page, lang) => {
      const field = page.getByRole('textbox', { name: pick(lang, 'A new task in', 'مهمة جديدة في') });
      await field.fill('Agree the icons');
      await field.press('Enter');
      await field.fill('Draw the empty pages');
      await page.getByRole('button', { name: pick(lang, 'Leave it out', 'تركه') }).waitFor();
      if (!(await page.getByText('Agree the icons', { exact: true }).isVisible())) return 'the refused name isn’t on the page';
      if ((await field.inputValue()) !== 'Draw the empty pages') return `the field holds "${await field.inputValue()}"`;
      await field.press('Escape');
      if (await field.count()) return 'the field didn’t close';
      if (!(await page.getByText('Agree the icons', { exact: true }).isVisible())) return 'the refused name is gone once the field is closed';
      await page.getByRole('button', { name: new RegExp(`${pick(lang, 'Add a task to', 'إضافة مهمة إلى')} .?Design`) }).click();
      return (await field.inputValue()) === 'Draw the empty pages' ? null : `opened again, the field holds "${await field.inputValue()}"`;
    },
  },
  {
    name: 'typed lines: with no connection a task’s name is back on the page at once, says that it wasn’t sent, and doesn’t wait for the connection',
    story: 'typed/taskName',
    width: 1440,
    run: async (page, lang) => {
      const field = page.getByRole('textbox', { name: pick(lang, 'A new task in', 'مهمة جديدة في') });
      await page.context().setOffline(true);
      await field.fill('Agree the icons');
      await field.press('Enter');
      await page.getByRole('button', { name: pick(lang, 'Leave it out', 'تركه') }).waitFor();
      const line = page.getByRole('listitem').filter({ has: page.getByText('Agree the icons', { exact: true }) }).last();
      const said = await line.innerText();
      return said.includes(pick(lang, 'You’re offline. Nothing was saved.', 'لا يوجد اتصال. لم يُحفظ شيء.')) ? null : `beside the name it says "${said}"`;
    },
  },
  {
    name: 'typed again: what was written to record a message is back when its card is opened again, and goes with the message once that is removed',
    story: 'typed/message',
    width: 1440,
    run: async (page, lang) => {
      const panel = page.getByRole('dialog');
      const open = () => page.getByRole('button', { name: pick(lang, 'Check and add…', 'مراجعة وإضافة…') }).first().click();
      const field = panel.getByRole('textbox').last();
      const said = panel.getByText(pick(lang, 'You wrote this earlier. It isn’t saved yet.', 'هذا ما كتبته من قبل، ولم يُحفظ بعد.'));
      const words = 'The clinicians asked for it twice';
      await open();
      await field.fill(words);
      await page.keyboard.press('Escape');
      await panel.waitFor({ state: 'hidden' });
      await open();
      await said.waitFor();
      if ((await field.inputValue()) !== words) return `opened again, it holds "${await field.inputValue()}"`;
      await panel.getByRole('button', { name: pick(lang, 'Add to the decision log', 'إضافة إلى سجل القرارات') }).click();
      const gone = panel.getByText(pick(lang, 'This message was removed.', 'أُزيلت هذه الرسالة.'));
      const shut = async () => {
        await gone.first().waitFor();
        await panel.getByRole('textbox').first().waitFor({ state: 'hidden' });
        await page.keyboard.press('Escape');
        await panel.waitFor({ state: 'hidden' });
      };
      await shut();
      // However often it is opened from here on, the message is gone.
      await open();
      await shut();
      // Only here does it come back, to show that nothing was kept of what was written about it.
      await page.evaluate(() => window.dispatchEvent(new Event('restored')));
      await open();
      await field.waitFor();
      return (await said.count()) || (await field.inputValue()) === words ? 'the words outlived the message' : null;
    },
  },
  {
    name: 'typed again: what was begun from a message stays when the message is changed, and that it reads differently is said until it is recorded',
    story: 'typed/messageChanged',
    width: 1440,
    run: async (page, lang) => {
      const panel = page.getByRole('dialog');
      const open = () => page.getByRole('button', { name: pick(lang, 'Check and add…', 'مراجعة وإضافة…') }).first().click();
      const field = panel.getByRole('textbox').last();
      const otherwise = panel.getByText(pick(lang, 'The message was changed after you began this. It stands above as it reads now.', 'تغيّرت الرسالة بعد بدء هذا، ونصها أعلاه كما هو الآن.'));
      const now = panel.getByText('Hana agreed to it for the pilot clinic only.');
      const words = 'The clinicians asked for it twice';
      await open();
      await field.fill(words);
      if (await otherwise.count()) return 'a message that nobody changed is said to be changed';
      await panel.getByRole('button', { name: pick(lang, 'Add to the decision log', 'إضافة إلى سجل القرارات') }).click();
      await otherwise.waitFor();
      await now.waitFor();
      if ((await field.inputValue()) !== words) return `once the message was changed, it holds "${await field.inputValue()}"`;
      await field.pressSequentially('.');
      if (!(await otherwise.count())) return 'one more letter, and the change isn’t said any more';
      await page.keyboard.press('Escape');
      await panel.waitFor({ state: 'hidden' });
      await open();
      await otherwise.waitFor();
      return (await now.count()) && (await field.inputValue()) === `${words}.` ? null : `opened again, it holds "${await field.inputValue()}"`;
    },
  },
  {
    name: 'typed again: a new check and what a check found are back when they are opened again, and a colleague’s result stands under one’s own, with who recorded it',
    story: 'typed/check',
    width: 1440,
    run: async (page, lang) => {
      const panel = page.getByRole('dialog');
      const said = panel.getByText(pick(lang, 'You wrote this earlier. It isn’t saved yet.', 'هذا ما كتبته من قبل، ولم يُحفظ بعد.'));
      const [adds, one] = [panel.getByRole('button', { name: pick(lang, 'Add a check', 'إضافة فحص') }), page.getByRole('button', { name: 'Solution design document', exact: true }).first()];
      const words = panel.getByRole('textbox', { name: pick(lang, 'What to check', 'ما الذي يُفحَص؟') });
      const close = async () => {
        await page.keyboard.press('Escape');
        await panel.waitFor({ state: 'hidden' });
      };
      await adds.click();
      await words.fill('Each screen has an owner');
      await close();
      await one.click();
      await adds.click();
      await said.waitFor();
      if ((await words.inputValue()) !== 'Each screen has an owner') return `the new check holds "${await words.inputValue()}"`;
      await close();

      const passed = panel.getByRole('button', { name: pick(lang, 'Passed', 'اجتاز'), exact: true });
      const [day, shows] = [panel.getByRole('textbox', { name: pick(lang, 'Checked on', 'تاريخ الفحص') }), panel.getByRole('textbox', { name: pick(lang, 'What shows it', 'ما يُثبته') })];
      const opens = async () => {
        await one.click();
        await panel.getByRole('button', { name: 'Every clinical workflow has a named owner' }).click();
      };
      await opens();
      if (await said.count()) return 'a check that nobody began says that it was begun';
      await passed.click();
      await day.fill('2027-03-10');
      await shows.fill('Seen with the clinic');
      await close();
      await opens();
      await said.waitFor();
      const holds = async () => `${await passed.getAttribute('aria-pressed')} | ${await day.inputValue()} | ${await shows.inputValue()}`;
      const mine = await holds();
      if (!mine.startsWith('true | ') || !mine.includes('2027') || !mine.endsWith('Seen with the clinic')) return `opened again, the check holds "${mine}"`;
      await panel.getByRole('button', { name: pick(lang, 'Record this check', 'تسجيل نتيجة الفحص') }).click();
      await panel.getByText('Two workflows name nobody').first().waitFor();
      await close();
      await one.click();
      const row = panel.getByRole('listitem').filter({ hasText: 'Every clinical workflow has a named owner' });
      const reads = asWritten(await row.innerText()).replace(/[\u2066-\u2069]/g, '');
      if (!reads.includes(pick(lang, 'Failed, 9 March, by Hana Aziz', 'لم يجتز في 9 مارس، بحسب Hana Aziz'))) return `a colleague's result reads "${reads}"`;
      await row.getByRole('button').click();
      await panel.getByText(lang === 'ar' ? /^آخر تسجيل باسم .?Hana.Aziz.?$/ : /^Last recorded by .?Hana.Aziz.?$/).waitFor();
      await panel.getByText(pick(lang, 'Someone has changed this since you wrote it.', 'غيّر شخص آخر هذا بعد أن كتبته.')).waitFor();
      return (await holds()) === mine && (await panel.getByText('Two workflows name nobody').count()) ? null : `after a colleague's, it holds "${await holds()}"`;
    },
  },
  {
    name: 'typed again: a meeting to prepare for keeps whom it is with, its day and its name, also after it was refused',
    story: 'typed/meeting',
    width: 1440,
    run: async (page, lang) => {
      const panel = page.getByRole('dialog');
      const open = () => page.getByRole('button', { name: pick(lang, 'Prepare another meeting', 'التحضير لاجتماع آخر') }).first().click();
      const [day, called] = [panel.getByRole('textbox', { name: pick(lang, 'The day', 'يوم الاجتماع') }), panel.getByRole('textbox', { name: pick(lang, 'What to call it (optional)', 'اسم للاجتماع (اختياري)') })];
      const team = panel.getByRole('button', { name: pick(lang, 'The team', 'الفريق'), exact: true });
      const said = panel.getByText(pick(lang, 'You wrote this earlier. It isn’t saved yet.', 'هذا ما كتبته من قبل، ولم يُحفظ بعد.'));
      await open();
      await team.click();
      await day.fill('24 March 2027');
      await called.fill('The rehearsal');
      await panel.getByRole('button', { name: pick(lang, 'Prepare it', 'تحضير الإحاطة') }).click();
      await panel.getByRole('alert').waitFor();
      await page.keyboard.press('Escape');
      await panel.waitFor({ state: 'hidden' });
      await open();
      await said.waitFor();
      const holds = `${await team.getAttribute('aria-pressed')} | ${await day.inputValue()} | ${await called.inputValue()}`;
      return holds === 'true | 24 March 2027 | The rehearsal' ? null : `opened again, it holds "${holds}"`;
    },
  },
  {
    name: 'typed again: a contract date begun for a task is back when it is opened again, and what a colleague gave it meanwhile stands under it until it is saved again',
    story: 'typed/contractDate',
    width: 1440,
    run: async (page, lang) => {
      const row = page.getByRole('button', { name: pick(lang, /^Contract date: /, /^موعد العقد: /) });
      const [day, clause] = [page.getByRole('slider', { name: pick(lang, 'Contract date', 'موعد العقد') }), page.getByRole('textbox', { name: pick(lang, 'Where the contract sets it', 'موضعه في العقد') })];
      const [said, save] = [page.getByText(pick(lang, 'You wrote this earlier. It isn’t saved yet.', 'هذا ما كتبته من قبل، ولم يُحفظ بعد.')), page.getByRole('button', { name: pick(lang, /^Save \d/, /^حفظ \d/) })];
      const holds = async () => `${await day.getAttribute('aria-valuetext')} | ${await clause.inputValue()}`;
      const again = async () => {
        await row.click();
        await clause.waitFor({ state: 'hidden' });
        await row.click();
        await clause.waitFor();
      };
      await page.getByRole('button', { name: pick(lang, /^Dates\. /, /^المواعيد\. /) }).last().click();
      await row.click();
      const none = await holds();
      await day.focus();
      await page.keyboard.press('ArrowRight');
      await clause.fill('Clause 9.1');
      const mine = await holds();
      if (mine.split(' | ')[0] === none.split(' | ')[0]) return 'the arrow chose no day';
      await again();
      await said.waitFor();
      if ((await holds()) !== mine) return `opened again, it holds "${await holds()}" in place of "${mine}"`;
      await save.click();
      await page.getByText('Clause 4.4 of the annex').first().waitFor();
      if ((await holds()) !== mine) return `once it was refused, it holds "${await holds()}"`;
      // While the plan is read again the button waits, and a press on it does nothing.
      await save.and(page.locator(':not([aria-busy])')).click();
      await clause.waitFor({ state: 'hidden' });
      await row.click();
      await clause.waitFor();
      return (await holds()) === mine && !(await said.count()) ? null : `once it is saved, it holds "${await holds()}"${(await said.count()) ? ' and says that it isn’t' : ''}`;
    },
  },
  {
    name: 'typed again: the day of a contract event, and what an unreadable paper is kept as, are back after they were refused, each in its own panel',
    story: 'typed/contractPanels',
    width: 390,
    run: async (page, lang) => {
      const panel = page.getByRole('dialog');
      const said = panel.getByText(pick(lang, 'You wrote this earlier. It isn’t saved yet.', 'هذا ما كتبته من قبل، ولم يُحفظ بعد.'));
      const open = (name: string) => page.getByRole('button', { name, exact: true }).click();
      const again = async (name: string) => {
        await panel.getByRole('alert').waitFor();
        await page.keyboard.press('Escape');
        await panel.waitFor({ state: 'hidden' });
        await open(name);
        await said.waitFor();
      };
      const [event, paper] = [pick(lang, 'Prepare', 'جهّز'), pick(lang, 'Save the scan in the archive', 'حفظ النسخة الممسوحة ضوئيًا في الأرشيف')];
      const [day, note] = [panel.getByRole('textbox', { name: pick(lang, 'It happened on', 'وقع في') }), panel.getByRole('textbox', { name: pick(lang, 'What happened', 'ما حدث') })];
      await open(event);
      await day.fill('9/3/2027');
      await note.fill('Both sides signed in Riyadh');
      await panel.getByRole('button', { name: event, exact: true }).click();
      await again(event);
      const held = `${await day.inputValue()} | ${await note.inputValue()}`;
      if (!/2027/.test(held) || !held.endsWith('| Both sides signed in Riyadh')) return `the event holds "${held}"`;
      await page.keyboard.press('Escape');
      await panel.waitFor({ state: 'hidden' });

      const [letter, words] = [panel.getByRole('radio', { name: pick(lang, 'Correspondence', 'مراسلات') }), panel.getByRole('textbox', { name: pick(lang, 'Description', 'الوصف') })];
      await open(paper);
      if (await said.count()) return 'the paper’s panel says that something was written in it';
      await letter.click();
      await words.fill('The letter of award');
      await panel.getByRole('button', { name: pick(lang, 'Save in the archive', 'حفظه في الأرشيف') }).click();
      await again(paper);
      return (await letter.getAttribute('aria-checked')) === 'true' && (await words.inputValue()) === 'The letter of award' ? null : `the paper holds "${await words.inputValue()}"`;
    },
  },
  {
    name: 'typed again: an item written from the line of names is back with the same name and with no other, and once it is added the line lets its name go',
    story: 'typed/newItem',
    width: 1440,
    run: async (page, lang) => {
      const panel = page.getByRole('dialog');
      const line = page.getByRole('textbox', { name: pick(lang, 'Name of the item', 'اسم البند') });
      const [name, terms] = [panel.getByRole('textbox', { name: pick(lang, 'Name', 'الاسم'), exact: true }), panel.getByRole('textbox').last()];
      const said = panel.getByText(pick(lang, 'You wrote this earlier. It isn’t saved yet.', 'هذا ما كتبته من قبل، ولم يُحفظ بعد.'));
      const whole = async () => {
        await page.getByRole('button', { name: pick(lang, 'With its conditions', 'بشروطه') }).click();
        await name.waitFor();
      };
      const close = async () => {
        await page.keyboard.press('Escape');
        await panel.waitFor({ state: 'hidden' });
      };
      const holds = async () => `${await name.inputValue()} | ${await terms.inputValue()}`;
      await page.getByRole('button', { name: pick(lang, 'Add an item', 'إضافة بند'), exact: true }).first().click();
      await line.fill('Remind a patient of a refill');
      await whole();
      await terms.fill('Two days before it runs out');
      await close();
      await line.fill('Show the nearest branch');
      await whole();
      if ((await holds()) !== 'Show the nearest branch | ') return `with another name it holds "${await holds()}"`;
      await terms.fill('Within ten kilometres');
      await panel.getByRole('button', { name: pick(lang, 'Add it', 'إضافته'), exact: true }).click();
      await panel.getByRole('alert').waitFor();
      await close();
      await whole();
      await said.waitFor();
      if ((await holds()) !== 'Show the nearest branch | Within ten kilometres') return `opened again, it holds "${await holds()}"`;
      await panel.getByRole('button', { name: pick(lang, 'Add it', 'إضافته'), exact: true }).click();
      await panel.waitFor({ state: 'hidden' });
      return (await line.inputValue()) === '' ? null : `once it was added the line still holds "${await line.inputValue()}"`;
    },
  },
  {
    name: 'typed again: the name of a template and when to use it are back after they were refused',
    story: 'typed/template',
    width: 390,
    run: async (page, lang) => {
      const panel = page.getByRole('dialog');
      const open = () => page.getByRole('button', { name: pick(lang, 'Save as a template', 'حفظ كقالب') }).last().click();
      const [name, use] = [panel.getByRole('textbox', { name: pick(lang, 'Name', 'الاسم') }), panel.getByRole('textbox', { name: pick(lang, 'When to use it', 'متى يُستخدم') })];
      await open();
      await name.fill('Hospital portal');
      await use.fill('A portal with four hospitals');
      await panel.getByRole('button', { name: pick(lang, 'Save as a template', 'حفظ كقالب') }).click();
      await panel.getByRole('alert').waitFor();
      await page.keyboard.press('Escape');
      await panel.waitFor({ state: 'hidden' });
      await open();
      await panel.getByText(pick(lang, 'You wrote this earlier. It isn’t saved yet.', 'هذا ما كتبته من قبل، ولم يُحفظ بعد.')).waitFor();
      const holds = `${await name.inputValue()} | ${await use.inputValue()}`;
      return holds === 'Hospital portal | A portal with four hospitals' ? null : `opened again, it holds "${holds}"`;
    },
  },
  {
    name: 'typed again: the day and the words of an answer on My day are back when it is opened again, in memory only, and the keyboard isn’t taken',
    story: 'typed/ownAnswer',
    width: 390,
    run: async (page, lang) => {
      const panel = page.getByRole('dialog');
      const open = () => page.getByRole('button', { name: pick(lang, 'Say when it will be done', 'تحديد موعد إنجازها') }).click();
      const days = panel.getByRole('radiogroup', { name: pick(lang, 'The day it will be done', 'يوم الإنجاز') }).getByRole('radio');
      const field = panel.getByRole('textbox', { name: pick(lang, 'What would help?', 'ما الذي قد يساعد؟') });
      const words = 'The list of interfaces from the hospital';
      await open();
      await days.nth(3).click();
      await panel.getByRole('button', { name: pick(lang, 'I need help', 'طلب مساعدة') }).click();
      await field.fill(words);
      await page.keyboard.press('Escape');
      await panel.waitFor({ state: 'hidden' });
      await open();
      await panel.getByText(pick(lang, 'You wrote this earlier. It hasn’t been sent yet.', 'هذا ما كتبته من قبل، ولم يُرسل بعد.')).waitFor();
      if ((await days.nth(3).getAttribute('aria-checked')) !== 'true' || (await field.inputValue()) !== words) return 'opened again, it doesn’t hold the answer that was begun';
      if ((await focused(page)).tag === 'TEXTAREA') return 'the keyboard went into the field by itself';
      const left = await page.evaluate((words) => Object.keys(localStorage).filter((key) => localStorage.getItem(key)!.includes(words)), words);
      return left.length ? `the device holds it, in ${left.join(', ')}` : null;
    },
  },
  {
    name: 'typed again: an answer begun on My day a week ago is back with its words and without its day, which has passed',
    story: 'typed/ownAnswer',
    width: 390,
    run: async (page, lang) => {
      const panel = page.getByRole('dialog');
      const open = () => page.getByRole('button', { name: pick(lang, 'Say when it will be done', 'تحديد موعد إنجازها') }).click();
      const days = panel.getByRole('radiogroup', { name: pick(lang, 'The day it will be done', 'يوم الإنجاز') });
      const chosen = days.getByRole('radio', { checked: true });
      const field = panel.getByRole('textbox', { name: pick(lang, 'What would help?', 'ما الذي قد يساعد؟') });
      const words = 'The list of interfaces from the hospital';
      await open();
      if (await chosen.count()) return 'a day is chosen before anybody chose one';
      await days.getByRole('radio').nth(1).click();
      await panel.getByRole('button', { name: pick(lang, 'I need help', 'طلب مساعدة') }).click();
      await field.fill(words);
      if ((await chosen.count()) !== 1) return 'the day that was chosen isn’t';
      await page.keyboard.press('Escape');
      await panel.waitFor({ state: 'hidden' });
      await page.evaluate(() => new Promise<void>((detail) => dispatchEvent(new CustomEvent('weekpasses', { detail }))));
      await open();
      await panel.getByText(pick(lang, 'You wrote this earlier. It hasn’t been sent yet.', 'هذا ما كتبته من قبل، ولم يُرسل بعد.')).waitFor();
      if ((await field.inputValue()) !== words) return `a week later, it holds "${await field.inputValue()}"`;
      return (await chosen.count()) ? 'a day that has passed is offered again' : null;
    },
  },
  {
    name: 'a delivery: what the client began to answer is back when it is opened again, and isn’t offered once it was taken back and delivered again',
    story: 'typed/delivery',
    width: 390,
    run: async (page, lang) => {
      const panel = page.getByRole('dialog');
      const open = () => page.getByRole('button', { name: pick(lang, 'Give your answer', 'تقديم الرد') }).click();
      const wrong = panel.getByRole('button', { name: pick(lang, 'List what is wrong', 'ذكر العيوب') });
      const field = panel.getByRole('textbox', { name: pick(lang, 'What is wrong with it?', 'ما العيوب فيه؟') });
      const said = panel.getByText(pick(lang, 'You wrote this earlier. It hasn’t been sent yet.', 'هذا ما كتبته من قبل، ولم يُرسل بعد.'));
      const words = 'The third page names the wrong clinic';
      await open();
      await wrong.click();
      await field.fill(words);
      await page.keyboard.press('Escape');
      await panel.waitFor({ state: 'hidden' });
      await open();
      await said.waitFor();
      if ((await wrong.getAttribute('aria-pressed')) !== 'true' || (await field.inputValue()) !== words) return 'opened again, it doesn’t hold the answer that was begun';
      if ((await focused(page)).tag === 'TEXTAREA') return 'the keyboard went into the field by itself';
      await panel.getByRole('button', { name: pick(lang, 'Send your list', 'إرسال القائمة') }).click();
      await panel.getByRole('button', { name: pick(lang, 'Send your list', 'إرسال القائمة') }).waitFor({ state: 'hidden' });
      if ((await wrong.getAttribute('aria-pressed')) === 'true' || (await said.count())) return 'the answer is offered on the next delivery';
      const left = await page.evaluate((words) => Object.keys(localStorage).filter((key) => localStorage.getItem(key)!.includes(words)), words);
      return left.length ? `the device still holds it, in ${left.join(', ')}` : null;
    },
  },
  {
    name: 'a new task: what was typed and chosen is back when the panel is opened again, also after it was refused, and can be cleared',
    story: 'typed/newTask',
    width: 390,
    run: async (page, lang) => {
      const panel = page.getByRole('dialog');
      const field = panel.getByRole('textbox', { name: pick(lang, 'Task name', 'اسم المهمة') });
      const due = panel.getByRole('slider');
      const open = () => page.getByRole('button', { name: pick(lang, 'Add a task', 'إضافة مهمة'), exact: true }).first().click();
      const holds = async () => `${await field.inputValue()} | ${await due.getAttribute('aria-valuetext')}`;
      await open();
      const none = await holds();
      await field.fill('Agree the icons');
      await due.focus();
      await page.keyboard.press('ArrowRight');
      const typed = await holds();
      if (typed.split(' | ')[1] === none.split(' | ')[1]) return 'the arrow chose no day';
      await panel.getByRole('button', { name: pick(lang, 'Add task', 'إضافة المهمة'), exact: true }).click();
      await page.getByText(pick(lang, 'That did not save. Try again.', 'لم يُحفظ ذلك. حاول مرة أخرى.')).first().waitFor();
      await page.keyboard.press('Escape');
      await panel.waitFor({ state: 'hidden' });
      await open();
      await panel.getByText(pick(lang, 'You wrote this earlier. It isn’t saved yet.', 'هذا ما كتبته من قبل، ولم يُحفظ بعد.')).waitFor();
      if ((await holds()) !== typed) return `opened again, it holds "${await holds()}" in place of "${typed}"`;
      await panel.getByRole('button', { name: pick(lang, 'Clear it', 'مسح ما كُتب') }).click();
      return (await holds()) === none ? null : `cleared, it holds "${await holds()}"`;
    },
  },
  {
    name: 'a new task: a date that was typed goes with the task when the form’s own button is pressed straight after it',
    story: 'typed/taskDay',
    width: 390,
    run: async (page, lang) => {
      const panel = page.getByRole('dialog');
      await page.getByRole('button', { name: pick(lang, 'Add a task', 'إضافة مهمة'), exact: true }).first().click();
      await panel.getByRole('textbox', { name: pick(lang, 'Task name', 'اسم المهمة') }).fill('Agree the icons');
      await panel.getByRole('button', { name: /Type a date|كتابة موعد/ }).click();
      await panel.getByRole('group').filter({ has: page.getByRole('slider') }).last().getByRole('textbox').fill('2027-03-30');
      await panel.getByRole('button', { name: pick(lang, 'Add task', 'إضافة المهمة'), exact: true }).click();
      const refused = page.getByText(pick(lang, 'That did not save. Try again.', 'لم يُحفظ ذلك. حاول مرة أخرى.')).first();
      const said = await Promise.race([panel.waitFor({ state: 'hidden' }).then(() => null), refused.waitFor().then(() => 'the task went without the day that was typed')]);
      return said;
    },
  },
  {
    name: 'my stand-up: what was typed is back when the panel is opened again, says so, and can be cleared and had back',
    story: 'typed/standup',
    width: 1440,
    run: async (page, lang) => {
      const open = page.getByRole('main').getByRole('button').first();
      const panel = page.getByRole('dialog');
      const said = panel.getByText(pick(lang, 'You wrote this earlier. It isn’t saved yet.', 'هذا ما كتبته من قبل، ولم يُحفظ بعد.'));
      const line = panel.getByRole('textbox').last();
      const help = panel.getByRole('textbox', { name: pick(lang, 'What would help?', 'ما الذي يساعد؟') });
      await open.click();
      if (await said.count()) return 'it says that something was written before anything was';
      await panel.getByRole('button', { name: pick(lang, 'Stuck', 'متعثّر'), exact: true }).click();
      await help.fill('The branch hours');
      await line.fill('Drawing the opening hours');
      await page.keyboard.press('Escape');
      await panel.waitFor({ state: 'hidden' });
      await open.click();
      await said.waitFor();
      const both = async () => `${await help.inputValue()} | ${await line.inputValue()}`;
      if ((await both()) !== 'The branch hours | Drawing the opening hours') return `opened again, it holds "${await both()}"`;
      await panel.getByRole('button', { name: pick(lang, 'Clear it', 'مسح ما كُتب') }).click();
      if ((await line.inputValue()) || (await help.count())) return 'cleared, it still holds something';
      await panel.getByRole('button', { name: pick(lang, 'Undo', 'تراجع') }).click();
      return (await both()) === 'The branch hours | Drawing the opening hours' ? null : `had back, it holds "${await both()}"`;
    },
  },
  {
    name: 'before the first project, on a phone: the page leads to the company’s name, and Knowledge is in the menu and in search',
    story: 'first-days/projects',
    width: 390,
    run: async (page, lang) => {
      const name = page.getByRole('link', { name: pick(lang, 'Name the company', 'تسمية الشركة') });
      const to = await name.getAttribute('href');
      if (to !== '/organisation/settings') return `the company is named at ${to}`;
      const knowledge = pick(lang, 'Knowledge', 'المعرفة');
      await page.locator('[aria-haspopup=menu]').first().focus();
      await page.keyboard.press('Enter');
      await menuOnScreen(page);
      if (!(await page.getByRole('menuitem', { name: knowledge, exact: true }).count())) return 'the menu doesn’t have Knowledge';
      await page.keyboard.press('Escape');
      await page.locator('[role=menu]').waitFor({ state: 'hidden' });
      await page.locator('[aria-haspopup=dialog]').first().click();
      await page.getByRole('combobox').fill(knowledge);
      const found = page.getByRole('option', { name: knowledge }).first();
      await found.waitFor();
      return (await found.getAttribute('id'))?.endsWith('knowledge') ? null : `search finds “${await found.innerText()}” first`;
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
    name: 'commitments: what waits for a late piece opens under it, each heard with whose it is, and a button is heard with what it is about',
    story: 'p3-waits/mine',
    width: 1440,
    run: async (page, lang) => {
      const main = page.locator('main');
      const opener = main.getByRole('button', { name: pick(lang, /^19\scommitments wait for this$/, /^19\sالتزامًا بانتظار هذا$/) });
      await opener.focus();
      await page.keyboard.press('Enter');
      if ((await opener.getAttribute('aria-expanded')) !== 'true') return 'it doesn’t say that it is open';
      const row = main.getByRole('listitem').getByRole('button', { name: /^Client review of the design,? Salma Rahman$/ });
      if ((await row.count()) !== 1) return `${await row.count()} rows are called by the review and whose it is`;
      const ask = main.getByRole('button', { name: pick(lang, /^Ask Yousef for a date: Write the solution design document$/, /^سؤال .?Yousef.? عن موعد الإنجاز: Write the solution design document$/) });
      return (await ask.count()) === 1 ? null : `${await ask.count()} buttons are called by the question and what it is about`;
    },
  },
  {
    name: 'run: a letter to whoever the app can’t reach gives the keyboard back to its button, and once it went to what says so, and Undo to the button again',
    story: 'p3-run/home',
    width: 1440,
    run: async (page, lang) => {
      const main = page.locator('main');
      const write = main.getByRole('button', { name: pick(lang, /^Write to Dana$/, /^رسالة إلى .?Dana.?$/) });
      const letter = page.getByRole('dialog', { name: pick<string | RegExp>(lang, 'Write to Dana Yassin', /^رسالة إلى .?Dana Yassin.?$/), exact: true });
      const on = async () => asWritten((await focused(page)).name).replace(/[\u2066-\u2069]/g, '');
      await write.focus();
      await page.keyboard.press('Enter');
      await letter.waitFor();
      await page.keyboard.press('Escape');
      await letter.waitFor({ state: 'detached' });
      const back = pick(lang, 'Write to Dana', 'رسالة إلى Dana');
      if ((await on()) !== back) return `closed, the keyboard is on "${await on()}"`;
      await page.keyboard.press('Enter');
      await letter.getByRole('button', { name: pick(lang, 'Open in your email', 'فتحها في بريدك'), exact: true }).press('Enter');
      const sent = letter.getByRole('button', { name: pick(lang, 'Mark as sent', 'تأكيد الإرسال'), exact: true });
      await sent.waitFor();
      // A second press this soon was meant for what stood there before.
      await page.waitForTimeout(700);
      await sent.press('Enter');
      const said = pick(lang, 'Wrote to Dana today', 'وُجّهت اليوم رسالة إلى Dana');
      await main.getByText(said).waitFor({ timeout: 3000 }).catch(() => undefined);
      await page.waitForTimeout(700);
      if ((await on()) !== said) return `sent, the keyboard is on "${await on()}"`;
      if (!(await main.getByRole('button', { name: pick(lang, /^Ask Yousef for a date$/, /^سؤال .?Yousef.? عن موعد الإنجاز$/) }).count())) return 'the question to Yousef is gone';
      await main.getByRole('button', { name: pick(lang, 'Undo', 'تراجع'), exact: true }).press('Enter');
      await write.waitFor({ timeout: 3000 }).catch(() => undefined);
      await page.waitForTimeout(700);
      return (await on()) === back ? null : `taken back, the keyboard is on "${await on()}"`;
    },
  },
  {
    name: 'table: everything that waits is confirmed at its own head, which says there what stopped it',
    story: 'p3-register/unconfirmed',
    width: 1440,
    run: async (page, lang) => {
      const head = page.locator('main [role=rowheader]', { hasText: pick(lang, 'To confirm', 'بانتظار التأكيد') });
      const all = head.getByRole('button', { name: pick(lang, 'Confirm all', 'تأكيد') });
      await all.focus();
      await page.keyboard.press('Enter');
      const why = head.getByRole('alert');
      await why.waitFor({ timeout: 3000 }).catch(() => undefined);
      if (!(await why.count())) return 'nothing says that it was refused';
      return (await focused(page)).name === asWritten((await all.textContent()) ?? '') ? null : `the keyboard is on "${(await focused(page)).name}"`;
    },
  },
  {
    name: 'who does what: a way back that fails is said under its row while the row is folded, and goes once it went through',
    story: 'p3-team/dutiesWaived',
    width: 1440,
    run: async (page, lang) => {
      const row = page.getByRole('listitem').filter({ hasText: 'Training materials' });
      const undo = row.getByRole('button', { name: pick(lang, 'Undo', 'تراجع'), exact: true });
      const failed = page.getByRole('alert');
      const seen = async (what: Locator) => what.waitFor().then(() => true, () => false);
      await undo.click();
      if (!(await seen(row.getByRole('alert')))) return 'nothing at the row says that it failed';
      if ((await failed.count()) !== 1) return `it is said ${await failed.count()} times`;
      await undo.click();
      if (!(await seen(row.getByRole('button', { name: pick(lang, 'Choose who answers for', 'اختيار المسؤول عن') })))) return 'nobody is asked for again';
      return (await failed.count()) ? 'the failure still stands' : null;
    },
  },
  {
    name: 'panel: what is refused once it was closed is told by the record’s name, takes the keyboard from nothing, and is sent again from there',
    story: 'p3-stakeholders/asideLate',
    width: 1440,
    run: async (page, lang) => {
      const aside = page.getByRole('dialog').getByRole('button', { name: pick(lang, 'Set it aside', 'استبعاد'), exact: true });
      const panel = page.getByRole('dialog', { name: pick(lang, 'Set it aside', 'استبعاد') });
      // Once in the message's panel, which opens the other, and once in that one.
      await aside.click();
      await panel.waitFor();
      await aside.click();
      await panel.getByRole('button', { name: pick(lang, 'Close', 'إغلاق'), exact: true }).click();
      await panel.waitFor({ state: 'detached' });
      await page.getByRole('main').getByRole('button').first().focus();
      const on = (await focused(page)).name;
      await listen(page);
      const refused = await answered(page, `Send the Client a written progress report: ${pick(lang, 'It wasn’t saved.', 'لم يُحفظ.')}`);
      if (refused) return refused;
      if ((await focused(page)).name !== on) return `the keyboard went from "${on}" to "${(await focused(page)).name}"`;
      await page.getByRole('button', { name: pick(lang, 'Try again', 'إعادة المحاولة'), exact: true }).click();
      return answered(page, pick(lang, 'It’s saved now.', 'حُفظ الآن.'));
    },
  },
  {
    name: 'panel: what waits for the words to be kept before it is sent is told too, when it is refused once the panel was closed',
    story: 'p4-kickoff/sentLate',
    width: 1440,
    run: async (page, lang) => {
      const mark = pick(lang, 'Mark as sent', 'تأكيد الإرسال');
      const panel = page.getByRole('dialog', { name: pick(lang, 'Mark the email as sent', 'تأكيد إرسال الرسالة') });
      await page.getByRole('main').getByRole('button', { name: mark, exact: true }).click();
      await panel.waitFor();
      await panel.getByRole('button', { name: mark, exact: true }).click();
      await panel.getByRole('button', { name: pick(lang, 'Close', 'إغلاق'), exact: true }).click();
      await panel.waitFor({ state: 'detached' });
      await listen(page);
      const refused = await answered(page, pick(lang, 'Mark the email as sent: It wasn’t saved.', 'تأكيد إرسال الرسالة: لم يُحفظ.'));
      if (refused) return refused;
      await page.getByRole('button', { name: pick(lang, 'Try again', 'إعادة المحاولة'), exact: true }).click();
      return answered(page, pick(lang, 'It’s saved now.', 'حُفظ الآن.'));
    },
  },
  {
    name: 'facts: a change that is refused once its panel was closed is told by the fact’s own name, and not where the fact stands as well',
    story: 'p4-facts/checkedLate',
    width: 1440,
    run: async (page, lang) => {
      await page.getByRole('button', { name: pick(lang, 'More for this fact', 'المزيد لهذه المعلومة') }).first().click();
      await page.getByRole('menuitem', { name: pick(lang, 'Change it', 'تعديلها') }).click();
      const panel = page.getByRole('dialog', { name: pick(lang, 'Change the fact', 'تعديل المعلومة') });
      await panel.getByRole('textbox').first().fill(pick(lang, 'Kick-off meeting', 'اجتماع الانطلاق'));
      await panel.getByRole('button', { name: pick(lang, 'Save', 'حفظ') }).click();
      await panel.getByRole('button', { name: pick(lang, 'Close', 'إغلاق'), exact: true }).click();
      await panel.waitFor({ state: 'detached' });
      await listen(page);
      const wrong = pick(lang, 'It wasn’t saved.', 'لم يُحفظ.');
      const refused = await answered(page, wrong);
      if (refused) return refused;
      const said = asWritten(await page.locator('body').innerText());
      const told = said.split(wrong).length - 1;
      if (told !== 1) return `it is said ${told} times that it wasn’t saved`;
      if (said.includes(`${pick(lang, 'Change the fact', 'تعديل المعلومة')}: ${wrong}`)) return 'it is told by what was done, not by which fact it was done to';
      await page.getByRole('button', { name: pick(lang, 'Try again', 'إعادة المحاولة'), exact: true }).click();
      return answered(page, pick(lang, 'It’s saved now.', 'حُفظ الآن.'));
    },
  },
  ...NEVER_WHOLE.map(
    (story): Check => ({
      name: `Plan’s home: a part that never comes doesn’t keep the page back for ever, in ${story}`,
      story,
      width: 1440,
      run: async (page, lang) => {
        const rests = page.getByRole('list', { name: pick(lang, 'What the plan rests on', 'ما تقوم عليه الخطة') }).first();
        const there = await rests.waitFor({ timeout: 15_000 }).then(() => true, () => false);
        if (!there) return 'after 15 seconds the page still shows its loading blocks';
        return (await rests.getByRole('link').count()) ? null : 'the page stands, and none of its pages can be opened';
      },
    }),
  ),
  {
    name: 'an upload with no answer: a template whose panel was closed is told by the file’s name, and nobody hears that it wasn’t added',
    story: 'p5-organisation/reports',
    width: 1440,
    run: async (page, lang) => {
      const panel = page.getByRole('dialog', { name: pick(lang, 'Add a template', 'إضافة قالب') });
      await uploadsBreak(page);
      await page.getByRole('button', { name: pick(lang, 'Add a template', 'إضافة قالب'), exact: true }).first().click();
      await panel.waitFor();
      const chooser = page.waitForEvent('filechooser');
      await panel.getByRole('button', { name: pick(lang, 'Choose the file', 'اختيار الملف'), exact: true }).click();
      await (await chooser).setFiles({ name: 'weekly.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', buffer: Buffer.from('A file') });
      await page.locator('html[data-held]').waitFor({ state: 'attached' });
      await panel.getByRole('button', { name: pick(lang, 'Close', 'إغلاق'), exact: true }).click();
      await panel.waitFor({ state: 'detached' });
      await listen(page);
      return answered(page, `weekly.docx: ${noAnswer(lang)}`);
    },
  },
  {
    name: 'an upload with no answer: the panel for a document says that nobody knows, and the file can be sent again',
    story: 'p4-documents/here',
    width: 1440,
    run: async (page, lang) => {
      const panel = page.getByRole('dialog', { name: pick(lang, 'Add a file', 'إضافة ملف') });
      await uploadsBreak(page);
      await page.getByRole('button', { name: pick(lang, 'Add a file', 'إضافة ملف'), exact: true }).first().click();
      const chooser = page.waitForEvent('filechooser');
      await panel.getByRole('button', { name: pick(lang, 'Choose the file, or drop it here', 'اختيار الملف أو إفلاته هنا') }).click();
      await (await chooser).setFiles({ name: 'floor_2.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', buffer: Buffer.from('A file') });
      await panel.getByRole('radio', { name: pick(lang, 'Read it', 'قراءته'), exact: true }).click();
      const add = panel.getByRole('button', { name: pick(lang, 'Add it', 'إضافته'), exact: true });
      await add.click();
      await answers(page);
      await panel.getByRole('alert').waitFor({ timeout: 4000 });
      const said = await panel.getByRole('alert').first().innerText();
      if (!said.includes(noAnswer(lang))) return `the panel says "${said}"`;
      await add.click();
      return page
        .locator('html[data-held]')
        .waitFor({ state: 'attached', timeout: 4000 })
        .then(() => null)
        .catch(() => 'pressed again, it isn’t sent');
    },
  },
  {
    name: 'an upload with no answer: a file for a comment isn’t with the comment, and the box says so by its name',
    story: 'p2-task/commented',
    width: 1440,
    run: async (page, lang) => {
      await uploadsBreak(page);
      const chooser = page.waitForEvent('filechooser');
      await page.getByRole('button', { name: pick(lang, 'Attach a file or a photo', 'إرفاق ملف أو صورة'), exact: true }).click();
      await (await chooser).setFiles({ name: 'floor_2.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', buffer: Buffer.from('A file') });
      await answers(page);
      await page.getByRole('alert').first().waitFor({ timeout: 4000 });
      const said = asWritten(await page.getByRole('alert').first().innerText()).replace(/[\u2066-\u2069]/g, '');
      return said.includes(`floor_2.docx: ${pick(lang, 'It isn’t attached to the comment.', 'لم يُرفق بالتعليق.')}`) ? null : `the box says "${said}"`;
    },
  },
  {
    name: 'contract: what one promise failed with goes once another one’s date is taken back',
    story: 'p4-contract/undating',
    width: 1440,
    run: async (page, lang) => {
      const use = page.getByRole('button', { name: new RegExp(pick(lang, '^Use this day: ', '^اعتماد هذا الموعد: ')) });
      const undo = page.getByRole('button', { name: pick(lang, 'Undo', 'تراجع'), exact: true });
      const failed = page.getByRole('main').getByRole('alert');
      const before = await use.count();
      await use.first().click();
      await undo.waitFor();
      await use.first().click();
      await failed.waitFor();
      await undo.click();
      await undo.waitFor({ state: 'detached' });
      if ((await use.count()) !== before) return `${await use.count()} of ${before} can be used again`;
      return (await failed.count()) ? 'the failure still stands' : null;
    },
  },
  {
    name: 'table: a row that opens nothing is gone past with the arrows and is no button',
    story: 'p3-team/tableGone',
    width: 1440,
    run: async (page) => {
      const table = page.getByRole('table');
      const row = table.locator('[data-row]', { hasText: 'Printed user guides' });
      if (await table.getByRole('button', { name: 'Printed user guides' }).count()) return 'it is offered as a button';
      const at = await row.getAttribute('data-row');
      await table.locator('[data-row]').first().focus();
      const names = await table.locator('[data-row]').evaluateAll((all) => all.map((one) => one.getAttribute('data-row')));
      for (const [i, id] of names.entries()) {
        const on = await page.evaluate(() => document.activeElement?.getAttribute('data-row'));
        if (on !== id) return `the arrow came to "${on}" and not to "${id}"`;
        if (i < names.length - 1) await page.keyboard.press('ArrowDown');
      }
      return names.indexOf(at) >= 0 ? null : 'the row isn’t there';
    },
  },
  {
    name: 'comments: Reply takes the keyboard to where it is written, and a press with nothing written does too',
    story: 'p3-decision/discussed',
    width: 390,
    run: async (page, lang) => {
      const thread = page.getByTestId('comment-thread');
      const press = async (name: string) => {
        await thread.getByRole('button', { name, exact: true }).focus();
        await page.keyboard.press('Enter');
        await page.waitForTimeout(100);
        return focused(page);
      };
      const reply = pick(lang, 'Your reply to Hana Aziz', 'ردّك على Hana Aziz');
      const bare = (on: { name: string }) => asWritten(on.name).replace(/[\u2066-\u2069]/g, '');
      const first = await press(reply);
      if (first.tag !== 'TEXTAREA' || bare(first) !== reply) return `Reply leaves the keyboard on "${first.name}"`;
      const again = await press(pick(lang, 'Reply', 'ردّ'));
      return again.tag === 'TEXTAREA' ? null : `the button with nothing to send leaves it on "${again.name}"`;
    },
  },
  {
    name: 'table: its rows are one stop, the arrows go from row to row and along one to what can be changed, and Escape back to its name',
    story: RISKS,
    width: 1440,
    run: async (page, lang) =>
      (await intoTable(page)) ??
      walks(page, lang, [
        ['ArrowDown', 'name', 'R1'],
        ['ArrowDown', 'name', 'R2'],
        ['ArrowRight', 'owner', 'R2'],
        ['ArrowRight', 'date', 'R2'],
        ['ArrowDown', 'date', 'R3'],
        ['ArrowLeft', 'owner', 'R3'],
        ['End', 'response', 'R3'],
        ['Escape', 'name', 'R3'],
        ['ArrowLeft', 'name', 'R3'],
        ['ArrowUp', 'name', 'R2'],
        ['End', 'name', 'D2'],
      ]),
  },
  {
    name: 'table: a cell opens in place, Enter keeps what is typed, Escape lets it go and Tab goes on to the next',
    story: RISKS,
    width: 1440,
    run: async (page, lang) => {
      await page.locator('[data-line] [data-row]').nth(2).focus();
      const there = await walks(page, lang, [['ArrowRight', 'owner', 'R2'], ['ArrowRight', 'date', 'R2'], ['ArrowRight', 'response', 'R2'], ['Enter', 'textarea', 'R2']]);
      if (there) return there;
      const cell = page.locator('[data-cell=response]').nth(1);
      const typed = 'Ask for it in writing';
      await page.keyboard.type(typed);
      const kept = await walks(page, lang, [['Enter', 'response', 'R2']]);
      if (kept) return kept;
      const shown = await holds(cell);
      if (shown.drawn !== typed) return `the cell shows "${shown.drawn}"`;
      if (shown.heard.split(typed).length !== 2) return `the cell is heard as "${shown.heard}"`;
      await page.keyboard.press('Enter');
      await page.keyboard.type('Something else');
      const back = await walks(page, lang, [['Escape', 'response', 'R2']]);
      if (back) return back;
      if ((await holds(cell)).drawn !== typed) return `Escape kept "${(await holds(cell)).drawn}"`;
      const day = await walks(page, lang, [['ArrowLeft', 'date', 'R2']]);
      if (day) return day;
      await page.keyboard.press('Enter');
      await page.waitForTimeout(400);
      if ((await focused(page)).tag !== 'INPUT') return `Enter on a date opened ${(await focused(page)).tag}`;
      await page.keyboard.type('12/4/2027');
      const on = await walks(page, lang, [['Tab', 'textarea', 'R2']]);
      if (on) return on;
      const { drawn } = await holds(page.locator('[data-cell=date]').nth(1));
      return drawn.includes('12') ? null : `the date says "${drawn}"`;
    },
  },
  {
    name: 'table: Space chooses a row, Shift with an arrow the next ones and back, and Escape lets them all go',
    story: RISKS,
    width: 1440,
    run: async (page, lang) => {
      await page.locator('[data-line] [data-row]').nth(1).focus();
      await listen(page);
      const count = () => page.locator('[role=checkbox][aria-checked=true]').count();
      for (const [key, row, chosen] of [['Space', 'R1', 1], ['Shift+ArrowDown', 'R2', 2], ['Shift+ArrowDown', 'R3', 3], ['Shift+ArrowUp', 'R2', 2], ['ArrowDown', 'R3', 2], ['ArrowDown', 'R4', 2], ['Space', 'R4', 3], ['Escape', 'R4', 0]] as const) {
        const led = await walks(page, lang, [[key, 'name', row]]);
        if (led) return led;
        if ((await count()) !== chosen) return `after ${key} on ${row} ${await count()} are chosen, not ${chosen}`;
      }
      return (await heard(page)).includes(pick(lang, '3 rows chosen', '3 صفوف محددة')) ? null : `it was told: ${await heard(page)}`;
    },
  },
  {
    name: 'table: a press with Shift chooses the rows between, and none of their words',
    story: RISKS,
    width: 1440,
    run: async (page) => {
      const box = page.locator('[data-line] [role=checkbox]');
      await box.nth(0).click();
      await box.nth(3).click({ modifiers: ['Shift'] });
      const chosen = await page.locator('[role=checkbox][aria-checked=true]').count();
      if (chosen !== 4) return `${chosen} rows are chosen, not 4`;
      const words = await page.evaluate(() => getSelection()?.toString() ?? '');
      if (words) return `the browser chose the words "${words.slice(0, 40)}"`;
      const on = await focused(page);
      return on.role === 'checkbox' ? null : `the keyboard is on ${on.tag} "${on.name}"`;
    },
  },
  {
    name: 'table: a second press opens a cell, the first only comes to it',
    story: RISKS,
    width: 1440,
    run: async (page) => {
      const cell = page.locator('[data-cell=response]').nth(2);
      await cell.click();
      const once = await inTable(page);
      if (once.at !== 'response' || once.row !== 'R3') return `the first press led to ${once.at} of ${once.row}`;
      await cell.click();
      // As long as a busy machine takes to draw the field.
      await page.waitForFunction(() => document.activeElement?.tagName === 'TEXTAREA', null, { timeout: 3000 }).catch(() => {});
      const twice = await inTable(page);
      return twice.at === 'textarea' && twice.words.length > 0 ? null : `the second press led to ${twice.at}`;
    },
  },
  {
    name: 'table: a letter gives somebody a part, and Delete takes it away',
    story: 'p3-team/table',
    width: 1440,
    run: async (page, lang) => {
      await page.locator('[data-line] [data-row]').first().focus();
      await page.keyboard.press(lang === 'ar' ? 'ArrowLeft' : 'ArrowRight');
      const cell = page.locator('[data-line]').first().locator('[data-cell]').first();
      const none = pick(lang, 'nothing yet', 'لا شيء بعد');
      const parts = [
        ['Delete', '', none],
        ['r', 'R', pick(lang, 'R, Does the work', 'R، المنفّذ')],
        ['c', 'C', pick(lang, 'C, Is asked', 'C، يُستشار')],
        ['Delete', '', none],
      ] as const;
      for (const [key, drawn, heard] of parts) {
        await page.keyboard.press(key);
        await page.waitForTimeout(80);
        const now = await holds(cell);
        if (now.drawn !== drawn) return `after ${key} the cell shows "${now.drawn}"`;
        if (!now.heard.endsWith(heard)) return `after ${key} the cell is heard as "${now.heard}"`;
      }
      return null;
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
      // It is told once the page has settled, a moment after the panel has gone.
      const kept = pick(lang, '1 date kept', 'حُفظ موعد واحد');
      const told = await page.waitForFunction((words) => (window as unknown as { heard: string[] }).heard.at(-1)?.includes(words), kept, { timeout: 2000 }).then(() => true, () => false);
      return told ? null : `what was kept isn’t told: ${(await heard(page)) || 'silence'}`;
    },
  },
  {
    name: 'contract: an answer in one’s own words is recorded once: its panel shuts, and the point says the answer',
    story: 'p4-contract/ownWords',
    width: 1440,
    run: async (page, lang) => {
      await page.getByRole('button', { name: lang === 'ar' ? /^كتابة الإجابة/ : /^Write the answer/ }).first().click();
      const panel = page.getByRole('dialog');
      const said = pick(lang, 'The mirror is ours to build.', 'بناء المرآة علينا.');
      await panel.getByRole('textbox').fill(said);
      await panel.getByRole('button', { name: pick(lang, 'We know it', 'نعرفها نحن') }).click();
      await panel.getByRole('button', { name: pick(lang, 'Record this answer', 'تسجيل هذه الإجابة') }).click();
      await panel.waitFor({ state: 'detached', timeout: 2000 });
      if (!(await page.getByText(said).first().isVisible())) return 'the point doesn’t say what was answered';
      const on = await focused(page);
      return on.tag === 'BODY' ? 'the keyboard is nowhere' : null;
    },
  },
  {
    name: 'schedule: Escape lets the chosen rows go and nothing else, and the next one goes on to what is open beside the page',
    story: 'p2-schedule/plan',
    width: 1440,
    run: async (page) => {
      const chosen = () => page.locator('[role=checkbox][aria-checked=true]').count();
      await page.locator('[role=checkbox]').nth(2).click();
      if ((await chosen()) !== 1) return `${await chosen()} rows are chosen by a press on a ring`;
      await page.evaluate(() => {
        const went = window as unknown as { went: number };
        went.went = 0;
        // As the frame listens, to put Deputy away.
        window.addEventListener('keydown', (e) => void (e.key === 'Escape' && !e.defaultPrevented && (went.went += 1)));
      });
      const went = () => page.evaluate(() => (window as unknown as { went: number }).went);
      await page.keyboard.press('Escape');
      if (await chosen()) return 'Escape kept the rows';
      if (await went()) return 'the Escape that let the rows go went on to the frame';
      await page.keyboard.press('Escape');
      return (await went()) ? null : 'the next Escape never reached the frame';
    },
  },
  {
    name: 'schedule: where the sprints come out too narrow to press, the lane’s name opens the list of them, and none is left to the narrow marks',
    story: 'p2-schedule/sprints',
    width: 820,
    run: async (page, lang) => {
      const lane = pick(lang, 'Sprints', 'الدورات');
      const drawn = page.locator(`[role=list][aria-label="${lane}"]`);
      const marks = await drawn.locator('a').evaluateAll((all) => all.map((mark) => ({ to: mark.getAttribute('href'), tab: (mark as HTMLElement).tabIndex })));
      if (!marks.length) return 'the lane draws no sprint';
      if ((await drawn.getAttribute('aria-hidden')) !== 'true' || marks.some(({ tab }) => tab >= 0)) return 'the narrow marks are still there for the keys';
      await page.getByRole('button', { name: lane, exact: true }).focus();
      await page.keyboard.press('Enter');
      const ways = await page.getByRole('menuitem').evaluateAll((all) => all.map((way) => ({ to: way.getAttribute('href'), says: (way as HTMLElement).innerText.replace(/\s+/g, ' ').trim() })));
      if (ways.map(({ to }) => to).join() !== marks.map(({ to }) => to).join()) return `the list leads to ${ways.map(({ to }) => to).join()}, the marks to ${marks.map(({ to }) => to).join()}`;
      const bare = ways.find(({ says }) => !(lang === 'ar' ? /جارية|مخططة|مغلقة/ : /running|planned|closed/).test(says));
      return bare ? `“${bare.says}” doesn’t say how it stands` : null;
    },
  },
  {
    name: 'schedule: on a phone, by phase, each row is heard with its days and how it stands, which only its bar shows',
    story: 'p2-schedule/phase',
    width: 390,
    run: async (page, lang) => {
      const { heard: rows, wrong } = await phoneRows(page);
      if (wrong) return wrong;
      const mute = rows.find((said) => said.split('. ').length < 3 || !/\d/.test(said.split('. ').slice(1).join()));
      if (!rows.length || mute !== undefined) return `of ${rows.length} rows one is heard as "${mute}"`;
      const never = pick(lang, 'Done/Waits for/late', 'مكتملة/بانتظار/متأخر').split('/').find((state) => !rows.some((said) => said.includes(state)));
      return never ? `no row is heard as "${never}"` : null;
    },
  },
  {
    name: 'schedule: on a phone, each row is heard with every line it shows while several are chosen, by date and by phase',
    story: 'p2-schedule/plan',
    width: 390,
    run: async (page, lang) => {
      const press = (role: 'button' | 'menuitem', name: string) => page.getByRole(role, { name, exact: true }).first().click();
      await press('button', pick(lang, 'More', 'المزيد'));
      await press('menuitem', pick(lang, 'Choose several', 'اختيار عدة مهام'));
      await page.getByRole('checkbox').first().waitFor();
      const byDate = await phoneRows(page);
      if (byDate.wrong) return `by date, ${byDate.wrong}`;
      await press('button', pick(lang, 'What is shown: By date, All 28', 'ما يظهر: حسب التاريخ، الكل 28'));
      await page.getByRole('dialog').getByText(pick(lang, 'By phase', 'حسب المرحلة'), { exact: true }).click();
      await page.getByRole('dialog').getByRole('button', { name: pick(lang, 'Done', 'تم'), exact: true }).click();
      await page.getByRole('group', { name: 'Design', exact: true }).getByRole('checkbox').first().waitFor();
      const byPhase = await phoneRows(page);
      return byPhase.wrong && `by phase, ${byPhase.wrong}`;
    },
  },
  {
    name: 'plan: a press on what stands under a line that was emptied lands there, and the line goes after it',
    story: 'p4-plan/ready',
    width: 1440,
    run: async (page) => {
      const lines = page.getByRole('main').getByRole('textbox');
      const count = await lines.count();
      await lines.nth(2).fill('');
      const wrong = await pressedUnder(page, page.getByRole('main').getByRole('button', { name: /2\.3/ }).first());
      if (wrong) return wrong;
      await page.waitForTimeout(100);
      const left = await lines.count();
      return left === count - 1 ? null : `of ${count} lines ${left} are left`;
    },
  },
  {
    name: 'plan: an answer that is lost on its way says so by its button, and a second press adds its line once',
    story: 'p4-plan/answersLost',
    width: 1440,
    run: async (page, lang) => {
      const main = page.getByRole('main');
      const lines = async () => main.getByRole('textbox').evaluateAll((all) => all.map((el) => (el as HTMLTextAreaElement).value ?? el.textContent ?? ''));
      const before = (await lines()).length;
      const lost = main.getByRole('alert').filter({ hasText: pick(lang, 'It wasn’t saved.', 'لم يُحفظ.') });
      const add = main.getByRole('button', { name: pick(lang, 'Add it', 'إضافته'), exact: true }).last();
      await add.click();
      await lost.waitFor({ timeout: 3000 });
      const once = (await lines()).length;
      await add.click();
      await lost.waitFor({ state: 'detached', timeout: 3000 });
      const twice = await lines();
      if (twice.length !== once || new Set(twice).size !== twice.length) return `${before} lines were ${once} after one press and ${twice.length} after two`;
      // A reason written on the card: its own form says it wasn't kept, and holds what was typed.
      await main.getByRole('button', { name: pick(lang, 'Doesn’t apply', 'لا تنطبق'), exact: true }).first().click();
      const why = pick(lang, 'The client signs it with the contract.', 'يوقّعه العميل مع العقد.');
      const reason = main.getByRole('textbox', { name: pick(lang, 'Why doesn’t it apply?', 'لماذا لا تنطبق؟') });
      await reason.fill(why);
      const keep = main.getByRole('button', { name: pick(lang, 'Save the reason', 'حفظ السبب'), exact: true });
      await keep.click();
      await lost.waitFor({ timeout: 3000 });
      if ((await reason.inputValue()) !== why) return 'the reason that was typed is gone';
      await keep.click();
      await lost.waitFor({ state: 'detached', timeout: 3000 });
      return (await main.getByText(why).count()) ? null : 'the point doesn’t say the reason';
    },
  },
  {
    name: 'library: what a colleague changed while a guide was being written is shown under it, stays where it wasn’t touched, and a second press keeps both',
    story: 'p4-knowledge/changedMeanwhile',
    width: 1440,
    run: async (page, lang) => {
      const panel = page.getByRole('dialog');
      await panel.getByRole('button', { name: pick(lang, 'Change it', 'تعديله'), exact: true }).click();
      const body = panel.getByRole('textbox', { name: lang === 'ar' ? /^كيف نعمل ذلك/ : /^How we do it/ });
      const mine = pick(lang, 'Ask the client for the environment before the plan is agreed.', 'طلب البيئة من العميل قبل الاتفاق على الخطة.');
      await body.fill(mine);
      const save = panel.getByRole('button', { name: pick(lang, 'Save', 'حفظ'), exact: true });
      await save.click();
      await panel.getByRole('alert').filter({ hasText: pick(lang, 'while you were writing', 'أثناء الكتابة') }).waitFor({ timeout: 3000 });
      if ((await body.inputValue()) !== mine) return 'what was typed is gone';
      if (!asWritten((await panel.textContent()) ?? '').includes('Ask for the environment in the first month.')) return 'what stands now isn’t shown under it';
      if ((await panel.getByRole('textbox').first().inputValue()) !== 'Hosting: what to ask for first') return 'the title that wasn’t touched isn’t the colleague’s';
      await save.click();
      await body.waitFor({ state: 'detached', timeout: 3000 });
      const now = asWritten((await panel.textContent()) ?? '');
      return now.includes(mine) && now.includes('Hosting: what to ask for first') ? null : `it doesn’t say both now: ${now.slice(0, 200)}`;
    },
  },
  {
    name: 'a late answer: the owner somebody gave in a panel is said when it comes, and the panel they have opened since stays with its words and the keyboard',
    story: 'p3-risks/slowOwner',
    width: 1440,
    run: async (page, lang) => {
      const [who, aside] = [page.getByRole('dialog', { name: pick(lang, 'Who watches it?', 'من يتابعه؟') }), page.getByRole('dialog', { name: pick(lang, 'Set it aside', 'استبعاد البند') })];
      await page.getByRole('button', { name: pick(lang, 'Give it an owner', 'تعيين مسؤول'), exact: true }).first().click();
      await listen(page);
      await who.getByRole('listitem').getByRole('button').first().click();
      await page.keyboard.press('Escape');
      await who.waitFor({ state: 'detached' });
      await page.getByRole('main').getByRole('button', { name: pick(lang, 'More', 'المزيد'), exact: true }).first().click();
      await page.getByRole('menuitem', { name: pick(lang, 'Set aside', 'استبعاد'), exact: true }).click();
      const why = aside.getByRole('textbox');
      const words = pick(lang, 'The client approved the hosting', 'وافق العميل على الاستضافة');
      await why.fill(words);
      const unsaid = await answered(page, pick(lang, 'watches it now', 'المتابعة الآن لدى'));
      if (unsaid) return unsaid;
      await page.waitForTimeout(700);
      if (!(await aside.count())) return 'the panel that was opened since is gone';
      if ((await why.inputValue()) !== words) return `it holds "${await why.inputValue()}"`;
      return (await why.evaluate((el) => el === document.activeElement)) ? null : `the keyboard went to ${(await focused(page)).tag} "${(await focused(page)).name}"`;
    },
  },
  {
    name: 'a late answer: the reason kept for one check leaves the panel of another open, with its words and the keyboard',
    story: 'p4-archive/slow',
    width: 1440,
    run: async (page, lang) => {
      const panel = page.getByRole('dialog');
      const why = panel.getByRole('textbox');
      const ways = page.getByRole('main').getByRole('button', { name: pick(lang, 'Answer with a reason', 'توضيح السبب') });
      const words = pick(lang, 'It goes with the next project', 'ينتقل مع المشروع التالي');
      await ways.nth(0).click();
      await why.fill(pick(lang, 'The client has the plan', 'الخطة لدى العميل'));
      await listen(page);
      await panel.getByRole('button', { name: pick(lang, 'Save the answer', 'حفظ السبب'), exact: true }).click();
      await ways.nth(1).click();
      if ((await why.inputValue()) !== '') return `the second panel opened with "${await why.inputValue()}"`;
      await why.fill(words);
      const unsaid = await answered(page, pick(lang, 'The answer is saved', 'حُفظ السبب'));
      if (unsaid) return unsaid;
      await page.waitForTimeout(700);
      if (!(await panel.count())) return 'the panel that was opened since is gone';
      if ((await why.inputValue()) !== words) return `it holds "${await why.inputValue()}"`;
      return (await why.evaluate((el) => el === document.activeElement)) ? null : `the keyboard went to ${(await focused(page)).tag} "${(await focused(page)).name}"`;
    },
  },
  {
    name: 'a late answer: two entries are given an owner one right after the other, and both are said',
    story: 'p3-risks/slowOwners',
    width: 1440,
    run: async (page, lang) => {
      const who = page.getByRole('dialog', { name: pick(lang, 'Who watches it?', 'من يتابعه؟') });
      const give = page.getByRole('main').getByRole('button', { name: pick(lang, 'Give it an owner', 'تعيين مسؤول'), exact: true }).first();
      const people = who.getByRole('listitem').getByRole('button');
      await listen(page);
      const names: string[] = [];
      for (const at of [0, 1]) {
        if (at) await page.getByRole('main').getByRole('button', { name: 'Integration slips while test environments are unavailable' }).first().click();
        await give.click();
        names.push((await people.nth(at).innerText()).split('\n').find((line) => line.trim().length > 2)!.trim());
        await people.nth(at).click();
        if (!at) await page.keyboard.press('Escape');
      }
      for (const name of names) {
        const unsaid = await answered(page, pick(lang, `${name} watches it now`, `المتابعة الآن لدى ${name}`));
        if (unsaid) return unsaid;
      }
      return null;
    },
  },
  {
    name: 'an owner who wasn’t saved: with another entry’s panel open since, a message names the entry, and Try again leads to it as it stands now',
    story: 'p3-risks/ownerRefused',
    width: 1440,
    run: async (page, lang) => {
      const who = page.getByRole('dialog', { name: pick(lang, 'Who watches it?', 'من يتابعه؟') });
      const people = who.getByRole('listitem').getByRole('button');
      const [main, message] = [page.getByRole('main'), page.getByText(pick(lang, /was to watch it\. Someone else changed it first/, /إسناد متابعته إلى .*غيّر شخص آخر/))];
      const [title, first] = ['The production environment is late because hosting is not approved.', pick(lang, 'Someone changed this entry a moment ago', 'غيّر شخص آخر هذا البند قبل لحظات')];
      await listen(page);
      await main.getByRole('button', { name: pick(lang, 'Give it an owner', 'تعيين مسؤول'), exact: true }).first().click();
      await people.first().click();
      await page.keyboard.press('Escape');
      await main.getByRole('button', { name: 'Integration slips while test environments are unavailable' }).first().click();
      await main.getByRole('button', { name: pick(lang, 'Give it an owner', 'تعيين مسؤول'), exact: true }).first().click();
      await who.waitFor();
      await answers(page);
      await message.waitFor({ timeout: 4000 });
      if (!asWritten(await message.innerText()).includes(title)) return `the message names another entry than "${title}": ${await message.innerText()}`;
      if (await who.getByRole('alert').count()) return 'the panel of the other entry says that it wasn’t saved';
      await page.getByRole('button', { name: pick(lang, 'Try again', 'إعادة المحاولة'), exact: true }).click();
      await who.getByRole('alert').filter({ hasText: first }).waitFor({ timeout: 4000 });
      await people.first().click();
      return answered(page, pick(lang, 'watches it now', 'المتابعة الآن لدى'));
    },
  },
  {
    name: 'one record after another: a lesson that couldn’t be set aside says so in its own panel, and the next one’s says nothing of it',
    story: 'p3-decisions/lessonsLost',
    width: 1440,
    run: async (page, lang) => {
      const panel = page.getByRole('dialog', { name: pick(lang, 'Set the lesson aside?', 'استبعاد الدرس؟') });
      const [first, second] = ['The client’s reviewers were on leave', 'The test data came a week'];
      const open = async (lesson: string) => {
        await page.getByRole('main').getByRole('button', { name: `${pick(lang, 'Not this one', 'ليس هذا')}: ${lesson}` }).click();
        await panel.getByText(lesson).waitFor();
      };
      await open(first!);
      await panel.getByRole('button', { name: pick(lang, 'Set it aside', 'استبعاده'), exact: true }).click();
      await panel.getByRole('alert').waitFor({ timeout: 4000 });
      await page.keyboard.press('Escape');
      await open(second!);
      return (await panel.getByRole('alert').count()) ? `the panel of the second says: ${await panel.getByRole('alert').first().innerText()}` : null;
    },
  },
  {
    name: 'one part after another: the line of a request that couldn’t be saved says so at the line, and the note that is written next says nothing of it',
    story: 'p4-outgoing/lost',
    width: 1440,
    run: async (page, lang) => {
      const line = page.getByRole('dialog', { name: pick(lang, 'Change its line in Documents', 'تغيير سطره في المستندات') });
      await page.getByRole('button', { name: pick(lang, 'More', 'المزيد'), exact: true }).click();
      await page.getByRole('menuitem', { name: pick(lang, 'Change its line in Documents', 'تغيير سطره في المستندات') }).click();
      await line.getByRole('textbox').fill('The design, accepted in February');
      await line.getByRole('button', { name: pick(lang, 'Save the line', 'حفظ السطر'), exact: true }).click();
      await line.getByRole('alert').waitFor({ timeout: 4000 });
      await page.keyboard.press('Escape');
      await line.waitFor({ state: 'detached' });
      await page.getByRole('button', { name: pick(lang, 'Add a note', 'إضافة ملاحظة'), exact: true }).click();
      await page.getByRole('textbox', { name: pick(lang, 'A note to the client', 'ملاحظة إلى العميل') }).waitFor();
      return (await page.getByRole('alert').count()) ? `beside the note stands: ${await page.getByRole('alert').first().innerText()}` : null;
    },
  },
  {
    name: 'one paper after another: the slides that couldn’t be asked for say so on their own page, and the first email’s says nothing of it',
    story: 'p4-kickoff/lost',
    width: 1440,
    run: async (page, lang) => {
      const main = page.getByRole('main');
      await main.getByRole('button', { name: pick(lang, 'Only the slides', 'الشرائح فقط'), exact: true }).click();
      await main.getByRole('alert').waitFor({ timeout: 4000 });
      await main.getByRole('group', { name: pick(lang, 'Which paper', 'أي الورقتين') }).getByRole('button', { name: pick(lang, 'First email', 'أول رسالة'), exact: true }).click();
      await main.getByRole('button', { name: pick(lang, 'Only the email', 'الرسالة فقط'), exact: true }).waitFor();
      return (await main.getByRole('alert').count()) ? `the page of the email says: ${await main.getByRole('alert').first().innerText()}` : null;
    },
  },
  {
    name: 'one panel in the place of another: what went with the first never leaves the keyboard on the page under the second, where Escape isn’t the panel’s',
    story: 'p3-team/corrected',
    width: 1440,
    run: async (page, lang) => {
      const panel = page.getByRole('dialog');
      await panel.getByRole('button', { name: pick(lang, /^Correct /, /^تصحيح بيانات /) }).click();
      await panel.getByRole('textbox').first().fill('Zain Haddad');
      // As a quick press on Undo in the message over it does, which goes with that press: the keyboard is nowhere while the button that saved still looks for a place.
      await page.evaluate(() => {
        const step = () => {
          const at = document.activeElement;
          if (at?.closest('[role="dialog"]') && at.matches('h2')) (at as HTMLElement).blur();
          else requestAnimationFrame(step);
        };
        step();
      });
      await panel.getByRole('button', { name: pick(lang, 'Save', 'حفظ'), exact: true }).click();
      await page.waitForFunction(() => document.activeElement !== document.body && !document.activeElement?.matches('button'), undefined, { timeout: 8000 });
      const under = await page.evaluate(() => (document.activeElement?.closest('[role="dialog"]') ? null : document.activeElement?.textContent));
      if (under !== null) return `the keyboard is on "${under}", under the panel`;
      await page.keyboard.press('Escape');
      await panel.waitFor({ state: 'detached', timeout: 3000 }).catch(() => undefined);
      return (await panel.count()) ? 'Escape leaves the panel open' : null;
    },
  },
  {
    name: 'an owner who wasn’t saved: from another page, the message names the entry, and Try again leads back to it',
    story: 'p3-risks/ownerAway',
    width: 1440,
    run: async (page, lang) => {
      const main = page.getByRole('main');
      const give = main.getByRole('button', { name: pick(lang, 'Give it an owner', 'تعيين مسؤول'), exact: true }).first();
      const who = page.getByRole('dialog', { name: pick(lang, 'Who watches it?', 'من يتابعه؟') });
      await listen(page);
      await give.click();
      await who.getByRole('listitem').getByRole('button').first().click();
      await page.keyboard.press('Escape');
      await main.getByRole('link', { name: pick(lang, 'Full table', 'الجدول الكامل'), exact: true }).click();
      await main.getByRole('table').first().waitFor();
      await answers(page);
      await page.getByText(pick(lang, /hosting is not approved.*was to watch it\. Someone else changed it first/, /hosting is not approved.*إسناد متابعته إلى .*غيّر شخص آخر/)).waitFor({ timeout: 4000 });
      await page.getByRole('button', { name: pick(lang, 'Try again', 'إعادة المحاولة'), exact: true }).click();
      await give.click();
      await who.getByRole('listitem').getByRole('button').first().click();
      return answered(page, pick(lang, 'watches it now', 'المتابعة الآن لدى'));
    },
  },
  {
    name: 'an owner who wasn’t saved: on a phone the message stands on the screen, and Try again opens the panel as the entry stands now',
    story: 'p3-risks/ownerRefused',
    width: 390,
    run: async (page, lang) => {
      const who = page.getByRole('dialog', { name: pick(lang, 'Who watches it?', 'من يتابعه؟') });
      const again = page.getByRole('button', { name: pick(lang, 'Try again', 'إعادة المحاولة'), exact: true });
      await listen(page);
      await page.getByRole('main').getByRole('button', { name: pick(lang, 'Give it an owner', 'تعيين مسؤول'), exact: true }).first().click();
      await who.getByRole('listitem').getByRole('button').first().click();
      await page.keyboard.press('Escape');
      await who.waitFor({ state: 'detached' });
      await answers(page);
      await page.getByText(pick(lang, 'was to watch it', 'كان المطلوب إسناد متابعته')).waitFor({ timeout: 4000 });
      const at = await again.boundingBox();
      if (!at || at.x < 0 || at.x + at.width > 390) return `"Try again" stands at ${JSON.stringify(at)}`;
      await again.click();
      await who.getByRole('alert').filter({ hasText: pick(lang, 'Someone changed this entry a moment ago', 'غيّر شخص آخر هذا البند قبل لحظات') }).waitFor({ timeout: 4000 });
      await who.getByRole('listitem').getByRole('button').first().click();
      return answered(page, pick(lang, 'watches it now', 'المتابعة الآن لدى'));
    },
  },
  {
    name: 'an owner who wasn’t saved: with its panel shut since, a message says so, and Try again sends it again',
    story: 'p3-risks/ownerLost',
    width: 1440,
    run: async (page, lang) => {
      const who = page.getByRole('dialog', { name: pick(lang, 'Who watches it?', 'من يتابعه؟') });
      await listen(page);
      await page.getByRole('main').getByRole('button', { name: pick(lang, 'Give it an owner', 'تعيين مسؤول'), exact: true }).first().click();
      await who.getByRole('listitem').getByRole('button').first().click();
      await page.keyboard.press('Escape');
      await who.waitFor({ state: 'detached' });
      await answers(page);
      await page.getByText(pick(lang, 'was to watch it', 'كان المطلوب إسناد متابعته')).waitFor({ timeout: 4000 });
      await page.getByRole('button', { name: pick(lang, 'Try again', 'إعادة المحاولة'), exact: true }).click();
      return answered(page, pick(lang, 'watches it now', 'المتابعة الآن لدى'));
    },
  },
  ...(['name', 'kind'] as const).map(
    (what): Check => ({
      name: `a late file: the ${what} that somebody gives it while it is still being read stays, with the keyboard, and is what is sent`,
      story: 'p4-documents/here',
      width: 1440,
      run: async (page, lang) => {
        const panel = page.getByRole('dialog', { name: pick(lang, 'Add a file', 'إضافة ملف') });
        const name = panel.getByRole('textbox', { name: pick(lang, 'Its name', 'الاسم'), exact: true });
        await page.evaluate(() => {
          // The app hears of the file only once the check says so, as with a large one, or on a phone that copies it first.
          window.addEventListener(
            'change',
            (e) => {
              const input = e.target as HTMLInputElement;
              if (input.type !== 'file' || input.dataset.there) return;
              e.stopImmediatePropagation();
              window.addEventListener('answer', () => ((input.dataset.there = 'yes'), input.dispatchEvent(new Event('change'))), { once: true });
            },
            true,
          );
          window.fetch = async (_to, asked) => {
            Object.assign(window, { sent: Object.fromEntries([...(asked!.body as FormData)].map(([key, value]) => [key, typeof value === 'string' ? value : value.name])) });
            return new Response('{"id":"00000000-0000-4000-8000-000000000001"}');
          };
        });
        await page.getByRole('button', { name: pick(lang, 'Add a file', 'إضافة ملف'), exact: true }).first().click();
        const chooser = page.waitForEvent('filechooser');
        await panel.getByRole('button', { name: pick(lang, 'Choose the file, or drop it here', 'اختيار الملف أو إفلاته هنا') }).click();
        const file = what === 'name' ? { name: 'en-04-marketing-1.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' } : { name: 'floor_2.png', mimeType: 'image/png' };
        await (await chooser).setFiles({ ...file, buffer: Buffer.from('A file') });
        const there = async () => {
          await page.evaluate(() => window.dispatchEvent(new Event('answer')));
          await panel.getByRole('button', { name: pick(lang, 'Change it', 'تغييره'), exact: true }).waitFor();
          await page.waitForTimeout(400);
        };
        const [half, rest] = pick(lang, ['Marketing', ' services agreement'], ['اتفاقية', ' خدمات التسويق']);
        if (what === 'name') {
          await panel.getByRole('radio', { name: pick(lang, 'Read it', 'قراءته'), exact: true }).click();
          await name.fill(half!);
          await there();
          if ((await name.inputValue()) !== half) return `"${half}" was typed, and once the file is there it is called "${await name.inputValue()}"`;
          await page.keyboard.type(rest!);
          if ((await name.inputValue()) !== `${half}${rest}`) return `what is typed after that goes to ${(await focused(page)).tag} "${(await focused(page)).name}"`;
        } else {
          await panel.getByRole('radio', { name: pick(lang, 'Only keep it', 'حفظه فقط'), exact: true }).click();
          await panel.getByRole('button', { name: pick(lang, 'What it is', 'النوع') }).click();
          await page.getByRole('menuitemradio', { name: pick(lang, 'Drawing', 'مخطط'), exact: true }).click();
          await there();
          await panel.getByRole('textbox', { name: pick(lang, 'In a few words, what is it?', 'ما هذا الملف، بكلمات قليلة؟') }).fill(pick(lang, 'The second floor', 'الطابق الثاني'));
        }
        await panel.getByRole('button', { name: pick(lang, 'Add it', 'إضافته'), exact: true }).click();
        const sent = (await (await page.waitForFunction(() => (window as unknown as { sent?: Record<string, string> }).sent)).jsonValue())!;
        const [title, kind] = what === 'name' ? [`${half}${rest}`, 'annex'] : ['floor 2', 'drawing'];
        if (sent.title !== title || sent.kind !== kind || sent.file !== file.name) return `what is sent is ${JSON.stringify(sent)}`;
        return what === 'kind' && sent.lifecycle !== 'draft' ? `a drawing is sent as ${sent.lifecycle}` : null;
      },
    }),
  ),
  {
    name: 'a late answer: a guide that was added opens for whoever waits where they pressed, and for whoever has closed the panel it is said, with the way to it',
    story: 'p4-knowledge/addSlow',
    width: 1440,
    run: async (page, lang) => {
      const panel = page.getByRole('dialog');
      const [title, body] = [pick(lang, 'Hosting in the Kingdom', 'الاستضافة في المملكة'), pick(lang, 'Ask in the first month.', 'تُطلب في الشهر الأول.')];
      const add = async () => {
        await page.getByRole('main').getByRole('button', { name: pick(lang, 'Add to the Library', 'إضافة إلى المكتبة'), exact: true }).click();
        await panel.getByRole('listitem').filter({ hasText: pick(lang, 'How we do something', 'كيف نعمل شيئًا') }).getByRole('button').click();
        await panel.getByRole('textbox', { name: pick(lang, 'Title', 'العنوان') }).fill(title);
        await panel.getByRole('textbox', { name: lang === 'ar' ? /^كيف نعمل ذلك/ : /^How we do it/ }).fill(body);
        await panel.getByRole('button', { name: pick(lang, 'Add it', 'إضافته'), exact: true }).click();
      };
      await add();
      await answers(page);
      await panel.getByRole('button', { name: pick(lang, 'Change it', 'تعديله'), exact: true }).waitFor();
      await page.keyboard.press('Escape');
      await panel.waitFor({ state: 'detached' });
      await add();
      await page.keyboard.press('Escape');
      await panel.waitFor({ state: 'detached' });
      await answers(page);
      const way = page.getByRole('button', { name: pick(lang, 'Open', 'فتح'), exact: true });
      await way.waitFor();
      if (await panel.count()) return 'it opened for somebody who had closed the panel';
      if (!asWritten((await way.locator('..').innerText()).replace(/[\u2066-\u2069]/g, '')).includes(title)) return `beside the way it says "${await way.locator('..').innerText()}"`;
      await way.click();
      const went = await page.evaluate(() => document.documentElement.dataset.went ?? '');
      return /^\/knowledge\/library\/.+/.test(went) ? null : `the way led to "${went}"`;
    },
  },
  // Whoever is asked to check what they keep in Knowledge finds it on the page they start the day on, whichever that is.
  ...['p1-today/check', 'p1-mine/check', 'p1-all/check', 'p1-sponsor/check', 'p1-observer/check', 'p1-observer/startsCheck'].map((story) => ({
    name: `asked to check it: ${story} says so and opens the item asked about longest`,
    story,
    width: 390,
    run: async (page: Page, lang: Lang) => {
      const line = page.getByRole('link', { name: pick(lang, /to check in Knowledge|^Getting a hosting environment/, /بانتظار مراجعتك في المعرفة|^Getting a hosting environment/) });
      if ((await line.count()) !== 1) return `${await line.count()} lines say so`;
      await line.click();
      const went = await page.evaluate(() => document.documentElement.dataset.went ?? '');
      return went === '/knowledge/library/k1' ? null : `it led to "${went}"`;
    },
  })),
  {
    name: 'the days of a report: what was typed is back when the panel is opened again, and where a colleague stopped them and set others, those stand under it and a second press saves',
    story: 'p4-reports/daysSetAgain',
    width: 1440,
    run: async (page, lang) => {
      const panel = page.getByRole('dialog');
      const change = page.getByRole('button', { name: lang === 'ar' ? /^تغيير مواعيد:/ : /^Change the days of:/ }).first();
      const first = panel.getByRole('textbox', { name: pick(lang, 'The first one', 'أول موعد') });
      const save = panel.getByRole('button', { name: pick(lang, 'Set these days', 'اعتماد هذه المواعيد'), exact: true });
      const mine = pick(lang, '26 March 2027', '26 مارس 2027');
      await change.click();
      await first.fill(mine);
      await page.keyboard.press('Escape');
      await panel.waitFor({ state: 'detached' });
      await page.waitForTimeout(400);
      if (!(await change.evaluate((el) => el === document.activeElement))) return `closed, the keyboard is on ${(await focused(page)).tag} "${(await focused(page)).name}"`;
      await change.click();
      await panel.getByText(pick(lang, 'You wrote this earlier. It isn’t saved yet.', 'هذا ما كتبته من قبل، ولم يُحفظ بعد.')).waitFor();
      if ((await first.inputValue()) !== mine) return `opened again, it holds "${await first.inputValue()}"`;
      await save.click();
      await panel.getByRole('alert').filter({ hasText: pick(lang, 'while you were writing', 'أثناء الكتابة') }).waitFor({ timeout: 3000 });
      if ((await first.inputValue()) !== mine) return 'what was typed is gone';
      const stands = asWritten((await panel.textContent()) ?? '');
      if (!stands.includes(pick(lang, 'Every 3 weeks', 'كل 3 أسابيع')) || !/7[\s\S]{0,3}(April|أبريل)/.test(stands)) return `it doesn’t show the colleague’s days: ${stands.slice(0, 300)}`;
      await save.click();
      return panel.waitFor({ state: 'detached', timeout: 3000 }).then(
        () => null,
        () => 'the second press didn’t save',
      );
    },
  },
  {
    name: 'archive: where a check names six papers, the action leads to their list and not into the first of them, and each opens from there',
    story: 'p4-archive/six',
    width: 390,
    run: async (page, lang) => {
      await page.getByRole('button', { name: pick(lang, 'See which 6', 'عرضها كلها'), exact: true }).focus();
      await page.keyboard.press('Enter');
      const name = pick(lang, 'Milestones with no acceptance', 'معالم بلا قبول مسجَّل');
      await page.waitForFunction((wanted) => document.activeElement?.textContent === wanted, name, { timeout: 3000 });
      if (!(await page.getByRole('heading', { name, exact: true }).evaluate((el) => el.getBoundingClientRect().top >= 0 && el.getBoundingClientRect().bottom < window.innerHeight))) return 'the list isn’t in sight';
      const rows = page.getByRole('list', { name, exact: true }).getByRole('listitem');
      if ((await rows.count()) !== 6) return `${await rows.count()} are named`;
      await page.keyboard.press('Tab');
      const { name: first } = await focused(page);
      return asWritten(first).includes('Project kick-off') ? null : `the next stop is "${first}"`;
    },
  },
  {
    name: 'documents: a file sent in the conversation stands there once, with its day, opens at its message, and isn’t counted with what the archive holds',
    story: 'p4-documents/fullTalked',
    width: 1440,
    run: async (page, lang) => {
      const title = await page.getByRole('heading', { level: 1 }).innerText();
      if (!/\b17\b/.test(title)) return `the page says "${title}"`;
      const shelf = page.getByRole('region', { name: pick(lang, 'In the conversation', 'في المحادثة'), exact: true });
      const files = await shelf.getByRole('listitem').allInnerTexts();
      const said = asWritten(files.join(' | ')).replace(/\s+/g, ' ');
      if (files.length !== 3 || !said.includes(pick(lang, 'Reception screens.jpg 8 March', 'Reception screens.jpg 8 مارس'))) return `the shelf says "${said}"`;
      const way = page.getByRole('main').getByRole('link', { name: 'Signed delivery note.pdf' });
      if ((await way.count()) !== 1) return `it stands there ${await way.count()} times`;
      await way.focus();
      await page.keyboard.press('Enter');
      const went = await page.evaluate(() => document.documentElement.dataset.went ?? '');
      return went === '/run/conversation?message=01a2a6f8-0000-7000-8000-000000000101' ? null : `the way led to "${went}"`;
    },
  },
  ...(['archiving', 'kept'] as const).map(
    (story): Check => ({
      name: `archive: that nobody can remove a message once it is archived is said before it is, ${story === 'archiving' ? 'where the project has a conversation' : 'and not where nothing was written'}`,
      story: `p4-archive/${story}`,
      width: 1440,
      run: async (page, lang) => {
        const panel = page.getByRole('dialog', { name: pick(lang, 'Archive the project', 'أرشفة المشروع') });
        if (story === 'kept') await page.getByRole('button', { name: pick(lang, 'Archive the project', 'أرشفة المشروع'), exact: true }).click();
        await panel.waitFor();
        const says = asWritten(await panel.innerText()).includes(pick(lang, 'Nobody can remove a message from the conversation once the project is archived', 'لا يستطيع أحد إزالة رسالة من المحادثة بعد أرشفة المشروع'));
        return says === (story === 'archiving') ? null : `the panel ${says ? 'says it' : 'says nothing of it'}`;
      },
    }),
  ),
  {
    name: 'archive: one signed copy still to come isn’t counted as kept, and stands over what is in place with the way to add it',
    story: 'p4-archive/toCome',
    width: 390,
    run: async (page, lang) => {
      const title = asWritten(await page.getByRole('heading', { level: 1 }).innerText()).replace(/\s+/g, ' ');
      if (title !== pick(lang, 'Ready to archive, one signed copy still to come', 'المشروع جاهز للأرشفة، ولم تصل بعد نسخة موقَّعة واحدة')) return `the page says "${title}"`;
      if (!(await page.getByText(pick(lang, '9 of 10 checks are in place', 'اكتمل 9 من 10 فحوص')).count())) return 'it isn’t 9 of 10';
      const rows = page.getByRole('list', { name: pick(lang, 'Left open, with a reason', 'بقي مفتوحًا لسبب'), exact: true }).getByRole('listitem');
      if ((await rows.count()) !== 1 || !(await rows.getByRole('button', { name: pick(lang, 'Add the signed copy', 'إضافة النسخة الموقَّعة') }).count())) return `${await rows.count()} stand over what is in place`;
      const kept = await page.getByRole('list', { name: pick(lang, 'In place', 'مكتمل'), exact: true }).getByRole('listitem').count();
      return kept === 9 ? null : `${kept} are in place`;
    },
  },
  {
    name: 'file: a scan opens on a phone where its writing begins, in an Arabic page too',
    story: 'p4-file/scan',
    width: 390,
    run: async (page) => {
      const picture = page.getByRole('main').getByRole('img').first();
      await picture.waitFor();
      // Its writing begins at 53 of 720 across, and it is made wider until that writing fills the phone.
      await page.waitForFunction((el) => el!.getBoundingClientRect().width > 400, await picture.elementHandle(), { timeout: 4000 });
      const { x, width } = (await picture.boundingBox())!;
      const begins = x + (53 / 720) * width;
      return begins > 8 && begins < 60 ? null : `its writing begins at ${Math.round(begins)}`;
    },
  },
  {
    name: 'lesson: made a risk in the words of whoever makes it, never in the lesson’s own, and the page keeps the keyboard at its answer',
    story: 'p4-lesson/apart',
    width: 1440,
    run: async (page, lang) => {
      const lesson = 'Hosting approval took seven weeks, not ten working days.';
      const main = page.getByRole('main');
      await main.getByRole('button', { name: pick(lang, 'Make it a risk', 'تحويله إلى خطر'), exact: true }).click();
      const panel = page.getByRole('dialog');
      const title = panel.getByRole('textbox').first();
      const starts = await title.inputValue();
      if (starts !== pick(lang, `It could happen here too: ${lesson}`, `قد يتكرر هنا: ${lesson}`)) return `it starts as "${starts}"`;
      if (!(await panel.getByRole('textbox').nth(1).inputValue()).startsWith('Send the hosting form')) return 'the lesson’s advice isn’t what is done about it';
      const add = panel.getByRole('button', { name: pick(lang, 'Add the risk', 'إضافة الخطر'), exact: true });
      // The button says that it waits, and a press on it makes nothing.
      await title.fill(lesson.toUpperCase().slice(0, -1));
      await add.press('Enter');
      const made = () => page.evaluate(() => document.documentElement.dataset.made ?? '');
      if (await made()) return `it was made a risk called "${await made()}"`;
      await title.fill('Hosting approval may take weeks longer than clause 4.1 gives');
      await add.click();
      await panel.waitFor({ state: 'detached', timeout: 3000 });
      if ((await made()) !== 'Hosting approval may take weeks longer than clause 4.1 gives') return `it was made a risk called "${await made()}"`;
      await page.waitForFunction(() => document.activeElement !== document.body, null, { timeout: 3000 });
      const says = asWritten(await main.innerText());
      return says.includes(pick(lang, 'A draft of the risk waits in Risks', 'مسودة الخطر في «المخاطر»')) ? null : 'the page doesn’t say what became of it';
    },
  },
  {
    name: 'lesson: pressed in the list of them on All my projects, it is made a risk in a panel that leads back there, and the list is there again at its answer',
    story: 'p1-all/day',
    width: 1440,
    run: async (page, lang) => {
      const all = pick(lang, 'From earlier projects', 'من مشاريع سابقة');
      const risk = pick(lang, 'Make it a risk', 'تحويله إلى خطر');
      const list = page.getByRole('dialog', { name: all, exact: true });
      const panel = page.getByRole('dialog', { name: risk, exact: true });
      await page.getByRole('main').getByRole('button', { name: pick(lang, '3 past lessons', '3 دروس سابقة') }).click();
      await list.getByRole('button', { name: risk, exact: true }).first().click();
      await panel.getByRole('textbox').first().waitFor({ timeout: 3000 });
      await panel.getByRole('button', { name: all, exact: true }).click();
      await list.getByRole('button', { name: risk, exact: true }).first().click();
      await panel.getByRole('textbox').first().fill('The test data may come later than the design needs it');
      await panel.getByRole('button', { name: pick(lang, 'Add the risk', 'إضافة الخطر'), exact: true }).click();
      const told = pick(lang, 'Now a risk', 'أصبح خطرًا مسجّلًا');
      await list.getByText(told, { exact: true }).waitFor({ timeout: 3000 });
      await page.waitForFunction((words) => document.activeElement?.textContent === words, told, { timeout: 3000 }).catch(() => null);
      const on = await focused(page);
      return on.name === told ? null : `the keyboard is at "${on.name.slice(0, 60)}"`;
    },
  },
  ...['p4-lesson/riskHere', 'p4-knowledge/offered', 'p4-pack/gone', 'p4-pack/list'].map((story) => ({
    name: `names: what a press is called starts with the words that stand on it, in ${story}`,
    story,
    width: 1440,
    run: misnamed,
  })),
  {
    name: 'request: a draft says that its milestone has another name in the plan, beside that milestone, and offers it',
    story: 'p4-outgoing/renamed',
    width: 1440,
    run: async (page, lang) => {
      const main = page.getByRole('main');
      if (!(await main.getByText(pick(lang, 'The milestone has another name now', 'تغيّر اسم المَعلَم'), { exact: true }).count())) return 'nothing is said of the other name';
      if (!asWritten(await main.innerText()).includes('The app is live for patients')) return 'it doesn’t say which name that is';
      return (await main.getByRole('button', { name: pick(lang, 'Use that name', 'استخدام هذا الاسم') }).isEnabled()) ? null : 'the new name can’t be taken';
    },
  },
  {
    name: 'lesson: its advice goes into the risk that is here already, after what that says, and one Undo takes both back',
    story: 'p4-lesson/riskHere',
    width: 1440,
    run: async (page, lang) => {
      const [before, advice] = ['Layla asks the client’s IT office for a date.', 'Send the hosting form'];
      const panel = page.getByRole('dialog');
      await panel.getByRole('button', { name: lang === 'ar' ? /^إضافة النصيحة إليه: / : /^Add the advice to it: / }).click();
      await panel.waitFor({ state: 'detached', timeout: 3000 });
      const response = () => page.evaluate(() => document.documentElement.dataset.response ?? '');
      if (!(await response()).startsWith(`${before}\n${advice}`)) return `the risk says "${await response()}"`;
      if (!asWritten(await page.getByRole('main').innerText()).includes(pick(lang, 'Kept for this project', 'محفوظ لهذا المشروع'))) return 'the lesson isn’t kept for this project';
      await page.getByRole('button', { name: pick(lang, 'Undo', 'تراجع') }).first().click();
      await page.waitForFunction((was) => document.documentElement.dataset.response === was, before, { timeout: 3000 }).catch(() => null);
      return (await response()) === before ? null : `after Undo the risk says "${await response()}"`;
    },
  },
  {
    name: 'file: who may see it isn’t written over unseen when a colleague changed it while the panel was open, and what stands can be taken',
    story: 'p4-file/readersMeanwhile',
    width: 1440,
    run: async (page, lang) => {
      await page.getByRole('button', { name: pick(lang, 'Change who can see it', 'تعديل من يراه') }).first().click();
      const panel = page.getByRole('dialog');
      const boxes = panel.getByRole('checkbox');
      const on = () => boxes.evaluateAll((all) => all.map((el) => el.getAttribute('aria-checked') === 'true'));
      const before = await on();
      await boxes.nth(before.indexOf(false)).click();
      await panel.getByRole('button', { name: pick(lang, 'Save who can see it', 'حفظ من يمكنه رؤيته'), exact: true }).click();
      await panel.getByRole('alert').filter({ hasText: pick(lang, 'while you were writing', 'أثناء الكتابة') }).waitFor({ timeout: 3000 });
      const use = panel.getByRole('button', { name: lang === 'ar' ? /^اعتماد المحفوظ الآن/ : /^Use what stands now/ });
      await use.click();
      const now = await on();
      if (now.filter(Boolean).length !== 1) return `${now.filter(Boolean).length} may see it, and the colleague left one`;
      // Its own button has gone, and the keyboard comes at once to the choice that holds what was taken.
      const lands = await page
        .waitForFunction(() => document.activeElement?.matches('[role=dialog] [role=checkbox][aria-checked=true]'), null, { timeout: 400 })
        .then(() => true, () => false);
      return lands ? null : `once what stands is taken, the keyboard is on "${(await focused(page)).name}"`;
    },
  },
  {
    name: 'slides: at the top the keyboard goes to the slide’s title, its place is told, and one that is taken out can be put back',
    story: 'p4-kickoff/slides',
    width: 834,
    run: async (page, lang) => {
      await listen(page);
      const pencil = (n: number) => page.getByRole('main').getByRole('button', { name: pick(lang, `Change slide ${n}`, `تعديل الشريحة ${n}`), exact: true });
      const count = await page.getByRole('main').getByRole('listitem').filter({ has: page.getByRole('heading') }).count();
      await pencil(3).click();
      const panel = page.getByRole('dialog');
      const title = panel.getByRole('textbox').first();
      const name = await title.inputValue();
      const up = panel.getByRole('button', { name: pick(lang, 'Move up', 'نقل إلى أعلى'), exact: true });
      await up.focus();
      await page.keyboard.press('Enter');
      await page.keyboard.press('Enter');
      await page.waitForTimeout(300);
      const on = await title.evaluate((el) => el === document.activeElement);
      if (!on) return `at the top the keyboard is on "${(await focused(page)).name}"`;
      const place = new RegExp(pick(lang, 'Slide 1 of \\d+', 'الشريحة 1 من \\d+'));
      if (!place.test(await heard(page))) return `its place isn’t told: ${(await heard(page)) || 'silence'}`;
      await page.keyboard.press('Enter');
      if (!(await panel.isVisible()) || (await title.inputValue()) !== name) return 'one Enter more did something';
      await panel.getByRole('button', { name: pick(lang, 'Take it out', 'حذفها'), exact: true }).click();
      await panel.waitFor({ state: 'detached', timeout: 2000 });
      const main = page.getByRole('main');
      if (await main.getByText(name, { exact: true }).count()) return 'it is still there';
      await page.getByRole('button', { name: pick(lang, 'Undo', 'تراجع'), exact: true }).first().click();
      await main.getByText(name, { exact: true }).first().waitFor({ timeout: 2000 });
      await pencil(1).click();
      const back = await panel.getByRole('textbox').first().inputValue();
      return back === name ? null : `of ${count} slides the first is "${back}", not "${name}"`;
    },
  },
  {
    name: 'slides: a press on what stands under a full one that is written on lands there, and the slide shuts after it',
    story: 'p4-kickoff/long',
    width: 1440,
    run: async (page) => {
      const slide = page.getByRole('main').getByRole('listitem').filter({ has: page.getByRole('textbox') }).filter({ has: page.getByRole('list') }).nth(1);
      const tall = () => slide.evaluate((el) => el.getBoundingClientRect().height);
      const shut = await tall();
      await slide.getByRole('textbox').nth(1).focus();
      const open = await tall();
      if (open <= shut) return `it is ${open} tall while it is written on, and ${shut} before`;
      const wrong = await pressedUnder(page, slide.getByRole('button', { name: /2\.1/ }).first());
      if (wrong) return wrong;
      await page.waitForTimeout(100);
      return (await tall()) === shut ? null : `it stays ${await tall()} tall`;
    },
  },
  ...([false, true] as const).map(
    (byMenu): Check => ({
      name: byMenu ? 'a panel put away by a way of its own menu: both are on their way out, and the keyboard goes back to what opened the panel' : 'a panel that was still loading when it opened, put away as soon as it is there: the keyboard goes back to what opened it',
      story: 'parts/comes',
      width: 1440,
      run: async (page, lang) => {
        // What leaves stays for as long as the check looks.
        await hold(page);
        const opens = page.getByRole('button', { name: pick(lang, 'Open the guide', 'فتح الدليل'), exact: true });
        await opens.press('Enter');
        await page.getByRole('dialog', { name: pick(lang, 'Guide', 'دليل'), exact: true }).waitFor();
        await page.waitForFunction(() => document.activeElement?.closest('[role=dialog]'));
        await page.evaluate(() => window.dispatchEvent(new Event('it-comes')));
        const panel = page.getByRole('dialog', { name: pick(lang, 'Hosting in the Kingdom', 'الاستضافة في المملكة') });
        await panel.waitFor();
        await page.waitForFunction(() => document.activeElement?.closest('[role=dialog]'));
        if (byMenu) {
          await panel.locator('[aria-haspopup=menu]').press('Enter');
          await menuOnScreen(page);
          await page.getByRole('menuitem', { name: pick(lang, 'Take it out', 'إزالته'), exact: true }).press('Enter');
        } else await page.keyboard.press('Escape');
        await panel.waitFor({ state: 'detached' });
        const leaving = await page.locator('[data-leaving]').count();
        if (!leaving) return 'nothing was on its way out, so nothing was tried';
        await page.waitForTimeout(1500);
        return (await opens.evaluate((el) => el === document.activeElement)) ? null : `with ${leaving} on their way out the keyboard is on ${(await focused(page)).tag} "${(await focused(page)).name.slice(0, 60)}"`;
      },
    }),
  ),
  {
    name: 'a page that didn’t load, read again and lost again: the keyboard goes from the button that went to the words that say so',
    story: 'p4-archive/failed',
    width: 1440,
    run: async (page, lang) => {
      const again = page.getByRole('main').getByRole('button', { name: pick(lang, 'Try again', 'إعادة المحاولة') });
      const node = await again.elementHandle();
      await again.press('Enter');
      await page.waitForFunction((el) => !el!.isConnected, node);
      await again.waitFor();
      return page
        .waitForFunction(() => document.activeElement?.matches('main [role=alert]'), undefined, { timeout: 3000 })
        .then(() => null)
        .catch(async () => `the keyboard is on "${(await focused(page)).name.slice(0, 60)}"`);
    },
  },
  {
    name: 'a page that didn’t load, read again with the pointer and lost again: no ring is drawn around the words that say so',
    story: 'p4-archive/failed',
    width: 1440,
    run: async (page, lang) => {
      await page.getByRole('main').getByRole('button', { name: pick(lang, 'Try again', 'إعادة المحاولة') }).click();
      await page.waitForFunction(() => document.activeElement?.matches('main [role=alert]'), undefined, { timeout: 3000 });
      const ring = await page.evaluate(() => getComputedStyle(document.activeElement!).outlineStyle);
      return ring === 'none' ? null : `its ring is ${ring}`;
    },
  },
  {
    name: 'a file left out of the pack with the pointer while its heading is out of sight: the page stays where it is',
    story: 'p4-pack/course',
    width: 1440,
    run: async (page) => {
      const tick = page.getByRole('main').getByRole('checkbox').last();
      const file = (await tick.getAttribute('aria-label'))!;
      // Under the bar that stays at the top.
      await tick.evaluate((el) => ((el.style.scrollMarginTop = '110px'), el.scrollIntoView({ block: 'start' })));
      const top = (what: string) => page.evaluate((sel) => document.querySelector(sel)!.getBoundingClientRect().top, what);
      const before = await top('main h1');
      await tick.click();
      await page.getByRole('main').getByRole('checkbox', { name: file, exact: true }).waitFor({ state: 'detached' });
      await page.waitForFunction(() => document.activeElement?.matches('main h1, main h2, main h3, main [role=heading]'), undefined, { timeout: 3000 });
      const at = await standsAt(page);
      if (at === null || at >= 0) return `the heading is in sight, ${at} from the top`;
      const after = await top('main h1');
      return after === before ? null : `the page moved by ${Math.round(after - before)}`;
    },
  },
  {
    name: 'a file left out of the pack, and a field gone to before the keyboard has landed: the keyboard stays in the field',
    story: 'p4-pack/course',
    width: 1440,
    run: async (page, lang) => {
      const tick = page.getByRole('main').getByRole('checkbox').first();
      const file = (await tick.getAttribute('aria-label'))!;
      const change = page.getByRole('main').getByRole('button', { name: pick(lang, 'Change it', 'تعديلها'), exact: true });
      await tick.press('Space');
      await page.getByRole('main').getByRole('checkbox', { name: file, exact: true }).waitFor({ state: 'detached' });
      await change.click();
      const field = page.getByRole('dialog').getByRole('textbox').first();
      await field.fill('Everything you accepted is here');
      await page.waitForTimeout(1500);
      if (!(await field.evaluate((el) => el === document.activeElement))) return `the keyboard went to "${(await focused(page)).name.slice(0, 60)}"`;
      return (await field.inputValue()) === 'Everything you accepted is here' ? null : 'the field lost what was written';
    },
  },
  ...([1440, 390] as const).map(
    (width): Check => ({
      name: `a file left out of the pack at ${width}: the keyboard goes to the heading before it, and never to the top of the page`,
      story: 'p4-pack/course',
      width,
      run: async (page) => {
        const tick = page.getByRole('main').getByRole('checkbox').first();
        const file = (await tick.getAttribute('aria-label'))!;
        await tick.press('Space');
        await page.getByRole('main').getByRole('checkbox', { name: file, exact: true }).waitFor({ state: 'detached' });
        return page
          .waitForFunction(() => document.activeElement?.matches('main h1, main h2, main h3, main [role=heading]'), undefined, { timeout: 2000 })
          .then(() => null)
          .catch(async () => `after "${file}" went the keyboard is on "${(await focused(page)).name.slice(0, 60)}"`);
      },
    }),
  ),
  ...besidePanel('the facts', 'p4-facts/kept', ['More for this fact', 'المزيد لهذه المعلومة'], ['It isn’t in the ', 'ليست في ']),
  ...besidePanel('the list of tasks', 'p2-tasks/list', ['Filter', 'تصفية']),
  ...besidePanel('a plan', 'p4-plan/ready', ['Approve version', 'اعتماد النسخة']),
  ...besidePanel('documents', 'p4-documents/list', ['Add a file', 'إضافة ملف']),
  ...besidePanel('a page of tiles', 'p4-reports/next', ['Change the days of', 'تغيير مواعيد']),
  ...besidePanel('the conversation', 'p1-conversation/team', ['Announce', 'إعلان']),
  ...besidePanel('a list with its entry', 'p3-risks/slowOwner', ['Give it an owner', 'تعيين مسؤول']),
  {
    name: 'Plan stands once all of it is there: the changes tried come with the drawing over them, and not under a page that can be pressed by then',
    story: 'p2-plan/coming',
    width: 1440,
    run: async (page) => {
      const main = page.getByRole('main');
      await page.waitForFunction(() => document.documentElement.hasAttribute('data-held'), undefined, { timeout: 3000 });
      await page.waitForTimeout(300);
      // Until then its empty shape stands there, with a dark tile of its own and nothing in it to press.
      const waits = main.getByTestId('loading');
      if (!(await waits.count())) return 'it stands without them';
      const early = await main.locator('a, button, input, [role=button], [role=radio], [tabindex="0"]').count();
      if (early) return `${early} things can be pressed in it while it is on its way`;
      await answers(page);
      await page.waitForFunction(() => !document.querySelector('main [data-testid=loading]'), undefined, { timeout: 3000 });
      // At once, and not a moment later: what comes after the page would move what is being pressed.
      return (await main.getByRole('radiogroup').count()) ? null : 'the page stands and the changes aren’t there';
    },
  },
  {
    name: 'a panel beside a page of tiles: a press with the pointer on what it half covers moves nothing',
    story: 'p4-reports/next',
    width: 1440,
    run: async (page, lang) => {
      await page.getByRole('main').getByRole('button', { name: pick(lang, 'Change the days of', 'تغيير مواعيد') }).first().click();
      const panel = page.getByRole('dialog');
      await panel.waitFor();
      const at = await page.evaluate(() => {
        const rtl = document.documentElement.dir === 'rtl';
        const box = document.querySelector('[role=dialog]')!.getBoundingClientRect();
        const el = [...document.querySelectorAll<HTMLElement>('main a[href], main button, main input')].find((one) => {
          const r = one.getBoundingClientRect();
          return r.width > 0 && (rtl ? r.left < box.right - 8 && r.right > box.right + 24 : r.right > box.left + 8 && r.left < box.left - 24);
        });
        el?.scrollIntoView({ block: 'center' });
        const half = el?.getBoundingClientRect();
        return half ? { x: rtl ? half.right - 8 : half.left + 8, y: half.top + half.height / 2 } : null;
      });
      if (!at) return 'nothing is half covered, so nothing was tried';
      await page.mouse.move(at.x, at.y);
      // Held and let go beside it, so that it takes the keyboard and isn't pressed.
      await page.mouse.down();
      const on = await page.evaluate(() => !!document.activeElement?.closest('main'));
      const moved = await slid(page);
      if (!on) return 'the press didn’t reach the page, so nothing was tried';
      return moved.join() === '0' ? null : `the page moved by ${moved}`;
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

/** What a press did, in the first words that the page has more of than before and the first it has fewer of. */
function changed(before: string, now: string): string {
  const more = (of: string, than: string) => {
    const left = than.split('\n');
    return of.split('\n').find((line) => line.trim() && (left.includes(line) ? void left.splice(left.indexOf(line), 1) : true))?.trim().slice(0, 80);
  };
  const [came, went] = [more(now, before), more(before, now)];
  if (before === now) return 'did nothing';
  return [came && `brought "${came}"`, went && `took away "${went}"`].filter(Boolean).join(' and ') || 'changed the order of things';
}

/** The first line in which two ends differ, for the one who looks into it. The first says where the press led, the second where the keyboard is. */
function parts(enter: string, space: string): string {
  const [one, other] = [enter.split('\n'), space.split('\n')];
  const at = one.findIndex((line, i) => line !== other[i]);
  const i = at < 0 ? one.length : at;
  const says = (lines: string[]) => (i < lines.length ? `"${lines[i]!.trim().slice(0, 80)}"` : 'nothing more');
  return `${i === 0 ? 'it leads' : i === 1 ? 'the keyboard is' : `line ${i + 1} is`} ${says(one)} after Enter and ${says(other)} after Space`;
}

/** How long a press is given: the page is read every so often until two readings in a row are the same, after so long at least and at most. */
interface Patience {
  every: number;
  least: number;
  most: number;
  /** Until the end, the page as it was before the press is no answer: it may be slow to show one. */
  waits?: boolean;
}
const QUICK: Patience = { every: 200, least: 400, most: 3000 };
const SLOW: Patience = { every: 500, least: 2500, most: 8000, waits: true };

/**
 * The page once it stands still after a press. It doesn't yet while something is on its way out, as a menu's words are for
 * a moment, nor while the keyboard is nowhere: what it was on has gone, and what takes it over is still to come.
 */
async function settled(page: Page, before: string, { every, least, most, waits = false }: Patience): Promise<string> {
  const start = Date.now();
  for (let was = ''; ; ) {
    await page.waitForTimeout(every);
    const now = await seen(page);
    const goes = await page.evaluate(() => document.activeElement === document.body || !!document.querySelector('[data-leaving]'));
    const past = Date.now() - start;
    if (past >= most || (past >= least && now === was && !goes && !(waits && now === before))) return now;
    was = now;
  }
}

/** Enter and Space on one of each kind in a story, each on a page nothing was done to yet: they do the same, and neither breaks. */
async function pressedIn(open: () => Promise<Page>, does: Set<string>, holds: Set<string>, patience = QUICK): Promise<string[]> {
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
      const did: string[] = [];
      for (const key of ['Enter', 'Space']) {
        if (!(await stand(page, kind)).length) continue;
        holds.add(kind);
        const before = await seen(page);
        const called = await page.evaluate(() => `"${(document.activeElement!.getAttribute('aria-label') ?? (document.activeElement as HTMLElement).innerText).replace(/\s+/g, ' ').slice(0, 60)}"`);
        await page.keyboard.press(key);
        const now = await settled(page, before, patience);
        after.push(now);
        did.push(`${key} on ${called} ${changed(before, now)}`);
        if (now !== before) does.add(`${key} on a ${kind}`);
        if (broke.length) faults.push(`${key} on a ${kind}: ${broke[0]}`);
        // Where the press led nowhere, the page is as it was.
        if (now === before && !broke.length) continue;
        broke.length = 0;
        await page.close();
        page = await fresh();
      }
      if (after.length === 2 && after[0] !== after[1] && !faults.length) faults.push(`Enter and Space on a ${kind} do two things: ${did.join('; ')}. They part where ${parts(after[0]!, after[1]!)}`);
    }
  } finally {
    await page.close();
  }
  return faults;
}

/** So many pages at once. */
const AT_ONCE = 4;

async function main() {
  const { named: asked, mine } = shareOf(process.argv.slice(2));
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
    for (const check of checks.filter(({ name }) => asked.every((word) => name.includes(word))).filter((_, at) => mine(at))) {
      for (const lang of ['en', 'ar'] as const) {
        const page = await openStory(browser, sheet, { story: check.story, lang, look: check.look ?? 'light', text: check.text ?? 100, width: check.width, height: check.height ?? HEIGHT, still: true, sharp: false }).catch((error: Error) => error);
        if (page instanceof Error) {
          // What is wrong in one story is said, and the others are still asked.
          done([`${check.name} (${lang}): ${page.message.split('\n')[0]!}`]);
          continue;
        }
        page.setDefaultTimeout(5000);
        const wrong = await check.run(page, lang).catch((error: Error) => error.message.split('\n')[0]!);
        done(wrong ? [`${check.name} (${lang}): ${wrong}`] : []);
        await page.close();
      }
    }
    if (!asked.length || asked[0] === 'pressed') {
      const names = (await storyNames(browser, sheet)).filter((name) => !STAND_LATER.includes(name) && asked.slice(1).every((word) => name.includes(word)));
      const does = new Set<string>();
      const holds = new Set<string>();
      const slow: string[] = [];
      const wide = names.flatMap((story) => [1440, 390].map((width) => ({ story, width })));
      const all = wide.filter((_, at) => mine(at));
      const others = wide.filter((_, at) => !mine(at));
      const walked = all.length;
      const opens = ({ story, width }: (typeof wide)[number]) => openStory(browser, sheet, { story, lang: 'en', look: 'light', text: 100, width, height: HEIGHT, still: true, sharp: false });
      const next = async () => {
        for (let one = all.shift(); one; one = all.shift()) {
          const { story, width } = one;
          const press = (patience: Patience) => pressedIn(() => opens(one), does, holds, patience).catch((error: Error) => [error.message.split('\n')[0]!]);
          // On a busy machine one of the two can be slow to show, so what is wrong is tried once more with more time.
          const first = await press(QUICK);
          const wrong = first.length ? await press(SLOW) : [];
          if (first.length && !wrong.length) slow.push(`${story} at ${width}: ${first[0]}`);
          done(wrong.map((words) => `pressed: ${story} at ${width}: ${words}`));
        }
      };
      await Promise.all(Array.from({ length: AT_ONCE }, next));
      // Said on its own, so that a page that is slow to answer a key is seen.
      if (slow.length) console.log(`${slow.length} of ${walked} needed a second try with more time:\n${slow.map((one) => `  ${one}`).join('\n')}`);
      // In many stories a press leads nowhere, so for each kind there has to be one where it is seen to do something.
      // What this part's own stories don't show is looked for in the others' until it is found.
      const kinds = [...holds];
      const unseen = () => kinds.some((kind) => !does.has(`Enter on a ${kind}`) || !does.has(`Space on a ${kind}`));
      if (asked.length < 2) for (let one = others.shift(); one && unseen(); one = others.shift()) await pressedIn(() => opens(one!), does, holds).catch(() => []);
      if (asked.length < 2) for (const kind of kinds) for (const key of ['Enter', 'Space']) done(does.has(`${key} on a ${kind}`) ? [] : [`pressed: ${key} on a ${kind} does nothing in any story`]);
    }
  } finally {
    await browser.close();
  }
  console.log(failed ? `${failed} of ${count} checks by keyboard fail.` : `All ${count} checks by keyboard pass.`);
  if (failed || count === 0) process.exitCode = 1;
}

await main();
