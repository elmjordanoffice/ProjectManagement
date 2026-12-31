/**
 * Holds that what can be pressed answers where it is drawn, for a pointer or a finger: keys and a reader's own list find a
 * button wherever it lies, so nothing else says that another one lies over it.
 *
 *   node sheet/covered.ts                    every story, on a desktop and a phone
 *   node sheet/covered.ts p2-sprint chain    only the stories with one of these in their names
 *   node sheet/covered.ts --part=1/4         one part of them, for machines that share it
 *   node sheet/covered.ts --wide=320,375     at other widths than a desktop's and a phone's
 *
 * Two faults are named: a button or link with something else at its middle, pressed itself or not, and one whose cover, by which
 * a whole row or card is pressed, reaches past that row. A button that stands inside it, as the tick on a picture that opens, may
 * have its middle, as long as its words still answer for it. Where a panel is open only what is in the panel is asked, and what
 * lies under a pane that a person opened beside the page is found again once it is shut. A story that covers something else on
 * purpose says so itself, by name and with the reason (`covering`); a name that nothing covers any longer is a fault too.
 *
 * The stories are opened in dark, where a tile isn't the colour of the page, so one more fault is seen on the way: what stays in
 * its place in a tile while the rest goes by, or fades it out at an edge, in the page's colour and not in the tile's own.
 */
import { chromium, type Browser, type Page } from '@playwright/test';
import { buildSheet } from './build.ts';
import { shareOf } from './part.ts';
import { atRest, openStory, steady, storyNames } from './picture.ts';

const AT_ONCE = 3;
const WIDTHS = [1440, 390];
/** Narrower than this is a phone, which is pressed with a finger. */
const PHONE = 600;

interface Found {
  faults: string[];
  /** What the story covers on purpose, and that it does. */
  meant: string[];
  /** What it says that it covers. */
  covers: string[];
}

const faultsOf = (page: Page): Promise<Found> =>
  page.evaluate(() => {
    const PRESSED = 'a[href], button, [role="button"], [role="link"], [role="menuitem"], [role="menuitemradio"], [role="radio"], [role="tab"], [role="checkbox"], [role="switch"], [role="option"], [role="slider"], input, textarea';
    const said = (el: Element) => (el.getAttribute('aria-label') ?? el.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 60);
    /** Whether what it holds is cut off inside the button, as a small picture of a page is: nothing of it is pressed outside. */
    const cut = (part: Element, el: Element) => {
      for (let up = part.parentElement; up && el.contains(up); up = up.parentElement) if (getComputedStyle(up).overflow !== 'visible') return true;
      return false;
    };
    /** Whether one stands inside another, give or take a tick that hangs over its corner. */
    const inside = (one: Element, other: Element) => {
      const [a, b] = [one.getBoundingClientRect(), other.getBoundingClientRect()];
      return a.left >= b.left - 12 && a.right <= b.right + 12 && a.top >= b.top - 12 && a.bottom <= b.bottom + 12;
    };
    /** Whether a press on some of its words is a press on it. */
    const answers = (el: Element) => {
      const texts = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      const words = document.createRange();
      while (texts.nextNode()) {
        words.selectNode(texts.currentNode);
        for (const { x, y, width, height } of words.getClientRects()) if (width > 4 && el.contains(document.elementFromPoint(x + width / 2, y + height / 2))) return true;
      }
      return false;
    };
    /** Whether it can be seen at all: a bar that is folded keeps its other places for the keyboard, drawn as nothing. */
    const drawn = (el: Element) => {
      const { width, height } = el.getBoundingClientRect();
      if (width < 1 || height < 1) return false;
      for (let up: Element | null = el; up; up = up.parentElement) if (getComputedStyle(up).opacity === '0') return false;
      return true;
    };
    const covers = JSON.parse(document.documentElement.dataset.covers ?? '[]') as string[];
    const meant = new Set<string>();
    const within = [...document.querySelectorAll('[role="dialog"], [role="menu"]')].at(-1) ?? document;
    const faults = new Set<string>();
    for (const el of within.querySelectorAll<HTMLElement>(PRESSED)) {
      if (el.closest('[inert]') || el.matches(':disabled, [aria-disabled="true"]') || !drawn(el)) continue;
      const row = el.closest('[role="listitem"], [role="row"], li')?.getBoundingClientRect();
      const past = row && [...el.querySelectorAll('*')].some((part) => {
        const cover = part.getBoundingClientRect();
        return getComputedStyle(part).position === 'absolute' && (cover.height > row.height + 24 || cover.width > row.width + 24) && !cut(part, el);
      });
      if (past) faults.add(`the cover of "${said(el)}" reaches past its row`);
      el.scrollIntoView({ block: 'center', inline: 'center' });
      // Words that run on over several lines are asked on each of them.
      const pieces = getComputedStyle(el).display === 'inline' ? [...el.getClientRects()].filter((piece) => piece.width >= 1) : [el.getBoundingClientRect()];
      const lies = pieces.map(({ x, y, width, height }) => document.elementFromPoint(x + width / 2, y + height / 2)).find((at) => {
        const over = at?.closest(PRESSED);
        const pane = at?.closest('[role="complementary"]');
        return at && !el.contains(at) && !over?.contains(el) && !(over && inside(over, el) && answers(el)) && !(pane && !pane.contains(el));
      });
      if (!lies) continue;
      const over = lies.closest(PRESSED);
      if (covers.includes(said(el))) {
        meant.add(said(el));
        continue;
      }
      faults.add(`"${said(over ?? lies)}"${over ? '' : ', which is not pressed itself,'} lies over "${said(el)}"`);
    }
    return { faults: [...faults], meant: [...meant], covers };
  });

