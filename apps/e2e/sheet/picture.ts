/**
 * Takes pictures of stories, whole pages at their full length.
 *
 *   node sheet/picture.ts base/type                       English, light, 1440
 *   node sheet/picture.ts base/type --lang ar --look dark --width 390 --text 200
 *   node sheet/picture.ts base/type --all                 both languages, light and dark, the three widths
 *
 * Each option takes several values, split by commas. `--contrast` asks for more contrast, `--still` for less motion,
 * `--plain` for less transparency, `--height 900` keeps the window's height, and `--to` names a folder other than
 * sheet/dist/pictures. A story name that ends in `/` takes every story of that track. An error in a story ends the run with that error.
 */
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { chromium, type Browser, type Page } from '@playwright/test';
import { buildSheet, out } from './build.ts';
import { toHash, WIDTHS, type View } from './options.ts';

export interface Shot extends View {
  /** The window's height. Without it the window is as tall as the page. */
  height?: number;
  contrast?: boolean;
  still?: boolean;
  /** Less transparency asked for. */
  plain?: boolean;
  /** Off where only its colours are read: a phone's picture is then no sharper than a desktop's. */
  sharp?: boolean;
  /** A screen that is touched. Without it, one narrower than a desktop's. */
  touch?: boolean;
}

/** Letters come out the same on every machine: the app's fonts, no hinting, no colour at their edges. */
export const steady = {
  args: ['--font-render-hinting=none', '--disable-lcd-text'],
  env: { ...process.env, FONTCONFIG_FILE: fileURLToPath(new URL('../fonts/fonts.conf', import.meta.url)) },
};

/** Waits until what opens has come to its place, and no word has moved for a few frames: a drawing sets its words once it has measured them, later on a busy machine. */
export async function atRest(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const frame = () => new Promise(requestAnimationFrame);
    const places = () => [...document.querySelectorAll('[role=heading],[dir]')].map((el) => el.getBoundingClientRect()).map(({ x, y, width }) => `${x} ${y} ${width}`).join();
    const comes = () => document.getAnimations().some((one) => one.playState === 'running' && Number.isFinite(Number(one.effect?.getComputedTiming().endTime)));
    const until = performance.now() + 3000;
    let before = places();
    for (let same = 0; same < 6 && performance.now() < until; ) {
      await frame();
      const now = places();
      same = now === before && !comes() ? same + 1 : 0;
      before = now;
    }
  });
}

/** Opens a story in a page of its own, as tall as what it holds, once its letters and its drawings are there. */
export async function openStory(browser: Browser, sheet: string, shot: Shot): Promise<Page> {
  const page = await browser.newPage({
    viewport: { width: shot.width, height: shot.height ?? 900 },
    reducedMotion: shot.still ? 'reduce' : 'no-preference',
    contrast: shot.contrast ? 'more' : 'no-preference',
    hasTouch: shot.touch ?? shot.width < 1100,
    // A phone's picture is twice as sharp, as the design's own pictures are.
    deviceScaleFactor: shot.width < 700 && shot.sharp !== false ? 2 : 1,
  });
  try {
    await shows(page, sheet, shot);
    return page;
  } catch (error) {
    // Whoever asked for it never had it, so nobody else can close it: left open, it would keep its memory until the browser ends.
    await page.close().catch(() => undefined);
    throw error;
  }
}

