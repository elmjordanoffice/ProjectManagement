/**
 * Reads where every word of the drawings stands, at the widths where their forms change, in both languages and at twice the text.
 *
 *   node sheet/words.ts                 every drawing of dates, people and work, and every part of a tile
 *   node sheet/words.ts slip/line       the stories named, or every story of a track with `slip/`
 *   node sheet/words.ts --large         every page there is, or the stories named, at twice the text alone
 *   node sheet/words.ts --pages         every page there is, or the stories named, at the usual text alone
 *   node sheet/words.ts --part=1/4      one part of what it would read, for machines that share it
 *
 * No word may lie on another, none may be cut by the box it stands in, and none of a heading may be broken inside itself. And a window that was pulled wide and narrow in quick steps must show what one opened at that
 * width shows: a drawing measures its own words, and one measured on the way must not stay. The run fails where either is not so.
 */
import { fileURLToPath } from 'node:url';
import { chromium, type Browser, type Page } from '@playwright/test';
import { buildSheet } from './build.ts';
import type { View } from './options.ts';
import { shareOf } from './part.ts';
import { atRest, openStory, steady, storyNames } from './picture.ts';

const TRACKS = ['slip/', 'chain/', 'look-parts/'];
const WIDTHS = [1240, 1000, 820, 680, 390, 320] as const;
const TEXTS = [100, 200] as const;
/** Stories with no word in them: a drawing of lines, and the logo alone while the app opens. Of any other story that shows none, the page didn't come. */
const WORDLESS: ReadonlySet<string> = new Set(['base/lines', 'p5-sign-in/opening']);
/** Quick steps over the edges between a phone, a tablet and a desktop, each ending at a width that a fresh page is held to. */
const PULLS: readonly (readonly number[])[] = [
  [1240, 1080, 760, 390],
  [390, 720, 1000, 1240],
  [820, 1240, 640, 820],
];
/** And one pulled wide by a hand that rests on the way, so that all it had at a narrower width was drawn there: what was cut must come back. */
const WIDENED: readonly number[] = [390, 820, 1240];
/** How many views are read at a time. */
const AT_ONCE = 4;
/** How long a pulled window has to end as the fresh one: a drawing of two hundred dates takes a second to measure on a busy machine. */
const ENDS_WITHIN = 8000;
const HEIGHT = 900;
/** Every page is read at twice the text at the widths where its form changes: a wide window, a tablet, a phone and a narrow one. */
const LARGE_WIDTHS = [1240, 820, 390, 320] as const;
/** And at the usual text at the narrowest desktop, a tablet, the narrowest tablet and a phone: where columns have the least room beside each other. */
const PAGE_WIDTHS = [1100, 820, 700, 390] as const;
/** What is read of a story: the drawings in every way, a page standing still at one size of text. */
type Reads = 'drawings' | 'large' | 'pages';
const STILL: Record<Reads, { texts: readonly number[]; widths: readonly number[] }> = {
  drawings: { texts: TEXTS, widths: WIDTHS },
  large: { texts: [200], widths: LARGE_WIDTHS },
  pages: { texts: [100], widths: PAGE_WIDTHS },
};

