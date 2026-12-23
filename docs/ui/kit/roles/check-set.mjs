/**
 * What this set promises beyond the kit's own check, and `check.mjs` runs it last: node docs/ui/kit/roles/check-set.mjs
 * 1. Every clause a page shows, and every English sentence it puts in quotation marks, is in the seed word for word.
 * 2. The two June dates of the testing release never part before they are settled.
 * 3. Health and Report say the same of each area: its order and its stones.
 * 4. No word leaves the screen, at any text size, on any page.
 * 5. Every drawing stands with no rows, one row, thirty and two hundred.
 */
import { readFileSync, readdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { PICTURES, SIZES, hash } from './pictures.mjs';

const here = dirname(fileURLToPath(import.meta.url)); const ui = join(here, '../..'); const root = join(ui, '../..'); const { chromium } = createRequire(join(root, 'apps/e2e/package.json'))('playwright');
const store = join(root, 'node_modules/.pnpm'); const esbuild = createRequire(join(store, readdirSync(store).filter((d) => d.startsWith('esbuild@')).sort().at(-1), 'node_modules/esbuild/package.json'))('esbuild');
const bad = []; const say = (where, what) => bad.push(`${where}\n  ${what}`);
const plain = (s) => s.replace(/<[^>]+>/g, '').replace(/[\u2060\u2066-\u2069]/g, '').replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/\\'/g, "'").replace(/\s+/g, ' ').trim();
const files = (d) => readdirSync(d, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? (f.name === 'node_modules' ? [] : files(join(d, f.name))) : /\.(ts|mjs|json|sql)$/.test(f.name) ? [join(d, f.name)] : []));
/* Sentences in the seed are often joined from two strings, so the joins are taken out before they are compared. */
const contract = plain(readFileSync(join(root, 'packages/db/seed/contract.ts'), 'utf8').replace(/['`"]\s*\+\s*['`"]/g, '')); const seed = [join(root, 'packages/db/seed'), join(root, 'apps/server/scripts')].flatMap(files).map((f) => plain(readFileSync(f, 'utf8').replace(/['`"]\s*\+\s*['`"]/g, ''))).join('\n');
const held = (words, where) => plain(words).split('…').map((s) => s.trim().replace(/[.,;]$/, '')).filter((s) => s.length > 3).find((s) => !where.includes(s));
/** Words a person said or typed in an example, which no contract holds. */
const SAID = [/Can patients also book for their children/];

const { CLAUSES } = await import('./clauses.mjs');
for (const [id, c] of Object.entries(CLAUSES)) { if (!/^(\d+\.\d+|B\.\d)$/.test(id)) continue; const words = Array.isArray(c) ? c.at(-1) : c.words ?? c; if (typeof words !== 'string') continue; const off = held(String(words), contract); if (off) say(`clause ${id}`, `not the contract's words: "${off.slice(0, 120)}"`); }

const dir = mkdtempSync(join(tmpdir(), 'roles-set-')); const bundle = async (code, name) => { const out = join(dir, name); await esbuild.build({ stdin: { contents: code, resolveDir: here }, bundle: true, format: 'iife', target: 'es2022', charset: 'utf8', outfile: out, logLevel: 'error' }); return out; };
const browser = await chromium.launch(); const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' }); let failed = null; page.on('pageerror', (e) => { failed = e.message; });

/* The same areas, in the same order, with the same stones, on Report. */
const health = await bundle("import { HEALTH } from './data.mjs'; window.ours = () => HEALTH().map((a) => [a.name.replace(/\\u00a0/g, ' '), a.checks.map(([s]) => s).join(' ')].join(': '));", 'health.js');
await page.goto(`${pathToFileURL(join(ui, 'pages/report.html')).href}#still`); await page.waitForTimeout(300); const theirs = [...readFileSync(join(ui, 'pages/src/report.mjs'), 'utf8').split('const HEALTH = ')[1].split('\n];')[0].matchAll(/\[L\('([^']+)', '[^']+'\), \[([^\]]+)\]/g)].map(([, n, st]) => `${n}: ${st.replace(/[',]/g, '').replace(/\s+/g, ' ')}`);
await page.addScriptTag({ path: health }); const ours = await page.evaluate(() => window.ours()); if (JSON.stringify(ours) !== JSON.stringify(theirs)) say('health', `Report says otherwise.\n  here:   ${ours.join(' | ')}\n  Report: ${theirs.join(' | ')}`);

