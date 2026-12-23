/**
 * Pictures of the moments between pages. node docs/ui/kit/sheets-states/pictures.mjs [filter …] [--out dir] [--stale]
 * `--stale` takes none: it fails on a picture whose page has changed since (`taken.json` keeps what each was taken of), and check.mjs asks the same.
 * A panel, a menu and search are as tall as the window, so they are taken as one screen; a page is taken whole.
 */
import { setPriority } from 'node:os';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

setPriority(15);
const here = dirname(fileURLToPath(import.meta.url)); const ui = join(here, '../..');
const { chromium } = createRequire(join(ui, '../../apps/e2e/package.json'))('playwright');
const args = process.argv.slice(2); const flag = (n) => { const i = args.indexOf(n); return i < 0 ? null : args.splice(i, n === '--out' ? 2 : 1); };
const out = flag('--out')?.[1] ?? join(ui, 'pictures/sheets-states');
export const SIZES = { phone: [390, 844], tablet: [820, 1180], desktop: [1440, 900] };
export const PICTURES = [];
const one = (page, state, size, lang = 'en', look = 'light', first = false) => PICTURES.push({ name: [page, state, size, lang, look].filter(Boolean).join('-'), page, state, size, lang, look, first });
/** `d` desktop, `p` phone, `t` tablet; `a` Arabic, `k` dark. "d p pak" is an English desktop and phone, and an Arabic phone in the dark. */
const set = (page, first, rows) => { for (const [state, codes] of Object.entries(rows)) for (const c of codes.split(' ')) one(page, state === '_' ? null : state, { d: 'desktop', p: 'phone', t: 'tablet' }[c[0]], c.includes('a') ? 'ar' : 'en', c.includes('k') ? 'dark' : 'light', first); };
set('task', true, { _: 'd p da pak t', more: 'd', list: 'd p', milestone: 'd p pa', delivered: 'p', mine: 'p d', risk: 'p pa', notsaved: 'p', kept: 'p' });
set('give-date', true, { _: 'p d', day: 'd p pa dk', typed: 'p', wrong: 'p pa', why: 'd', saving: 'p', saved: 'p d da' });
set('decision', false, { _: 'd p pa', reminded: 'p', record: 'd p dak', omar: 'd p dak', chosen: 'd p', approved: 'p d', back: 'd p da pk t', turned: 'p d' });
set('decision', true, { add: 'd p pa' });
set('add-risk', true, { _: 'd p', filled: 'd p pa dk', added: 'd p da', more: 'd', wrong: 'p', failed: 'p d' });
set('review', false, { _: 'd p pa dk t', saved: 'p d', last: 'd pa', kickoff: 'p d da', none: 'p pa' });
set('search', true, { _: 'd p', hosting: 'd p da', question: 'd', answer: 'd p pa dk', refused: 'd pa', nothing: 'p' });
set('deputy', true, { _: 'd p dak', draft: 'd p pa', done: 'd', clear: 'p', log: 'd' });
set('switcher', true, { _: 'd p dak pa', account: 'd pk' });
set('new-project', false, { _: 'd p', over: 'd', reading: 'd p', about: 'd da t', wrong: 'd', people: 'd pa', ready: 'd p' });
set('new-project', true, { about: 'p pak', blank: 'p', wrong: 'p', people: 'p' });
set('invite', true, { _: 'd p pa', link: 'd p', sent: 'd', person: 'dk' });
set('invite', false, { received: 'd p da pak', expired: 'p da' });
set('settings', false, { _: 'd p da pk', project: 'd p pa t', holiday: 'd p da', week: 'd pa', start: 'd', agreed: 'd p', wrong: 'p' });
set('sign-in', false, { _: 'd p da pak t dk', dev: 'd', failed: 'p d' });
set('conversation', false, { _: 'd p da pak t', first: 'd p da', recorded: 'd', mine: 'p pa', notsent: 'p', empty: 'd p' });
set('conversation', true, { turn: 'd p pa' });
set('states', false, { _: 'd p', first: 'd p da', slow: 'p d', part: 'd pa', offline: 'p dk da', waits: 'd p', little: 'd p pa', refused: 'd pa', nowhere: 'd p da', missing: 'p', gone: 'd p', empty: 'd p da' });
set('states', true, { conflict: 'd p pa', deleted: 'd p da' });
export const hash = (p, still = true) => [p.lang === 'ar' && 'ar', p.look === 'dark' && 'dark', p.state && `state=${p.state}`, still && 'still'].filter(Boolean).join(',');
const kept = join(ui, 'pictures/sheets-states'); const STAMPS = join(kept, 'taken.json');
/** What a page is made of, in a few letters: itself, its script and every style it asks for. By content and not by time, so building again or checking out changes nothing. */
export const made = (page) => { const file = join(ui, 'pages/sheets-states', `${page}.html`); const html = readFileSync(file, 'utf8'); const h = createHash('sha256').update(html); for (const [, to] of html.matchAll(/(?:href|src)="([^"]+)"/g)) h.update(readFileSync(join(dirname(file), to))); return h.digest('hex').slice(0, 12); };
const stamps = () => (existsSync(STAMPS) ? JSON.parse(readFileSync(STAMPS, 'utf8')) : {});
/** Writes down what each picture was taken of. */
export const stamp = (names, of) => { const all = { ...stamps(), ...Object.fromEntries(names.map((p) => [p.name, of[p.page]])) }; writeFileSync(STAMPS, `${JSON.stringify(Object.fromEntries(PICTURES.filter((p) => all[p.name]).map((p) => [p.name, all[p.name]])), null, 1)}\n`); };
/** What is wrong with the pictures that are kept: one of a page that has changed since, one that is missing, and one of a state that is gone. */
export const STALE = () => { const was = stamps(); const now = Object.fromEntries([...new Set(PICTURES.map((p) => p.page))].map((p) => [p, made(p)])); const there = existsSync(kept) ? readdirSync(kept).filter((f) => f.endsWith('.png')) : [];
  return [...PICTURES.map((p) => (!there.includes(`${p.name}.png`) ? `${p.name} is missing` : was[p.name] !== now[p.page] ? `${p.name} is older than its page` : '')).filter(Boolean), ...there.filter((f) => !PICTURES.some((p) => `${p.name}.png` === f)).map((f) => `${f} shows a state that is gone`)]; };
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (flag('--stale')) { const bad = STALE(); console.log(bad.length ? bad.join('\n') : 'Every picture is of the page as it is'); process.exit(bad.length ? 1 : 0); }
  mkdirSync(out, { recursive: true });
  const browser = await chromium.launch(); const queue = PICTURES.filter((p) => !args.length || args.some((f) => new RegExp(f).test(p.name))); const all = [...queue]; const of = Object.fromEntries([...new Set(all.map((p) => p.page))].map((p) => [p, made(p)]));
  const work = async () => {
    for (let p; (p = queue.shift());) {
      const [width, height] = SIZES[p.size]; const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: p.size === 'phone' ? 2 : 1, reducedMotion: 'reduce', hasTouch: p.size !== 'desktop', isMobile: false });
      page.on('pageerror', (e) => console.log('ERROR', p.name, e.message)); page.on('console', (m) => m.type() === 'error' && console.log('CONSOLE', p.name, m.text()));
      await page.goto(`${pathToFileURL(join(ui, 'pages/sheets-states', `${p.page}.html`)).href}#${hash(p, !p.first)}`, { waitUntil: 'load' });
      await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(300); if (p.first) await page.evaluate(() => document.activeElement?.blur?.());
      const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      await page.screenshot({ path: join(out, `${p.name}.png`), fullPage: !p.first });
      const h = await page.evaluate(() => document.documentElement.scrollHeight); console.log(`${p.name}`, h, over > 0 ? `WIDER THAN THE SCREEN BY ${over}` : ''); await page.close();
    }
  };
  await Promise.all([work(), work()]); await browser.close(); if (out === kept) stamp(all, of);
}