/** Shows a story in a page, and says all that is wrong in it. */
async function shows(page: Page, sheet: string, shot: Shot): Promise<void> {
  if (shot.plain) {
    const features = { 'prefers-reduced-transparency': 'reduce', 'prefers-reduced-motion': shot.still ? 'reduce' : 'no-preference', 'prefers-contrast': shot.contrast ? 'more' : 'no-preference' };
    await (await page.context().newCDPSession(page)).send('Emulation.setEmulatedMedia', { features: Object.entries(features).map(([name, value]) => ({ name, value })) });
  }
  // A picture a story's server sends is one of the sheet's own files.
  await page.route('http://sheet/*.png', (route) => route.fulfill({ path: path.join(out, path.basename(new URL(route.request().url()).pathname)) }));
  const wrong: string[] = [];
  page.on('pageerror', (error) => wrong.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') wrong.push(message.text());
  });
  // The pictures a story's answers name are kept beside the answers.
  await page.route(/^http:\/\/sheet\/pictures\/[\w-]+\.png$/, (route) => route.fulfill({ headers: { 'access-control-allow-origin': '*' }, path: fileURLToPath(new URL(`./answers${new URL(route.request().url()).pathname}`, import.meta.url)) }));
  await page.goto(sheet + toHash(shot, true));
  await page.waitForFunction(() => document.documentElement.dataset.ready === 'yes', undefined, { timeout: 15_000 }).catch(() => wrong.push('its letters never came'));
  await page.waitForFunction(() => !document.documentElement.dataset.coming, undefined, { timeout: 15_000 }).catch(() => wrong.push('its page never came'));
  await page.waitForFunction(() => document.documentElement.dataset.pressing !== 'yes', undefined, { timeout: 60_000 }).catch(() => wrong.push('its presses never came to an end'));
  const lost = await page.evaluate(() => document.documentElement.dataset.pressing);
  if (lost) wrong.push(lost);
  // Of a page that still stands as it comes every check would pass: no page has more than 126 letters then, and one of which a part comes later has many more.
  // One that is meant to stand so leaves an answer out by name, or is called so.
  const there = () =>
    page.waitForFunction(() => {
      const { forgotten, meant } = document.documentElement.dataset;
      const comes = [...document.querySelectorAll('#main [data-testid="loading"]')].some((el) => el.checkVisibility());
      return !forgotten || !!meant || !comes || document.getElementById('main')!.innerText.trim().length > 200;
    }, undefined, { timeout: 10_000 });
  if (!shot.story.endsWith('/loading')) await there().catch(async () => wrong.push(`it still waits, and its story has no answer to ${await page.evaluate(() => document.documentElement.dataset.forgotten)}`));
  // The other language's come once the page has words in it.
  const failed = await page.evaluate(async () => {
    document.body.getBoundingClientRect();
    await document.fonts.ready;
    return [...document.fonts].filter((face) => face.status === 'error').map((face) => face.family);
  });
  if (failed.length > 0) wrong.push(`no letters of ${failed.join(', ')}`);
  await page.waitForTimeout(shot.still ? 100 : 400);
  await atRest(page);
  if (shot.height === undefined) {
    const more = await page.evaluate(() => Math.max(0, ...[...document.querySelectorAll('*')].map((el) => (el.clientHeight > 200 ? el.scrollHeight - el.clientHeight : 0))));
    if (more > 0) {
      await page.setViewportSize({ width: shot.width, height: 900 + more });
      await page.waitForTimeout(200);
    }
  }
  const reads = () => page.evaluate(() => {
    // Some words are past the edge on purpose: a table that slides, what is only measured, a mark
    // that says nothing, and words for a screen reader alone, which run on in a box that shows nothing. And what is drawn
    // clear through is out of nobody's sight by its place: the other names of a phone's folded bar.
    const slides = (el: Element | null): boolean => !!el && ((el.scrollWidth > el.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(el).overflowX)) || slides(el.parentElement));
    const meant = (el: Element) => !!el.closest('[inert], [data-gauge], [style*="clip-path"]') || el.getAttribute('aria-hidden') === 'true' || !el.checkVisibility({ opacityProperty: true }) || slides(el);
    const all = [...document.querySelectorAll('[role=heading],[dir]')].filter((el) => !meant(el));
    const words = all.map((el) => el.getBoundingClientRect());
    /** The first box round the words that hides what runs out of its sides. */
    const hides = (el: Element | null): Element | null => (!el || /hidden|clip/.test(getComputedStyle(el).overflowX) ? el : hides(el.parentElement));
    const range = document.createRange();
    const cut = all.flatMap((el) => {
      const own = [...el.childNodes].filter((node): node is Text => node instanceof Text);
      const box = hides(el)?.getBoundingClientRect();
      if (!box || own.length === 0) return [];
      // Word by word: the space a line ends in may hang over its edge, and nothing of it is seen.
      const lines = own.flatMap((node) =>
        [...node.data.matchAll(/\S+/g)].flatMap(({ 0: word, index }) => {
          range.setStart(node, index);
          range.setEnd(node, index + word.length);
          return [...range.getClientRects()].filter(({ width }) => width > 0);
        }),
      );
      const over = Math.max(0, ...lines.map((line) => Math.max(box.left - line.left, line.right - box.right)));
      return over > 1 ? [`"${(el.textContent ?? '').slice(0, 40)}" is cut by ${Math.round(over)}`] : [];
    });
    return { beside: Math.max(0, ...words.map((box) => Math.max(box.right - innerWidth, -box.left))), cut: [...new Set(cut)].slice(0, 6) };
  });
  // On a busy machine what opens may only now be on its way: what is wrong while it moves is looked at again once it stands.
  let { beside, cut } = await reads();
  for (let again = 0; again < 3 && (beside > 1 || cut.length > 0); again += 1) {
    await atRest(page);
    ({ beside, cut } = await reads());
  }
  if (beside > 1) wrong.push(`words run ${Math.round(beside)} past the window's edge`);
  wrong.push(...cut);
  if (wrong.length > 0) throw new Error(`${shot.story}, ${shot.lang}, ${shot.look}, ${shot.width}: ${wrong.join('; ')}`);
}

