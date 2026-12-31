/**
 * Reads every word and every mark that stands on glass, over the page and over the hardest things that could pass under it.
 *
 *   node sheet/contrast.ts            every pane of the frame, both appearances, both languages
 *   node sheet/contrast.ts --all      and the least contrast of each view, not only what fails
 *   node sheet/contrast.ts p4-knowledge/offered    the frame over the stories named, wide and on a phone, or over every story of a track with `p4-`
 *
 * What is behind a word is photographed with the words taken away, and the word's own colour is held against the lightest
 * and the darkest of it. Words need 4.5 to 1, and marks that say something 3 to 1. The run fails where one has less.
 */
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { chromium, type Browser, type Page } from '@playwright/test';
import { buildSheet } from './build.ts';
import type { View } from './options.ts';
import { atRest, openStory, steady, storyNames } from './picture.ts';

interface Seat {
  story: string;
  width: number;
  scrolled?: number;
}

/**
 * Each view, and how far its page is scrolled, so that a page's words and marks stand under a phone's bars. Those are read twice:
 * as they are after a scroll down, when they have made room for the page, and once they are back over it after a scroll up.
 */
const VIEWS: readonly Seat[] = [
  { story: 'look-today/page', width: 1440 },
  { story: 'look-today/page', width: 820, scrolled: 300 },
  { story: 'look-today/page', width: 390, scrolled: 300 },
  { story: 'frame/today', width: 1440 },
  { story: 'frame/projects', width: 1440 },
  { story: 'frame/deputy', width: 1440 },
  { story: 'frame/search-judged', width: 1440 },
  { story: 'glass/task', width: 1440 },
  { story: 'frame/today', width: 820 },
  { story: 'glass/long', width: 390, scrolled: 300 },
  // A deeper page has the way back before a phone's two pieces, on the strip where the page fades.
  { story: 'frame/plan', width: 390, scrolled: 300 },
  { story: 'frame/projects', width: 390 },
  { story: 'frame/deputy', width: 390 },
  { story: 'frame/search', width: 390 },
  { story: 'glass/task', width: 390 },
];
/** Behind the glass: what is there, then the hardest there is. */
const BEHIND = ['the page', '#1D1D1F', '#FFFFFF', '#FF5F1A', '#6E4BD8'] as const;
/** The brand's orange, the same in light and in dark. */
const BRAND = ['rgb(255, 95, 26)'];
/** How many views are read at a time. */
const AT_ONCE = 4;

type Colour = [red: number, green: number, blue: number];
type Box = [x: number, y: number, width: number, height: number];
interface Seen {
  words: string;
  /** Its colour; a mark with an edge has two, and is seen by either. */
  colours: Colour[];
  /** What stands behind it: a word's whole box, or points of a mark that nothing lies over. */
  boxes: Box[];
  needs: number;
}

