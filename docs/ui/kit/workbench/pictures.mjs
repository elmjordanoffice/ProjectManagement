/** Pictures of the workbench pages, on the kit's own sizes. `node docs/ui/kit/workbench/pictures.mjs [filter …] [--out dir]` */
import { setPriority } from 'node:os';
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

setPriority(15);
const here = dirname(fileURLToPath(import.meta.url)); const ui = join(here, '../..'); const { chromium } = createRequire(join(ui, '../../apps/e2e/package.json'))('playwright');
const args = process.argv.slice(2); const o = args.indexOf('--out'); const out = o < 0 ? join(ui, 'pictures/workbench') : args.splice(o, 2)[1];
export const SIZES = { phone: [390, 844], tablet: [820, 1180], desktop: [1440, 900] };
export const PICTURES = [];
/** `whole` takes a phone's page from top to bottom; a workbench on a wide screen owns its window, so its picture is the window. `at` scrolls the tool first; below nought it counts from the end. */
const add = (page, state, size, lang, look, more = {}) => PICTURES.push({ name: [page, state, size, lang, look].filter(Boolean).join('-'), page, state, size, lang, look, whole: size === 'phone' && !more.first, ...more });
const { all } = await import('./shots.mjs'); all(add);
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  mkdirSync(out, { recursive: true }); const browser = await chromium.launch(); const queue = PICTURES.filter((p) => !args.length || args.some((f) => new RegExp(f).test(p.name)));
  const work = async () => {
    for (let p; (p = queue.shift());) {
      const [width, height] = SIZES[p.size]; const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: p.size === 'phone' ? 2 : 1, reducedMotion: 'reduce', hasTouch: p.size !== 'desktop' });
      page.on('pageerror', (e) => console.log('ERROR', p.name, e.message)); page.on('console', (m) => m.type() === 'error' && console.log('CONSOLE', p.name, m.text()));
      await page.goto(`${pathToFileURL(join(ui, 'pages/workbench', `${p.page}.html`)).href}#${[p.lang === 'ar' && 'ar', p.look === 'dark' && 'dark', p.state && `state=${p.state}`, p.whole && 'still'].filter(Boolean).join(',')}`, { waitUntil: 'load' });
      await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(300);
      if (p.at) { await page.evaluate(([x, y]) => { const t = document.querySelector('[data-tool]'); t.scrollTop = y < 0 ? t.scrollHeight - t.clientHeight + y : y; t.scrollLeft = document.documentElement.dir === 'rtl' ? -x : x; }, p.at); await page.waitForTimeout(150); }
      const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth); await page.screenshot({ path: join(out, `${p.name}.png`), fullPage: !!p.whole, ...(p.whole && p.tall ? { clip: { x: 0, y: 0, width, height: p.tall } } : {}) });
      console.log(p.name, await page.evaluate(() => document.documentElement.scrollHeight), over > 0 ? `WIDER THAN THE SCREEN BY ${over}` : ''); await page.close();
    }
  };
  await Promise.all([work(), work()]); await browser.close();
}