/** Every story there is, as `track/story`. */
export async function storyNames(browser: Browser, sheet: string): Promise<string[]> {
  const page = await browser.newPage();
  await page.goto(sheet);
  const names = await page.evaluate(() => document.documentElement.dataset.stories ?? '');
  await page.close();
  return names.split(' ');
}

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      lang: { type: 'string', default: 'en' },
      look: { type: 'string', default: 'light' },
      width: { type: 'string', default: '1440' },
      text: { type: 'string', default: '100' },
      height: { type: 'string' },
      contrast: { type: 'boolean', default: false },
      still: { type: 'boolean', default: false },
      plain: { type: 'boolean', default: false },
      all: { type: 'boolean', default: false },
      to: { type: 'string', default: path.join(out, 'pictures') },
    },
  });
  const list = (value: string) => value.split(',');
  const langs = (values.all ? ['en', 'ar'] : list(values.lang)) as View['lang'][];
  const looks = (values.all ? ['light', 'dark'] : list(values.look)) as View['look'][];
  const widths = values.all ? WIDTHS : list(values.width).map(Number);
  const texts = list(values.text).map(Number);

  const sheet = await buildSheet();
  await mkdir(values.to, { recursive: true });
  const browser = await chromium.launch(steady);
  try {
    const known = await storyNames(browser, sheet);
    const stories = positionals.flatMap((name) => (name.endsWith('/') ? known.filter((one) => one.startsWith(name)) : [name]));
    if (stories.length === 0) {
      console.log(known.join('\n'));
      return;
    }
    for (const story of stories)
      for (const lang of langs)
        for (const look of looks)
          for (const width of widths)
            for (const text of texts) {
              const page = await openStory(browser, sheet, { story, lang, look, width, text, contrast: values.contrast, still: values.still, plain: values.plain, ...(values.height ? { height: Number(values.height) } : {}) });
              const name = [story.replace('/', '-'), width, lang, look, text === 100 ? '' : text, values.contrast ? 'contrast' : '', values.plain ? 'plain' : ''].filter(Boolean).join('-');
              const file = path.join(values.to, `${name}.png`);
              await page.screenshot({ path: file });
              await page.close();
              console.log(file);
            }
  } finally {
    await browser.close();
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