const luminance = (colour: Colour) => {
  const [r, g, b] = colour.map((part) => (part / 255 <= 0.03928 ? part / 255 / 12.92 : ((part / 255 + 0.055) / 1.055) ** 2.4)) as Colour;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (one: Colour, other: Colour) => {
  const [light, dark] = [luminance(one), luminance(other)].sort((a, b) => b - a) as [number, number];
  return (light + 0.05) / (dark + 0.05);
};

/** Finds what stands on glass, takes it out of the picture, and leaves its ground. What a panel dims behind it isn't there to be read. */
function find(page: Page): Promise<Seen[]> {
  return page.evaluate((brand) => {
    const panes = [...document.querySelectorAll<HTMLElement>('[data-glass]')].map((ground) => ground.parentElement!);
    // A phone's bar is a strip where the page fades, and holds two panes: what is in one belongs to that.
    const paneOf = (el: Element | undefined) => panes.findLast((pane) => pane.contains(el ?? null));
    const numbers = (colour: string) => (colour.match(/[\d.]+/g) ?? []).map(Number);
    const solid = (colour: string) => colour.startsWith('rgb') && (numbers(colour)[3] ?? 1) > 0.95;
    const loose = document.createElement('style');
    loose.textContent = '[data-glass] ~ * *, [data-glass] ~ * { pointer-events: auto !important }';
    document.head.append(loose);
    // The rim is the last layer of a pane, over all it holds.
    const rims = new Set(panes.map((pane) => pane.lastElementChild));
    const over = (x: number, y: number) => document.elementsFromPoint(x, y).filter((one) => !rims.has(one));
    const seen: Seen[] = [];
    const add = (words: string, colours: string[], boxes: Box[], needs: number) => {
      const read = colours.filter(solid).map((colour) => numbers(colour).slice(0, 3) as Colour);
      if (read.length && boxes.length) seen.push({ words, colours: read, boxes, needs });
    };
    /** Whether the edge of what scrolls runs through the words. They are read once they are whole, and past that edge something else stands. */
    const halved = (el: Element | null, at: DOMRect): boolean => {
      if (!el || panes.includes(el as HTMLElement)) return false;
      const box = el.getBoundingClientRect();
      return (getComputedStyle(el).overflowY !== 'visible' && (at.top < box.top - 1 || at.bottom > box.bottom + 1)) || halved(el.parentElement, at);
    };
    const word = (el: Element, at: DOMRect, words: string, colour: string) => {
      const [middle, line] = [at.x + at.width / 2, at.y + at.height / 2];
      const here = over(middle, line);
      if (at.width < 2 || at.height < 2 || halved(el.parentElement, at) || !here.includes(el) || paneOf(here[0]) !== paneOf(el)) return;
      // A menu that is open may lie over one end of them. They are read as far as they are seen, up to its rim.
      const bare = (x: number) => paneOf(over(x, line)[0]) === paneOf(el);
      let [from, to] = [at.x, at.right];
      while (from < middle && !bare(from)) from += 2;
      while (to > middle && !bare(to)) to -= 2;
      if (from > at.x) from += 2;
      if (to < at.right) to -= 2;
      add(words, [colour], [[from, at.y + 1, to - from, at.height - 2]], 4.5);
    };
    // What has made room for the page is not there to be read: a bar that faded, a tab folded into another.
    const shown = (el: Element) => el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
    for (const pane of panes) {
      const texts = document.createTreeWalker(pane, NodeFilter.SHOW_TEXT);
      for (let node = texts.nextNode(); node; node = texts.nextNode()) {
        const el = node.parentElement!;
        // A button that waits for something is let off, as the guidelines let it off.
        if (!node.textContent?.trim() || paneOf(el) !== pane || !shown(el) || el.closest('[aria-disabled=true]')) continue;
        const range = document.createRange();
        range.selectNodeContents(node);
        word(el, range.getBoundingClientRect(), node.textContent.trim(), getComputedStyle(el).color);
      }
      for (const field of pane.querySelectorAll<HTMLInputElement>('input, textarea')) {
        if (!field.placeholder || field.value || !shown(field)) continue;
        // Its words stand on one line, in the middle of a field for one line and at the head of a longer one. The field's own edge is around them, not behind them.
        const [all, { lineHeight, paddingTop }] = [field.getBoundingClientRect(), getComputedStyle(field)];
        const line = Math.min(all.height, parseFloat(lineHeight) || all.height);
        const top = field instanceof HTMLTextAreaElement ? all.y + parseFloat(paddingTop) : all.y + (all.height - line) / 2;
        word(field, new DOMRect(all.x, top, all.width, line), field.placeholder, getComputedStyle(field, '::placeholder').color);
      }
      for (const mark of pane.querySelectorAll<SVGGraphicsElement>('svg :is(path, rect, circle, ellipse, line)')) {
        const { fill, stroke, strokeWidth } = getComputedStyle(mark);
        // A line as thin as a hair parts things and says nothing.
        if (paneOf(mark) !== pane || !shown(mark) || mark.closest('[aria-disabled=true], defs, mask') || (fill === 'none' && parseFloat(strokeWidth) < 1.25)) continue;
        // The brand's orange has 3 to 1 on white and no more. Beside its words it says nothing alone; alone it is held to nearly that.
        const orange = brand.some((one) => one === fill || one === stroke);
        if (orange && (mark.closest('[aria-current]') || pane.innerText.trim())) continue;
        const at = mark.getBoundingClientRect();
        const points: Box[] = [];
        for (let i = 0.5; i < 3; i++)
          for (let j = 0.5; j < 3; j++) {
            const [x, y] = [at.x + (at.width * i) / 3, at.y + (at.height * j) / 3];
            const clear = [-2, 2].every((dx) => [-2, 2].every((dy) => {
              const top = over(x + dx, y + dy)[0];
              return top && (mark.ownerSVGElement!.contains(top) || top.contains(mark)) && paneOf(top) === pane;
            }));
            if (clear) points.push([x - 0.5, y - 0.5, 1, 1]);
          }
        add(`a mark, ${fill === 'none' ? stroke : fill}`, [fill, stroke], points, orange ? 2.5 : 3);
      }
    }
    const gone = document.createElement('style');
    gone.textContent = '[data-glass] ~ * * { color: transparent !important; text-decoration-color: transparent !important } [data-glass] ~ * ::placeholder { color: transparent !important } [data-glass] ~ * svg { opacity: 0 !important }';
    document.head.append(gone);
    return seen;
  }, BRAND);
}

/** Puts a colour right behind every pane, over everything else there. */
async function putBehind(page: Page, colour: (typeof BEHIND)[number]): Promise<void> {
  await page.evaluate((colour) => {
    for (const was of document.querySelectorAll('[data-behind]')) was.remove();
    if (!colour.startsWith('#')) return;
    for (const ground of document.querySelectorAll<HTMLElement>('[data-glass]')) {
      const pane = ground.parentElement!;
      const behind = document.createElement('div');
      behind.dataset.behind = colour;
      behind.style.cssText = `position:absolute;left:${pane.offsetLeft - 1}px;top:${pane.offsetTop - 1}px;width:${pane.offsetWidth + 2}px;height:${pane.offsetHeight + 2}px;z-index:${getComputedStyle(pane).zIndex};background:${colour}`;
      pane.before(behind);
    }
  }, colour);
}

/** The lightest and the darkest of what each thing's boxes hold, in a picture of the part of the page they stand in. */
async function grounds(page: Page, reader: Page, seen: readonly Seen[]): Promise<[Colour, Colour][]> {
  const all = seen.flatMap(({ boxes }) => boxes);
  const [x, y] = [0, 1].map((side) => Math.max(0, Math.floor(Math.min(...all.map((box) => box[side]!))) - 2)) as [number, number];
  const [end, foot] = [0, 1].map((side) => Math.ceil(Math.max(...all.map((box) => box[side]! + box[side + 2]!))) + 2) as [number, number];
  const window = page.viewportSize()!;
  const clip = { x, y, width: Math.min(window.width, end) - x, height: Math.min(window.height, foot) - y };
  const picture = `data:image/png;base64,${(await page.screenshot({ clip })).toString('base64')}`;
  return reader.evaluate(
    async ({ picture, things, clip }) => {
      const image = new Image();
      image.src = picture;
      await image.decode();
      const canvas = new OffscreenCanvas(image.width, image.height);
      const drawn = canvas.getContext('2d', { willReadFrequently: true })!;
      drawn.drawImage(image, 0, 0);
      const { data } = drawn.getImageData(0, 0, image.width, image.height);
      const times = image.width / clip.width;
      const light = (at: number) => data[at]! * 0.2126 + data[at + 1]! * 0.7152 + data[at + 2]! * 0.0722;
      const colour = (at: number) => [data[at]!, data[at + 1]!, data[at + 2]!] as Colour;
      return things.map((boxes) => {
        let [darkest, lightest] = [-1, -1];
        for (const [x, y, w, h] of boxes)
          for (let row = Math.max(0, Math.round((y - clip.y) * times)); row < Math.min(image.height, Math.round((y + h - clip.y) * times)); row++)
            for (let col = Math.max(0, Math.round((x - clip.x) * times)); col < Math.min(image.width, Math.round((x + w - clip.x) * times)); col++) {
              const at = (row * image.width + col) * 4;
              if (darkest < 0 || light(at) < light(darkest)) darkest = at;
              if (lightest < 0 || light(at) > light(lightest)) lightest = at;
            }
        return [colour(darkest), colour(lightest)] as [Colour, Colour];
      });
    },
    { picture, things: seen.map(({ boxes }) => boxes), clip },
  );
}

interface Read {
  view: string;
  count: number;
  /** The least of the words, and of the marks. */
  least: { words: string; contrast: number; needs: number }[];
}

/** How far up a page is scrolled before a phone's bars are whole again. */
const UP_AGAIN = 100;

async function read(browser: Browser, reader: Page, sheet: string, view: Seat, lang: View['lang'], look: View['look'], back: boolean): Promise<Read[]> {
  const page = await openStory(browser, sheet, { ...view, lang, look, text: 100, still: true, sharp: false, height: view.width === 390 ? 844 : view.width === 820 ? 1180 : 900 });
  for (const to of back ? [view.scrolled! + UP_AGAIN, view.scrolled!] : [view.scrolled ?? 0]) {
    await page.evaluate(async (to) => {
      const page = [...document.querySelectorAll<HTMLElement>('main *')].find((one) => /auto|scroll/.test(getComputedStyle(one).overflowY) && one.scrollHeight > one.clientHeight);
      if (page) page.scrollTop = to;
      // The page tells of a scroll with its next picture.
      for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame);
    }, to);
  }
  // What grows shows itself in 150 milliseconds, and a bar is there or gone, not on its way.
  await page.waitForTimeout(250);
  await atRest(page);
  const seen = await find(page);
  const all: Read[] = [];
  for (const behind of BEHIND) {
    await putBehind(page, behind);
    const under = await grounds(page, reader, seen);
    const held = seen.map(({ words, colours, needs }, i) => ({ words, needs, contrast: Math.max(...colours.map((colour) => Math.min(...under[i]!.map((ground) => contrast(colour, ground))))) }));
    held.sort((a, b) => a.contrast / a.needs - b.contrast / b.needs);
    all.push({ view: `${view.story} ${view.width} ${lang} ${look}${back ? ', scrolled up again' : ''} over ${behind}`, count: seen.length, least: held });
  }
  await page.close();
  return all;
}