for (const p of process.argv.includes('--drawings') ? [] : PICTURES) {
  const [width, height] = SIZES[p.size]; await page.setViewportSize({ width, height }); failed = null; await page.goto('about:blank'); await page.goto(`${pathToFileURL(join(ui, 'pages/roles', `${p.page}.html`)).href}#${hash(p)}`); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(120); if (failed) say(p.name, failed);
  const got = await page.evaluate(() => {
    const out = { past: [], cut: [], quotes: [], june: [] }; const shown = (el) => el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden' && !el.closest('.sr'); const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); const range = document.createRange();
    while (walk.nextNode()) {
      const n = walk.currentNode; const el = n.parentElement; if (!n.data.trim() || el.closest('script,style,textarea') || !shown(el)) continue; range.selectNodeContents(n);
      for (const r of range.getClientRects()) if (r.width > 1 && (r.right > innerWidth + 1 || r.left < -1)) { out.past.push(`${n.data.trim().slice(0, 40)} (${Math.round(Math.max(r.right - innerWidth, -r.left))})`); break; }
      const box = el.closest('.btn,.answers button,.nm'); if (box && box.scrollWidth > box.clientWidth + 2 && getComputedStyle(box).overflowX !== 'visible') out.cut.push(n.data.trim().slice(0, 40));
    }
    for (const q of document.body.textContent.matchAll(/“([^”“]{25,})”/g)) if (!/[\u0600-\u06ff]/.test(q[1])) out.quotes.push(q[1]);
    if (!document.querySelector('.answered,[data-settled]')) for (const el of document.querySelectorAll('li,td,p,.lb,button,a,dd,h2,h3')) { if (!shown(el) || el.closest('.answers,.options,.compare') || el.querySelector('li,td,p,button')) continue; const t = el.textContent.replace(/\u00a0/g, ' '); if (/(?<!\d)15 (?:Jun|يونيو)/.test(t) && !/22 (?:Jun|يونيو)/.test(t)) out.june.push(t.trim().slice(0, 70)); }
    return out;
  });
  for (const w of new Set(got.past)) say(p.name, `past the screen: ${w}`); for (const w of new Set(got.cut)) say(p.name, `cut: ${w}`); for (const w of new Set(got.june)) say(p.name, `one June date alone: "${w}"`);
  for (const q of new Set(got.quotes)) { if (SAID.some((r) => r.test(q))) continue; const off = held(q, seed); if (off) say(p.name, `in quotation marks, and not in the seed: "${off.slice(0, 120)}"`); }
}