/** One line of one piece of text, by its letters and not by the room its line is given. */
interface Line {
  words: string;
  /** The bar or the panel it stands in, which stands over the page and covers what passes under it: 0 is the page. */
  over: number;
  /** The part that moves under the finger it stands in, and as much of its height as is seen there just now: past that part's edge nothing is. */
  part: number;
  shown: { y: number; height: number };
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * A long list doesn't draw the rows far from the window (`content-visibility: auto`): each keeps the room it is likely to
 * take, and its words are laid out in it all the same where they are asked for, a line too many over the row after it. Nobody
 * sees that, as a row has its own height by the time it is in sight. So every such row, in whatever list, is read as it is
 * then: at the height its words take, still held in its own box.
 */
async function inSight(page: Page): Promise<void> {
  const far = await page.evaluate(() => {
    const rows = [...document.querySelectorAll<HTMLElement>('body *')].filter((el) => getComputedStyle(el).contentVisibility === 'auto');
    for (const { style } of rows) {
      style.contentVisibility = 'visible';
      style.contain = 'layout style paint';
    }
    return rows.length;
  });
  if (far) await atRest(page);
}

/** Every line of words there is to see. What is only measured, and what has not come in yet, isn't there. */
function lines(page: Page): Promise<Line[]> {
  return page.evaluate(() => {
    const seen = (el: Element | null): boolean => !el || (!el.matches('[inert], [data-gauge], [style*="clip-path"]') && getComputedStyle(el).opacity !== '0' && seen(el.parentElement));
    const found: Line[] = [];
    // A bar that keeps its place while the page passes under it, whatever sticks, a panel, a menu and the short messages at the foot.
    const covers = (el: Element | null): Element | null => named(el) ?? ownBar(el);
    const named = (el: Element | null): Element | null =>
      !el || el.matches('[role=menu]') || (el.matches('[aria-live]') && laid(el)) || getComputedStyle(el).position === 'sticky' || (el.matches('[role=dialog], [role=complementary], nav, header, [role=navigation], [role=banner]') && stays(el)) ? el : named(el.parentElement);
    // A page's own bars have no such name: they are laid over the page, and stand in none of the parts of it that scroll.
    const ownBar = (el: Element | null, bar: Element | null = null): Element | null =>
      !el || scrolls(el) ? null : el.matches('main, [role=main]') ? bar : ownBar(el.parentElement, laid(el) ? el : bar);
    const laid = (el: Element) => /fixed|absolute|sticky/.test(getComputedStyle(el).position);
    const stays = (el: Element) => [el, el.parentElement, el.parentElement?.parentElement].some((one) => !!one && laid(one));
    const scrolls = (el: Element) => /auto|scroll/.test(getComputedStyle(el).overflowY) && el.scrollHeight > el.clientHeight + 1;
    const bars: Element[] = [];
    const over = (el: Element | null) => {
      const bar = covers(el);
      if (!bar) return 0;
      if (!bars.includes(bar)) bars.push(bar);
      return bars.indexOf(bar) + 1;
    };
    const moves = (el: Element | null): Element | null => (!el || el === document.body || scrolls(el) ? el : moves(el.parentElement));
    const parts: Element[] = [];
    const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, (node) => (node.textContent?.trim() && !node.parentElement!.closest('script, style') ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT));
    for (let node = texts.nextNode(); node; node = texts.nextNode()) {
      if (!seen(node.parentElement)) continue;
      const mover = moves(node.parentElement);
      const part = !mover || mover === document.body ? null : mover;
      if (part && !parts.includes(part)) parts.push(part);
      const shown = part?.getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(node);
      for (const { x, y, width, height } of range.getClientRects()) {
        const [top, foot] = [y + height * 0.2, y + height * 0.8];
        const seenTop = Math.max(top, shown?.top ?? top);
        const seenFoot = Math.min(foot, shown?.bottom ?? foot);
        if (width > 1) found.push({ words: node.textContent!.trim(), over: over(node.parentElement), part: part ? parts.indexOf(part) + 1 : 0, shown: { y: seenTop, height: seenFoot - seenTop }, x, y: top, width, height: foot - top });
      }
    }
    return found;
  });
}