/** The stories named, as a person at a desk and one with a phone have them. */
async function seatsOf(browser: Browser, sheet: string, named: readonly string[]): Promise<readonly Seat[]> {
  if (!named.length) return VIEWS;
  const known = await storyNames(browser, sheet);
  const stories = known.filter((story) => named.some((one) => (/[-/]$/.test(one) ? story.startsWith(one) : story === one)));
  if (!stories.length) throw new Error(`No story called ${named.join(', ')}. There are: ${known.join(', ')}`);
  return stories.flatMap((story) => [
    { story, width: 1440 },
    { story, width: 390, scrolled: 300 },
  ]);
}

async function main() {
  const { values, positionals } = parseArgs({ options: { all: { type: 'boolean', default: false } }, allowPositionals: true });
  const sheet = await buildSheet();
  const browser = await chromium.launch(steady);
  const reads: Read[] = [];
  try {
    const seats = await seatsOf(browser, sheet, positionals);
    const jobs = (['light', 'dark'] as const).flatMap((look) => (['en', 'ar'] as const).flatMap((lang) => seats.flatMap((view) => (view.scrolled && view.width === 390 ? [false, true] : [false]).map((back) => ({ view, lang, look, back })))));
    await Promise.all(
      Array.from({ length: AT_ONCE }, async () => {
        const reader = await browser.newPage();
        for (let job = jobs.shift(); job; job = jobs.shift()) reads.push(...(await read(browser, reader, sheet, job.view, job.lang, job.look, job.back)));
      }),
    );
  } finally {
    await browser.close();
  }
  const say = ({ words, contrast, needs }: Read['least'][number]) => `${contrast.toFixed(2)} of ${needs} "${words.slice(0, 40)}"`;
  let short = 0;
  for (const { view, count, least } of reads) {
    if (count === 0) throw new Error(`${view}: nothing was found on its glass`);
    const low = least.filter(({ contrast, needs }) => contrast < needs);
    short += low.length;
    if (low.length) console.log(`LOW  ${view}: ${low.slice(0, 6).map(say).join(', ')}${low.length > 6 ? `, and ${low.length - 6} more` : ''}`);
    else if (values.all) console.log(`ok   ${view}: ${count}, least ${say(least[0]!)}`);
  }
  const total = reads.reduce((sum, { count }) => sum + count, 0);
  console.log(short ? `${short} of ${total} have too little contrast.` : `All ${total} words and marks on glass have the contrast they need.`);
  if (short) process.exitCode = 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