/* The drawings alone. A drawing with nothing to draw is nothing, and the page says it in a line. */
const shapes = await bundle(`
import { env, iso, day, typed, set } from '../lib/env.mjs'; import { TODAY } from '../lib/project.mjs'; import { WHO } from './data.mjs';
import { finishes } from './draw/finish.mjs'; import { slips } from './draw/slips.mjs'; import { sides } from './draw/sides.mjs'; import { lates, pair } from './draw/lates.mjs'; import { months } from './draw/months.mjs'; import { load, weekNames } from './draw/load.mjs';
import { budgetBar } from './draw/money.mjs'; import { tracks, values } from './draw/benefit.mjs'; import { stagePath } from './draw/stages.mjs'; import { terms } from './draw/terms.mjs'; import { silence, quiet } from './draw/silence.mjs'; import { standing } from './draw/standing.mjs'; import { along, behind } from './draw/behind.mjs';
const rows = (n, f) => Array.from({ length: n }, (_, i) => f(i)); const on = (i, a = 0, step = 3) => iso(day('2027-01-10') + a + i * step); const who = Object.values(WHO); const name = (i) => typed(['Release for user acceptance testing', 'Go-live', 'Integrate with the hospital information system'][i % 3] + (i > 2 ? ' ' + i : '')); const plainName = (i) => 'Record number ' + i; const list = '#';
window.DRAW = {
  finishes: (w, n) => finishes(w, rows(n, (i) => ({ id: 'p' + i, name: 'Project ' + i, start: '2026-12-01', contract: on(i, 90, 2), likely: on(i, 100, 2), state: 'risk' })), { list }),
  slips: (w, n) => slips(w, rows(n, (i) => ({ name: name(i), due: on(i, 40, 2), lands: on(i, 70, 2) })), { list }),
  sides: (w, n) => sides(w, { above: { name: 'You owe', items: rows(Math.ceil(n / 3), (i) => ({ name: name(i), due: on(i, 30) })) }, below: { name: 'They owe', items: rows(Math.floor((n * 2) / 3), (i) => ({ name: name(i), due: on(i, 0) })) }, list }),
  lates: (w, n) => lates(w, rows(n, (i) => ({ who: who[i % who.length], name: name(i), note: 'Someone', due: on(i % 15), end: 'Waits' })), { list }),
  longLates: (w, n) => lates(w, rows(n, (i) => ({ who: who[i % who.length], name: name(i), note: 'Someone', due: i ? '2027-03-01' : '2026-10-20', end: 'Waits' })), { list }),
  pair: (w, n) => pair(w, rows(Math.min(n, 2), (i) => ({ who: who[i], name: name(i), due: on(i, 30) }))),
  months: (w, n) => months(w, rows(n, (i) => [plainName(i), on(i % 240, 0, 1), 'layla', 0, ['kept', 'late', 'held', 'open'][i % 4]])),
  load: (w, n) => load(Math.min(w, 300), rows(Math.min(n, 12), (i) => i % 9), { weeks: rows(Math.min(n, 12), (i) => on(i, 60, 7)) }),
  money: (w, n) => budgetBar(w, rows(n, (i) => ({ name: name(i), plain: name(i).replace(/<[^>]+>/g, ''), budget: 1000 * (i + 1), spent: i * 100 })), { budget: 500 * n * (n + 1), ends: { planned: 510 * n * (n + 1), pace: 600 * n * (n + 1) }, list }),
  tracks: (w, n) => tracks(w, rows(n, (i) => ({ name: name(i), note: 'Someone', state: 'risk', word: 'Short of its target', before: 10, now: 5, when: '31 January', target: 2, by: '30 April', small: true })), { list }),
  stages: (w, n) => stagePath(w, rows(n ? 4 : 0, (i) => ({ id: 's' + i, name: 'Stage ' + i, ready: 1, of: Math.max(1, n) })), { now: 's0', chosen: 's0', along: { name: 'Along', ready: 1, of: 3 } }),
  silence: (w, n) => silence(w, { since: n ? iso(day(TODAY) - n) : null, need: n ? iso(day(TODAY) - Math.floor(n / 3)) : null, words: 'Last word' }),
  waited: (w, n) => silence(w, { since: null, start: TODAY, need: n ? iso(day(TODAY) + n) : null, words: 'No word yet' }),
  quiet: (w, n) => quiet(Math.min(w, 220), { since: n ? iso(day(TODAY) - n) : null }),
};
window.shape = (key, w, n, ar) => { env.lang = ar ? 'ar' : 'en'; env.rtl = !!ar; document.documentElement.dir = ar ? 'rtl' : 'ltr'; env.size = w < 500 ? 'phone' : w < 900 ? 'tablet' : 'desktop'; const html = window.DRAW[key](w, n); document.body.innerHTML = '<div id="here" style="position:relative;margin:0 60px;width:' + w + 'px">' + html + '</div>'; const box = document.getElementById('here'); const labels = [...box.querySelectorAll('.lb')].map((e) => { const r = document.createRange(); r.selectNodeContents(e); return { t: e.textContent.trim(), q: [...r.getClientRects()].filter((c) => c.width > 1) }; }).filter((l) => l.t); let on = ''; for (let i = 0; i < labels.length && !on; i++) for (let j = i + 1; j < labels.length && !on; j++) for (const a of labels[i].q) for (const b of labels[j].q) if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 5) on = labels[i].t.slice(0, 30) + ' | ' + labels[j].t.slice(0, 30); const edge = box.getBoundingClientRect(); const out = labels.find((l) => l.q.some((c) => c.right > edge.right + 4.6 || c.left < edge.left - 4.6)); return { empty: !html, nan: /NaN|undefined|Infinity/.test(html), neg: /(?:width|height|r)="-/.test(html), h: box.offsetHeight, on, out: out && out.t.slice(0, 40) + ' [' + Math.round(Math.min(...out.q.map((c) => c.left)) - edge.left) + ', ' + Math.round(Math.max(...out.q.map((c) => c.right)) - edge.right) + ']' }; };`, 'shapes.js');
await page.setViewportSize({ width: 1440, height: 900 }); await page.goto(`${pathToFileURL(join(ui, 'pages/roles/run.html')).href}#still`); await page.addScriptTag({ path: shapes });
for (const key of await page.evaluate(() => Object.keys(window.DRAW))) for (const w of [1064, 720, 358]) for (const n of [0, 1, 2, 30, 200]) for (const ar of [false, true]) {
  const where = `${key}, ${n} rows, ${w} wide${ar ? ', Arabic' : ''}`; const r = await page.evaluate(([a, b, c, d]) => { try { return window.shape(a, b, c, d); } catch (e) { return { error: e.message }; } }, [key, w, n, ar]);
  if (r.error) say(where, r.error); else { if (n === 0 && !r.empty) say(where, 'draws something from nothing'); if (r.nan) say(where, 'holds a number that is none'); if (r.neg) say(where, 'has a negative length'); if (r.h > 1400) say(where, `stands ${r.h} tall`); if (r.on) say(where, `words on words: ${r.on}`); if (r.out) say(where, `words past its edge: ${r.out}`); }
}
await browser.close(); console.log(bad.length ? `\n${bad.join('\n\n')}\n\n${bad.length} to settle in this set's own check` : "\nThis set's own check passes."); if (bad.length) process.exitCode = 1;