/** Words whose tops or feet are cut by a box that shows only a part and can't be moved. `openStory` holds the sides. */
function cutShort(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const drawn = (el: Element | null): boolean => !el || (!el.matches('[inert], [data-gauge], [style*="clip-path"]') && getComputedStyle(el).opacity !== '0' && drawn(el.parentElement));
    const bounds = (el: Element | null): DOMRect | null => {
      if (!el || el === document.body) return null;
      const { overflowY } = getComputedStyle(el);
      if (/auto|scroll/.test(overflowY)) return null;
      return /hidden|clip/.test(overflowY) ? el.getBoundingClientRect() : bounds(el.parentElement);
    };
    const cut = new Set<string>();
    const range = document.createRange();
    const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, (node) => (node.textContent?.trim() && !node.parentElement!.closest('script, style') ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT));
    for (let node = texts.nextNode(); node; node = texts.nextNode()) {
      const box = bounds(node.parentElement);
      if (!box || !drawn(node.parentElement)) continue;
      range.selectNodeContents(node);
      for (const { y, width, height } of range.getClientRects()) {
        const over = Math.max(box.top - (y + height * 0.2), y + height * 0.8 - box.bottom);
        if (width > 1 && over > 1) cut.add(`"${node.textContent!.trim().slice(0, 60)}" is cut by ${Math.round(over)} in height`);
      }
    }
    return [...cut];
  });
}

/** Words of a heading that are broken inside themselves, as "Commitment" and an "s" under it: there the heading had no room for its longest word. */
function broken(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const drawn = (el: Element | null): boolean => !el || (!el.matches('[inert], [data-gauge], [style*="clip-path"]') && getComputedStyle(el).opacity !== '0' && drawn(el.parentElement));
    const found = new Set<string>();
    const range = document.createRange();
    for (const heading of document.querySelectorAll('h1, h2, h3, h4, [role=heading]')) {
      if (!drawn(heading)) continue;
      const texts = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
      for (let node = texts.nextNode(); node; node = texts.nextNode()) {
        for (const { index, 0: word } of (node.textContent ?? '').matchAll(/[\p{L}\p{M}\p{N}]+/gu)) {
          range.setStart(node, index);
          range.setEnd(node, index + word.length);
          const lines = new Set([...range.getClientRects()].filter(({ width }) => width > 1).map(({ top }) => Math.round(top)));
          if (lines.size > 1) found.add(`"${word}" is broken in "${heading.textContent!.trim().slice(0, 60)}"`);
        }
      }
    }
    return [...found];
  });
}

const shared = (a: number, b: number, c: number, d: number) => Math.min(a + b, c + d) - Math.max(a, c);

/** How much of their heights two lines share. What moves with a line meets the whole of it; anything else only what is seen of it, as a line half under a head covers nothing there. */
const over = (a: Line, b: Line) => (a.part === b.part ? shared(a.y, a.height, b.y, b.height) : shared(a.shown.y, a.shown.height, b.shown.y, b.shown.height));

/** The pairs of lines that lie on each other. A pixel is let off, as letters are never as wide as their box. */
function meeting(all: readonly Line[]): string[] {
  return all.flatMap((a, i) => all.slice(i + 1).filter((b) => a.over === b.over && shared(a.x, a.width, b.x, b.width) > 1 && over(a, b) > 1).map((b) => `"${a.words}" lies on "${b.words}"`));
}

/** What stands elsewhere in one than in the other. */
function moved(is: readonly Line[], should: readonly Line[]): string[] {
  const place = ({ words, x, y }: Line) => `"${words}" at ${Math.round(x)}, ${Math.round(y)}`;
  if (is.length !== should.length) return [`${is.length} lines of words, and ${should.length} when it opens there`];
  return is.flatMap((line, i) => {
    const other = should[i]!;
    return line.words === other.words && Math.abs(line.x - other.x) < 1.5 && Math.abs(line.y - other.y) < 1.5 ? [] : [`${place(line)}, and ${place(other)} when it opens there`];
  });
}

interface Job {
  view: string;
  read: () => Promise<string[]>;
}

