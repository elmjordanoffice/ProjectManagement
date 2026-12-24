/**
 * Reads where every word of the drawings stands, at the widths where their forms change, in both languages and at twice the text.
 *
 *   node sheet/words.ts                 every drawing of dates, people and work, and every part of a tile
 *   node sheet/words.ts slip/line       the stories named, or every story of a track with `slip/`
 *
 * No word may lie on another. And a window that was pulled wide and narrow in quick steps must show what one opened at that
 * width shows: a drawing measures its own words, and one measured on the way must not stay. The run fails where either is not so.
 */
import { fileURLToPath } from 'node:url';
import { chromium, type Browser, type Page } from '@playwright/test';
import { buildSheet } from './build.ts';
import type { View } from './options.ts';
import { atRest, openStory, steady, storyNames } from './picture.ts';

const TRACKS = ['slip/', 'chain/', 'look-parts/'];
const WIDTHS = [1240, 1000, 820, 680, 390, 320] as const;
const TEXTS = [100, 200] as const;
/** Quick steps over the edges between a phone, a tablet and a desktop, each ending at a width that a fresh page is held to. */
const PULLS: readonly (readonly number[])[] = [
  [1240, 1080, 760, 390],
  [390, 720, 1000, 1240],
  [820, 1240, 640, 820],
];
/** How many views are read at a time. */
const AT_ONCE = 4;
/** How long a pulled window has to end as the fresh one: a drawing of two hundred dates takes a second to measure on a busy machine. */
const ENDS_WITHIN = 8000;
const HEIGHT = 900;

/** One line of one piece of text, by its letters and not by the room its line is given. */
interface Line {
  words: string;
  /** In a panel, which stands over the page and covers what is under it. */
  over: boolean;
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Every line of words there is to see. What is only measured, and what has not come in yet, isn't there. */
function lines(page: Page): Promise<Line[]> {
  return page.evaluate(() => {
    const seen = (el: Element | null): boolean => !el || (!el.matches('[inert], [data-gauge], [style*="clip-path"]') && getComputedStyle(el).opacity !== '0' && seen(el.parentElement));
    const found: Line[] = [];
    const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, (node) => (node.textContent?.trim() && !node.parentElement!.closest('script, style') ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT));
    for (let node = texts.nextNode(); node; node = texts.nextNode()) {
      if (!seen(node.parentElement)) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      for (const { x, y, width, height } of range.getClientRects()) if (width > 1) found.push({ words: node.textContent!.trim(), over: !!node.parentElement!.closest('[role=dialog], [role=complementary]'), x, y: y + height * 0.2, width, height: height * 0.6 });
    }
    return found;
  });
}

const shared = (a: number, b: number, c: number, d: number) => Math.min(a + b, c + d) - Math.max(a, c);

/** The pairs of lines that lie on each other. A pixel is let off, as letters are never as wide as their box. */
function meeting(all: readonly Line[]): string[] {
  return all.flatMap((a, i) => all.slice(i + 1).filter((b) => a.over === b.over && shared(a.x, a.width, b.x, b.width) > 1 && shared(a.y, a.height, b.y, b.height) > 1).map((b) => `"${a.words}" lies on "${b.words}"`));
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

function jobsFor(browser: Browser, sheet: string, story: string): Job[] {
  return (['en', 'ar'] as const).flatMap((lang) => {
    const open = (width: number, text: number, touch?: boolean) => openStory(browser, sheet, { story, lang, look: 'light' as View['look'], text, width, height: HEIGHT, still: true, sharp: false, touch });
    const still = TEXTS.flatMap((text) =>
      WIDTHS.map((width): Job => ({
        view: `${story} ${width} ${lang} ${text}%`,
        read: async () => {
          const page = await open(width, text);
          const all = await lines(page);
          await page.close();
          return all.length ? meeting(all) : ['no words were found'];
        },
      })),
    );
    const pulled = PULLS.map((steps): Job => ({
      view: `${story} ${lang}, pulled ${steps.join(' to ')}`,
      read: async () => {
        const [page, fresh] = await Promise.all([open(steps[0]!, 100, true), open(steps.at(-1)!, 100, true)]);
        for (const width of steps.slice(1)) await page.setViewportSize({ width, height: HEIGHT });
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

async function main() {
  const asked = process.argv.length > 2 ? process.argv.slice(2) : TRACKS;
  const sheet = await buildSheet();
  const browser = await chromium.launch(steady);
  const faults: string[] = [];
  let count = 0;
  try {
    const known = await storyNames(browser, sheet);
    const stories = known.filter((name) => asked.some((one) => (one.endsWith('/') ? name.startsWith(one) : name === one)));
    if (stories.length === 0) throw new Error(`No story called ${asked.join(', ')}. There are: ${known.join(', ')}`);
    const jobs = stories.flatMap((story) => jobsFor(browser, sheet, story));
    count = jobs.length;
    await Promise.all(
      Array.from({ length: AT_ONCE }, async () => {
        for (let job = jobs.shift(); job; job = jobs.shift()) {
          const wrong = await job.read().catch((error: Error) => [error.message]);
          if (wrong.length) faults.push(`${job.view}: ${wrong.slice(0, 4).join('; ')}${wrong.length > 4 ? `; and ${wrong.length - 4} more` : ''}`);
        }
      }),
    );
  } finally {
    await browser.close();
  }
  for (const fault of faults.sort()) console.log(fault);
  console.log(faults.length ? `Words are out of place in ${faults.length} of ${count} views.` : `Every word stands clear and in its place, in ${count} views.`);
  if (faults.length) process.exitCode = 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