const patchesOf = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    // The page's own colour, as a browser says it.
    const says = document.body.appendChild(document.createElement('i'));
    says.style.color = document.documentElement.dataset.paper!;
    const paper = getComputedStyle(says).color;
    says.remove();
    const under = (el: Element | null): string | null => {
      if (!el) return null;
      const ground = getComputedStyle(el).backgroundColor;
      return ground.startsWith('rgb(') ? ground : under(el.parentElement);
    };
    const faults = new Set<string>();
    for (const el of document.querySelectorAll<HTMLElement>('body *')) {
      const { position, backgroundColor, backgroundImage } = getComputedStyle(el);
      if (!((position === 'sticky' && backgroundColor === paper) || backgroundImage.includes(paper))) continue;
      const lies = under(el.parentElement);
      if (lies && lies !== paper) faults.add(`"${(el.textContent || el.parentElement!.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60)}" has the page's colour behind it, on a ground of ${lies}`);
    }
    return [...faults];
  });

async function main() {
  const args = process.argv.slice(2);
  const { named: asked, mine } = shareOf(args);
  const widths = args.find((one) => one.startsWith('--wide='))?.slice('--wide='.length).split(',').map(Number) ?? WIDTHS;
  const sheet = await buildSheet();
  const browser: Browser = await chromium.launch(steady);
  const said: string[] = [];
  /** The names a story says it covers, and has not covered at any width yet. */
  const waits = new Map<string, Set<string>>();
  let count = 0;
  try {
    const stories = (await storyNames(browser, sheet)).filter((story) => !asked.length || asked.some((part) => story.includes(part))).filter((_, at) => mine(at));
    const jobs = stories.flatMap((story) => widths.map((width) => ({ story, width })));
    await Promise.all(
      Array.from({ length: AT_ONCE }, async () => {
        for (let job = jobs.shift(); job; job = jobs.shift()) {
          const page = await openStory(browser, sheet, { ...job, lang: 'en', look: 'dark', text: 100, height: 900, still: true, sharp: false, touch: job.width < PHONE }).catch((error: Error) => error);
          if (page instanceof Error) {
            // What is wrong in one story is said, and the others are still asked.
            said.push(page.message);
            continue;
          }
          await atRest(page);
          const patches = await patchesOf(page);
          const { faults, meant, covers } = await faultsOf(page);
          for (const fault of [...faults, ...patches]) said.push(`${job.story} at ${job.width}: ${fault}`);
          const left = waits.get(job.story) ?? new Set(covers);
          for (const name of meant) left.delete(name);
          waits.set(job.story, left);
          count += 1;
          await page.context().close();
        }
      }),
    );
  } finally {
    await browser.close();
  }
  for (const [story, left] of waits) for (const name of left) said.push(`${story}: it says that "${name}" is covered on purpose, and nothing lies over it`);
  for (const fault of said) console.log(fault);
  console.log(said.length ? `${said.length} things are covered, or stand on the page's colour in a tile.` : `In ${count} pictures everything that can be pressed answers where it is drawn, and nothing has the page's colour behind it in a tile.`);
  if (said.length || count === 0) process.exitCode = 1;
}

await main();