function jobsFor(browser: Browser, sheet: string, story: string, reads: Reads): Job[] {
  return (['en', 'ar'] as const).flatMap((lang) => {
    const open = (width: number, text: number, touch?: boolean) => openStory(browser, sheet, { story, lang, look: 'light' as View['look'], text, width, height: HEIGHT, still: true, sharp: false, touch });
    const still = STILL[reads].texts.flatMap((text) =>
      STILL[reads].widths.map((width): Job => ({
        view: `${story} ${width} ${lang} ${text}%`,
        read: async () => {
          const page = await open(width, text);
          await inSight(page);
          const [all, wrong] = [await lines(page), [...(await cutShort(page)), ...(await broken(page))]];
          await page.close();
          return all.length || WORDLESS.has(story) ? [...wrong, ...meeting(all)] : ['no words were found'];
        },
      })),
    );
    if (reads !== 'drawings') return still;
    const pulled = [...PULLS, WIDENED].map((steps): Job => ({
      view: `${story} ${lang}, ${steps === WIDENED ? 'widened' : 'pulled'} ${steps.join(' to ')}`,
      read: async () => {
        const [page, fresh] = await Promise.all([open(steps[0]!, 100, true), open(steps.at(-1)!, 100, true)]);
        for (const width of steps.slice(1)) {
          await page.setViewportSize({ width, height: HEIGHT });
          if (steps === WIDENED) await atRest(page);
        }
        await atRest(page);
        const should = await lines(fresh);
        const until = Date.now() + ENDS_WITHIN;
        let wrong = moved(await lines(page), should);
        while (wrong.length && Date.now() < until) {
          await page.waitForTimeout(250);
          wrong = moved(await lines(page), should);
        }
        await Promise.all([page.close(), fresh.close()]);
        return wrong;
      },
    }));
    return [...still, ...pulled];
  });
}

/** A page that never answers is a fault of its own, and doesn't hold up the views after it. */
const READ_WITHIN = 4 * 60_000;
async function inTime<T>(reading: Promise<T>): Promise<T> {
  let late: NodeJS.Timeout | undefined;
  const limit = new Promise<never>((_, reject) => {
    late = setTimeout(() => reject(new Error(`it could not be read in ${READ_WITHIN / 60_000} minutes`)), READ_WITHIN);
  });
  return Promise.race([reading, limit]).finally(() => clearTimeout(late));
}

async function main() {
  const reads: Reads = process.argv.includes('--large') ? 'large' : process.argv.includes('--pages') ? 'pages' : 'drawings';
  const { named, mine } = shareOf(process.argv.slice(2));
  const asked = named.length ? named : reads === 'drawings' ? TRACKS : [''];
  const sheet = await buildSheet();
  const browser = await chromium.launch(steady);
  const faults: string[] = [];
  const took: { view: string; seconds: number }[] = [];
  let count = 0;
  const saying = setInterval(() => console.log(`${took.length} of ${count} views read.`), 5 * 60_000);
  try {
    const known = await storyNames(browser, sheet);
    const stories = known.filter((name) => asked.some((one) => (one === '' || one.endsWith('/') ? name.startsWith(one) : name === one)));
    if (stories.length === 0) throw new Error(`No story called ${asked.join(', ')}. There are: ${known.join(', ')}`);
    const jobs = stories.filter((_, at) => mine(at)).flatMap((story) => jobsFor(browser, sheet, story, reads));
    count = jobs.length;
    await Promise.all(
      Array.from({ length: AT_ONCE }, async () => {
        for (let job = jobs.shift(); job; job = jobs.shift()) {
          const from = Date.now();
          const wrong = await inTime(job.read()).catch((error: Error) => [error.message]);
          took.push({ view: job.view, seconds: Math.round((Date.now() - from) / 1000) });
          if (!wrong.length) continue;
          // Said at once, so that a run that is stopped has said what it found.
          faults.push(job.view);
          console.log(`${job.view}: ${wrong.slice(0, 4).join('; ')}${wrong.length > 4 ? `; and ${wrong.length - 4} more` : ''}`);
        }
      }),
    );
  } finally {
    clearInterval(saying);
    await browser.close();
  }
  const slowest = took.sort((a, b) => b.seconds - a.seconds).slice(0, 5);
  console.log(`The slowest: ${slowest.map(({ view, seconds }) => `${view} (${seconds} s)`).join(', ')}.`);
  console.log(faults.length ? `Words are out of place in ${faults.length} of ${count} views.` : `Every word stands clear and in its place, in ${count} views.`);
  if (faults.length) process.exitCode = 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
