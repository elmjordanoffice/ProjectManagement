/** Pictures of this set, as `kit/pictures.mjs` takes them: node docs/ui/kit/roles/pictures.mjs [filter …] [--first] [--out dir]. Two at a time, at a low priority. */
import { setPriority } from 'node:os';
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

setPriority(15);
const here = dirname(fileURLToPath(import.meta.url)); const ui = join(here, '../..'); const { chromium } = createRequire(join(ui, '../../apps/e2e/package.json'))('playwright');
const args = process.argv.slice(2); const flag = (n) => { const i = args.indexOf(n); return i < 0 ? null : args.splice(i, n === '--out' ? 2 : 1); };
const out = flag('--out')?.[1] ?? join(ui, 'pictures/roles'); const first = !!flag('--first'); const ONLY = args.map((a) => new RegExp(a));
export const SIZES = { phone: [390, 844], tablet: [820, 1180], desktop: [1440, 900] };
export const PAGES = ['mine', 'sponsor', 'client', 'all', 'portfolio', 'project', 'run', 'unheard', 'team', 'party', 'stakeholders', 'budget', 'benefits', 'benefit', 'stages', 'health', 'contract', 'scope'];
export const PICTURES = [];
const add = (page, state, size, lang, look, more = {}) => PICTURES.push({ name: [page, state, size, lang, look, more.text && `text${more.text * 100}`].filter(Boolean).join('-'), page, state, size, lang, look, ...more });
/* Every page in both languages at both sizes, and on a phone at the two larger text sizes, in Arabic, where words are widest and lines tallest. */
for (const page of PAGES) for (const lang of ['en', 'ar']) for (const size of ['desktop', 'phone']) add(page, null, size, lang, 'light');
for (const page of PAGES) for (const text of [1.3, 2]) add(page, null, 'phone', 'ar', 'light', { text });
export const hash = (p, still = true) => [p.lang === 'ar' && 'ar', p.look === 'dark' && 'dark', p.state && `state=${p.state}`, p.text && `text=${p.text}`, still && 'still'].filter(Boolean).join(',');
for (const [page, state, size, lang, look, more] of (await import('./wanted.mjs')).default) add(page, state, size, lang, look, more);
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  mkdirSync(out, { recursive: true }); const browser = await chromium.launch(); const queue = PICTURES.filter((p) => !ONLY.length || ONLY.some((f) => f.test(p.name)));
  const work = async () => {
    for (let p; (p = queue.shift());) {
      const [width, height] = SIZES[p.size]; const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: p.size === 'phone' ? 2 : 1, reducedMotion: 'reduce' });
      page.on('pageerror', (e) => console.log('ERROR', p.name, e.message)); page.on('console', (m) => m.type() === 'error' && console.log('CONSOLE', p.name, m.text()));
      const whole = !first && !p.first; await page.goto(`${pathToFileURL(join(ui, 'pages/roles', `${p.page}.html`)).href}#${hash(p, whole)}`, { waitUntil: 'load' }).catch((e) => console.log(p.name, e.message.split('\n')[0]));
      await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(250); const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      await page.screenshot({ path: join(out, `${p.name}${first ? '-first' : ''}.png`), fullPage: whole }); const h = await page.evaluate(() => document.documentElement.scrollHeight); console.log(p.name, h, over > 0 ? `WIDER THAN THE SCREEN BY ${over}` : ''); await page.close();
    }
  };
  await Promise.all([work(), work()]); await browser.close();
}
