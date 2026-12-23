/**
 * Pictures of the paper pages. node docs/ui/kit/paper/pictures.mjs [filter] [--out dir]
 * `filter` keeps the pictures whose name contains it. Every size, language and state is in the list below.
 */
import { setPriority } from 'node:os';
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

setPriority(15);
const here = dirname(fileURLToPath(import.meta.url)); const ui = join(here, '../..');
const { chromium } = createRequire(join(ui, '../../apps/e2e/package.json'))('playwright');
const args = process.argv.slice(2); const i = args.indexOf('--out'); const out = i < 0 ? join(ui, 'pictures/paper') : args.splice(i, 2)[1];
export const SIZES = { phone: [390, 844], tablet: [820, 1180], desktop: [1440, 900] };
export const PICTURES = [];
/** `first` is one screen, for a state whose panel or card is as tall as the window. `at` is one screen too, once the page has gone to the thing the state is about. */
const add = (page, state, size, lang = 'en', look = 'light', more = {}) => PICTURES.push({ name: [page, state, size, lang, look, more.text && `text${more.text * 100}`].filter(Boolean).join('-'), page, state, size, lang, look, ...more });
export const LIST = [
  /* page, state, size, language, look, more */
  ['report-approve', null, 'desktop'], ['report-approve', null, 'phone'], ['report-approve', null, 'tablet'], ['report-approve', null, 'desktop', 'ar'], ['report-approve', null, 'phone', 'en', 'dark'], ['report-approve', 'settled', 'desktop'], ['report-approve', 'change', 'desktop', 'en', 'light', { at: '.note.over' }], ['report-approve', 'change', 'phone', 'ar', 'light', { first: true }], ['report-approve', 'share', 'desktop', 'en', 'light', { first: true }], ['report-approve', 'approved', 'desktop'], ['report-approve', 'approved', 'phone', 'ar'], ['report-approve', 'how', 'desktop', 'en', 'light', { first: true }], ['report-approve', 'later', 'phone', 'en', 'light', { first: true }], ['report-approve', 'sent', 'desktop'], ['report-approve', 'sent', 'phone', 'ar', 'light', { first: true }],
  ['report-reader', null, 'desktop'], ['report-reader', null, 'phone'], ['report-reader', null, 'phone', 'ar'], ['report-reader', null, 'desktop', 'ar', 'dark'], ['report-reader', 'expired', 'phone'], ['report-reader', null, 'phone', 'ar', 'light', { text: 2 }],
  ['pack', null, 'desktop'], ['pack', null, 'phone'], ['pack', null, 'tablet'], ['pack', null, 'desktop', 'ar', 'dark'], ['pack', 'settled', 'desktop'], ['pack', 'add', 'desktop', 'en', 'light', { first: true }], ['pack', 'approved', 'desktop'], ['pack', 'answered', 'desktop'], ['pack', 'approved', 'phone', 'ar'], ['pack', 'how', 'phone', 'ar', 'light', { first: true }], ['pack', 'short', 'phone', 'ar', 'light', { at: '[data-draw=delivery]' }], ['pack', 'long', 'desktop', 'en', 'light', { at: '[data-draw=delivery]' }],
  ['pack-link', null, 'desktop'], ['pack-link', null, 'phone'], ['pack-link', null, 'phone', 'ar'], ['pack-link', null, 'tablet', 'ar'], ['pack-link', null, 'phone', 'ar', 'light', { text: 2 }], ['pack-link', 'signed', 'desktop', 'en', 'dark'], ['pack-link', 'accepted', 'desktop', 'en', 'light', { at: '.sigs' }], ['pack-link', 'accepted', 'phone', 'ar', 'light', { first: true }],
  ['charter', null, 'desktop'], ['charter', null, 'phone'], ['charter', null, 'tablet'], ['charter', null, 'desktop', 'ar'], ['charter', null, 'phone', 'ar', 'dark'], ['charter', null, 'phone', 'ar', 'light', { text: 2 }], ['charter', 'ready', 'desktop', 'en', 'light', { first: true }], ['charter', 'ask', 'desktop', 'en', 'light', { first: true }], ['charter', 'edit', 'phone', 'en', 'light', { first: true }], ['charter', 'no', 'desktop', 'en', 'light', { at: '.note form' }],
  ['contract', null, 'desktop'], ['contract', null, 'phone'], ['contract', null, 'tablet'], ['contract', null, 'desktop', 'ar'], ['contract', 'open', 'desktop', 'en', 'light', { at: '#c4-3' }], ['contract', 'rhythm', 'desktop', 'ar', 'dark', { at: '#c6-2' }], ['contract', 'card', 'desktop', 'en', 'light', { at: '#c4-4' }], ['contract', 'settled', 'desktop', 'en', 'light', { first: true }], ['contract', 'find', 'desktop', 'en', 'light', { first: true }], ['contract', 'fact', 'phone', 'ar', 'light', { at: '#c5-1' }], ['contract', null, 'phone', 'ar', 'light', { text: 2 }],
  ['file', null, 'desktop'], ['file', null, 'phone'], ['file', null, 'phone', 'ar'], ['file', 'share', 'desktop', 'en', 'light', { first: true }], ['file', null, 'tablet'], ['file', null, 'desktop', 'en', 'dark'],
  ['documents', null, 'desktop'], ['documents', null, 'phone'], ['documents', null, 'tablet'], ['documents', null, 'desktop', 'ar'], ['documents', null, 'phone', 'ar', 'dark'], ['documents', 'list', 'desktop'], ['documents', 'found', 'desktop', 'en', 'light', { first: true }], ['documents', 'new', 'desktop'], ['documents', 'new', 'phone', 'ar'], ['documents', 'add', 'desktop', 'en', 'light', { first: true }], ['documents', 'finished', 'desktop'], ['documents', 'finished', 'phone', 'ar'], ['documents', 'finished', 'tablet'], ['documents', 'finishedstage', 'desktop'], ['documents', 'finishedlist', 'desktop'], ['documents', 'many', 'desktop'], ['documents', 'manylist', 'desktop', 'en', 'light', { first: true }], ['documents', 'many', 'phone'], ['documents', 'finished', 'phone', 'ar', 'light', { text: 2 }], ['documents', 'found', 'phone', 'ar', 'light', { at: '.fnd' }], ['documents', 'narrow', 'desktop', 'ar', 'dark', { first: true }],
  ['lesson', null, 'desktop'], ['lesson', null, 'phone'], ['lesson', null, 'desktop', 'ar'], ['lesson', null, 'phone', 'ar', 'dark'], ['lesson', 'owner', 'desktop', 'en', 'light', { first: true }], ['lesson', 'done', 'desktop'], ['lesson', null, 'tablet'], ['lesson', null, 'phone', 'ar', 'light', { text: 2 }],
  ['knowledge', null, 'desktop'], ['knowledge', null, 'phone'], ['knowledge', null, 'tablet'], ['knowledge', null, 'desktop', 'ar', 'dark'], ['knowledge', null, 'phone', 'ar'], ['knowledge', 'hosting', 'desktop'], ['knowledge', 'hosting', 'phone'], ['knowledge', 'guide', 'desktop', 'en', 'light', { first: true }], ['knowledge', 'keeper', 'phone', 'en', 'light', { first: true }], ['knowledge', 'add', 'desktop', 'en', 'light', { first: true }], ['knowledge', 'addcontact', 'phone', 'ar', 'light', { first: true }], ['knowledge', 'new', 'desktop'], ['knowledge', 'new', 'phone', 'ar'], ['knowledge', 'many', 'desktop'], ['knowledge', 'many', 'phone', 'ar'], ['knowledge', null, 'phone', 'ar', 'light', { text: 2 }],
];
for (const x of LIST) add(...x);
export const hash = (p, still = true) => [p.lang === 'ar' && 'ar', p.look === 'dark' && 'dark', p.state && `state=${p.state}`, p.text && `text=${p.text}`, still && 'still'].filter(Boolean).join(',');
export const address = (p, still) => `${pathToFileURL(join(ui, 'pages/paper', `${p.page}.html`)).href}#${hash(p, still)}`;
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  mkdirSync(out, { recursive: true }); const browser = await chromium.launch(); const queue = PICTURES.filter((p) => !args.length || args.some((f) => new RegExp(f).test(p.name)));
  const work = async () => {
    for (let p; (p = queue.shift());) {
      const [width, height] = SIZES[p.size]; const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: p.size === 'phone' ? 2 : 1, reducedMotion: 'reduce' });
      page.on('pageerror', (e) => console.log('ERROR', p.name, e.message)); page.on('console', (m) => m.type() === 'error' && console.log('CONSOLE', p.name, m.text()));
      const one = p.first || p.at; await page.goto(address(p, !one), { waitUntil: 'load' }); await page.evaluate(async () => { await document.fonts.ready; const all = [...document.images]; for (const i of all) i.loading = 'eager'; await Promise.all(all.map((i) => i.decode().catch(() => {}))); }); await page.waitForTimeout(300); if (p.at) { await page.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); scrollBy(0, r.top + r.height / 2 - innerHeight * 0.5); }, p.at); await page.waitForTimeout(80); }
      const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth); await page.screenshot({ path: join(out, `${p.name}.png`), fullPage: !one });
      const h = await page.evaluate(() => document.documentElement.scrollHeight); console.log(p.name, h, over > 0 ? `WIDER THAN THE SCREEN BY ${over}` : ''); await page.close();
    }
  };
  await Promise.all([work(), work()]); await browser.close();
}
