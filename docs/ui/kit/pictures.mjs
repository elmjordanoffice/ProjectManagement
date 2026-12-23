/**
 * Pictures of the reference pages. node docs/ui/kit/pictures.mjs [filter] [--out dir] [--first]
 * `filter` keeps the pictures whose name contains it; `--first` takes only the first screen (1440 by 900, 390 by 844).
 */
import { setPriority } from 'node:os';
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

setPriority(15);
const here = dirname(fileURLToPath(import.meta.url)); const ui = join(here, '..');
const { chromium } = createRequire(join(ui, '../../apps/e2e/package.json'))('playwright');
const args = process.argv.slice(2); const flag = (n) => { const i = args.indexOf(n); return i < 0 ? null : args.splice(i, n === '--out' ? 2 : 1); };
const out = flag('--out')?.[1] ?? join(ui, 'pictures'); const first = !!flag('--first'); const filters = args;
export const SIZES = { phone: [390, 844], tablet: [820, 1180], desktop: [1440, 900] };
/** An A4 sheet at 96 to the inch, and the 18 mm its page rule keeps clear, which only a printer adds. */
const A4 = [794, 1123]; const MARGIN = 68;
export const PICTURES = [];
/** `more` holds what isn't the page's own state: `rail` the folded sidebar, `text` the reader's text size, `paper` the page as it prints on A4, `first` one screen instead of the whole page (a panel is as tall as the window). */
const add = (page, state, size, lang, look, more = {}) => PICTURES.push({ name: [page, state, size, lang, look, more.rail && 'rail', more.paper && 'paper', more.text && `text${more.text * 100}`].filter(Boolean).join('-'), page, state, size, lang, look, ...more });
const BOTH = ['en', 'ar'];
for (const page of ['today', 'plan', 'rehearsal', 'risks', 'report']) {
  for (const lang of BOTH) { for (const size of ['desktop', 'tablet', 'phone']) add(page, null, size, lang, 'light'); for (const size of ['desktop', 'phone']) add(page, null, size, lang, 'dark'); }
  for (const text of [1.3, 2]) add(page, null, 'phone', 'ar', 'light', { text });
}
/* The same page on other days, or after something has been pressed. */
for (const state of ['good', 'clear', 'new']) for (const lang of BOTH) for (const size of ['desktop', 'tablet', 'phone']) add('today', state, size, lang, 'light');
for (const lang of BOTH) {
  for (const card of ['card2', 'card3', 'card4', 'question']) add('today', card, 'phone', lang, 'light');
  for (const size of ['desktop', 'phone']) { for (const state of ['call', 'callall']) add('today', state, size, lang, 'light'); for (const state of ['early', 'hosting']) add('plan', state, size, lang, 'light'); for (const state of ['dates', 'holidays']) add('rehearsal', state, size, lang, 'light'); }
  add('today', 'list', 'desktop', lang, 'light', { first: true }); add('today', 'message', 'phone', lang, 'light', { first: true });
  for (const size of ['desktop', 'phone']) { add('today', 'callopen', size, lang, 'light'); add('rehearsal', 'tried', size, lang, 'light'); for (const page of ['plan', 'rehearsal', 'risks', 'report']) add(page, 'new', size, lang, 'light'); }
  add('today', 'callsome', 'desktop', lang, 'light', { paper: true }); add('rehearsal', 'hosting', 'phone', lang, 'light');
  add('risks', 'list', 'phone', lang, 'light'); add('risks', 'drafted', 'desktop', lang, 'light'); add('report', 'sums', 'desktop', lang, 'light'); add('plan', 'sums', 'desktop', lang, 'light');
}
add('plan', null, 'desktop', 'en', 'light', { rail: true }); add('today', null, 'desktop', 'ar', 'light', { rail: true });
add('report', 'track', 'desktop', 'en', 'light'); add('report', 'track', 'phone', 'ar', 'light');
/* What a press leads to, once in each language: the brief half answered, or answered «Not yet», the cascade as a list, a change to choose, a reason to give, a report to start. */
add('today', 'callsome', 'desktop', 'en', 'light'); add('today', 'callsome', 'phone', 'ar', 'light'); add('today', 'callnot', 'desktop', 'en', 'light'); add('today', 'callnot', 'phone', 'ar', 'light');
for (const [page, state, first] of [['plan', 'try', true], ['rehearsal', 'triedlist', true], ['rehearsal', 'reason', false], ['report', 'write', true]]) { add(page, state, 'desktop', 'en', 'light', { first }); add(page, state, 'phone', 'ar', 'light', { first }); }
export const hash = (p, still = true) => [p.lang === 'ar' && 'ar', p.look === 'dark' && 'dark', p.state && `state=${p.state}`, p.rail && 'rail', p.text && `text=${p.text}`, still && 'still'].filter(Boolean).join(',');
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  mkdirSync(out, { recursive: true });
  const browser = await chromium.launch(); const queue = PICTURES.filter((p) => !filters.length || filters.some((f) => new RegExp(f).test(p.name)));
  const work = async () => {
    for (let p; (p = queue.shift());) {
      const [width, height] = p.paper ? A4 : SIZES[p.size]; const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: p.size === 'phone' ? 2 : 1, reducedMotion: 'reduce' });
      page.on('pageerror', (e) => console.log('ERROR', p.name, e.message)); page.on('console', (m) => m.type() === 'error' && console.log('CONSOLE', p.name, m.text()));
      const whole = !first && !p.first;
      if (p.paper) await page.emulateMedia({ media: 'print', reducedMotion: 'reduce' });
      await page.goto(`${pathToFileURL(join(ui, 'pages', `${p.page}.html`)).href}#${hash(p, whole)}`, { waitUntil: 'load' });
      await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(250);
      if (p.paper) await page.addStyleTag({ content: `body{padding:${MARGIN}px}` });
      const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      const file = join(out, `${p.name}${first ? '-first' : ''}.png`); await page.screenshot({ path: file, fullPage: whole });
      const h = await page.evaluate(() => document.documentElement.scrollHeight); console.log(file.split('/').at(-1), h, over > 0 ? `WIDER THAN THE SCREEN BY ${over}` : ''); await page.close();
    }
  };
  await Promise.all([work(), work()]); await browser.close();
}
