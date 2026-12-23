/**
 * Checks every picture of the workbench in the page itself. `node docs/ui/kit/workbench/check.mjs [filter …]`
 * Fails on: a page wider than its screen, words under 13 points, a control under 44 by 44 on a phone or tablet (24 on a desktop), words past their own box, one orange action too many,
 * two labels on each other in a drawing, and anything axe finds. Then it asks what no picture shows: that a phone's page never scrolls across with text at 130% and 200%, that
 * the late things are counted alike on every page, that the bar at the foot has one place, and that the handle in What if answers to the keyboard. The kit's own check knows the reference pages only; this one is meant to go into it.
 */
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { PICTURES, SIZES } from './pictures.mjs';

const here = dirname(fileURLToPath(import.meta.url)); const ui = join(here, '../..'); const need = createRequire(join(ui, '../../apps/e2e/package.json'));
const { chromium } = need('playwright'); const { AxeBuilder } = need('@axe-core/playwright'); const only = process.argv.slice(2); let bad = 0;

const measure = (touch) => {
  const out = []; const say = (what, el) => out.push(`${what}: ${el.tagName.toLowerCase()}.${el.className?.baseVal ?? el.className} "${(el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 50)}"`);
  if (document.documentElement.scrollWidth > innerWidth) out.push(`wider than the screen by ${document.documentElement.scrollWidth - innerWidth}`);
  const shown = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !el.closest('.sr,[hidden],[inert]') && getComputedStyle(el).visibility !== 'hidden'; };
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); const small = new Set();
  while (walk.nextNode()) { const el = walk.currentNode.parentElement; if (!walk.currentNode.data.trim() || el.closest('script,style') || !shown(el)) continue; const px = parseFloat(getComputedStyle(el).fontSize); if (px < 13 && !small.has(el)) { small.add(el); say(`${px} point words`, el); } }
  const min = touch ? 44 : 24;
  for (const el of document.querySelectorAll('main button,main a,main input,[role=slider],.panel button')) {
    if (!shown(el)) continue; const r = (el.matches('.stretch') ? el.closest('.row') : el.closest('.field') ?? el).getBoundingClientRect(); let w = r.width; let h = r.height;
    for (const side of ['::before', '::after']) { const a = getComputedStyle(el, side); if (a.content === 'none' || a.position !== 'absolute') continue; if (getComputedStyle(el).position === 'static' && el.offsetParent) { const q = el.offsetParent.getBoundingClientRect(); w = q.width; h = q.height; continue; } w += Math.max(0, -parseFloat(a.left) || 0) + Math.max(0, -parseFloat(a.right) || 0); h += Math.max(0, -parseFloat(a.top) || 0) + Math.max(0, -parseFloat(a.bottom) || 0); }
    if (h < min - 0.5 || w < Math.min(min, 40) - 0.5) say(`${Math.round(w)} by ${Math.round(h)} to press`, el);
  }
  for (const el of document.querySelectorAll('main .lb,main button,main td,main th,main h1,main h2,main p')) if (shown(el) && el.scrollWidth > el.clientWidth + 4 && !['inline', 'contents'].includes(getComputedStyle(el).display) && !el.closest('svg')) say(`words ${el.scrollWidth - el.clientWidth} past their box`, el);
  for (const host of document.querySelectorAll('main [data-draw]')) { const labels = [...host.querySelectorAll('.lb')].filter((e) => shown(e) && e.textContent.trim()).map((e) => [e, [...e.querySelectorAll('*'), e].flatMap((x) => [...x.childNodes].filter((n) => n.nodeType === 3 && n.data.trim()).map((n) => { const q = document.createRange(); q.selectNodeContents(n); return q.getBoundingClientRect(); }))]);
    for (let i = 0; i < labels.length; i++) for (let j = i + 1; j < labels.length; j++) if (labels[i][1].some((p) => labels[j][1].some((q) => Math.min(p.right, q.right) - Math.max(p.left, q.left) > 2 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 4))) out.push(`labels on each other: "${labels[i][0].textContent.trim().slice(0, 30)}" and "${labels[j][0].textContent.trim().slice(0, 30)}"`); }
  for (const box of document.querySelectorAll('.two')) { const el = box.querySelector('bdi') ?? box; if (!el.dataset.whole || !shown(box)) continue; const was = el.innerHTML; const n = el.firstChild.textContent.split(' ').length; const lh = parseFloat(getComputedStyle(box).lineHeight); const lines = Number(box.dataset.lines) || 2;
    el.textContent = `${el.dataset.whole.split(' ').slice(0, n + 1).join(' ')}…`; const q = document.createRange(); q.selectNodeContents(el); const tall = q.getBoundingClientRect().height; el.innerHTML = was; if (tall <= lines * lh + 2) say(`a name cut with room for another word: ${el.dataset.whole}`, box); }
  const go = [...document.querySelectorAll('.btn.go')].filter(shown); if (go.length > 1) out.push(`${go.length} orange actions`);
  return [...new Set(out)];
};

const browser = await chromium.launch(); const context = {}; const queue = PICTURES.filter((p) => !only.length || only.some((f) => new RegExp(f).test(p.name)));
const work = async () => {
  for (let p; (p = queue.shift());) {
    const [width, height] = SIZES[p.size]; const cx = (context[p.size] ??= browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce', hasTouch: p.size !== 'desktop' })); const page = await (await cx).newPage(); const found = []; page.on('pageerror', (e) => found.push(`error: ${e.message}`));
    await page.goto(`${pathToFileURL(join(ui, 'pages/workbench', `${p.page}.html`)).href}#${[p.lang === 'ar' && 'ar', p.look === 'dark' && 'dark', p.state && `state=${p.state}`].filter(Boolean).join(',')}`, { waitUntil: 'load' }); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(250);
    found.push(...await page.evaluate(measure, p.size !== 'desktop')); const axe = await new AxeBuilder({ page }).analyze(); for (const v of axe.violations) found.push(`axe ${v.id}: ${v.nodes.length} × ${v.nodes[0].target.join(' ')} ${v.nodes[0].any[0]?.message ?? ''}`.slice(0, 260));
    if (found.length) { bad += found.length; console.log(`${p.name}\n  ${found.slice(0, 14).join('\n  ')}${found.length > 14 ? `\n  and ${found.length - 14} more` : ''}`); } await page.close();
  }
};
await Promise.all([work(), work()]);

/* ---- what no picture shows ---- */
const fails = (where, what) => { bad += 1; console.log(`${where}\n  ${what}`); }; const open = async (page, hash, size = 'phone') => { const [width, height] = SIZES[size]; const p = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce', hasTouch: size !== 'desktop' }); await p.goto(`${pathToFileURL(join(ui, 'pages/workbench', `${page}.html`)).href}#${hash}`, { waitUntil: 'load' }); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(200); return p; };
if (!only.length || only.includes('large')) {
  const todo = [...new Set(PICTURES.filter((p) => p.size === 'phone').map((p) => `${p.page}|${p.state ?? ''}`))].flatMap((k) => ['en', 'ar'].flatMap((lang) => [1.3, 2].map((text) => [...k.split('|'), lang, text])));
  const wide = async () => { for (let q; (q = todo.shift());) { const [page, state, lang, text] = q; const p = await open(page, [lang === 'ar' && 'ar', state && `state=${state}`, `text=${text}`].filter(Boolean).join(',')); const over = await p.evaluate(() => { const o = document.documentElement.scrollWidth - innerWidth; if (o <= 0) return null; const far = [...document.querySelectorAll('main *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1) && !e.closest('.slide,.cast,[inert],.sr'); }).slice(0, 3).map((e) => `${e.tagName.toLowerCase()}.${e.className?.baseVal ?? e.className} "${e.textContent.trim().slice(0, 30)}"`); return `${o} wider: ${far.join(' | ')}`; }); const met = (await p.evaluate(measure, true)).filter((m) => /^(labels|error)/.test(m)).join('\n  '); if (over || met) fails(`${page} ${state} ${lang} at ${text * 100}%`, [over, met].filter(Boolean).join('\n  ')); await p.close(); } }; await Promise.all([wide(), wide()]);
}
if (!only.length || only.includes('one')) {
  const late = {}; for (const [page, state, find] of [['schedule', '', '[data-key="show:late"] .n'], ['tasks', 'state=list', '[data-key="show:late"] .n'], ['commitments', '', '.wb-n']]) { const p = await open(page, state, 'desktop'); late[page] = await p.evaluate((f) => /\d+(?= late)|^\d+$/.exec(document.querySelector(f)?.textContent.trim() ?? '')?.[0], find); await p.close(); } if (new Set(Object.values(late)).size !== 1) fails('late things', JSON.stringify(late));
  const bars = {}; for (const [page, state] of [['schedule', 'now'], ['schedule', 'chosen'], ['register', 'chosen'], ['whatif', 'compare'], ['whatif', '']]) { const p = await open(page, state && `state=${state}`, 'desktop'); bars[`${page} ${state}`] = await p.evaluate(() => { const r = document.querySelector('.bar0').getBoundingClientRect(); return [r.left, r.right, innerHeight - r.bottom].map(Math.round).join(' '); }); await p.close(); } for (const [k, v] of Object.entries(bars)) if (v !== (k === 'whatif ' ? '616 1416 20' : '312 1416 20')) fails(`the bar at the foot, ${k}`, v);
  for (const lang of ['', 'ar']) { const p = await open('whatif', lang, 'desktop'); await p.focus('.ovl input'); const read = () => p.evaluate(() => document.querySelector('.ovl input').value); const seen = []; for (const key of [lang ? 'ArrowLeft' : 'ArrowRight', 'ArrowUp', lang ? 'ArrowRight' : 'ArrowLeft', 'Shift+ArrowUp', 'PageUp', 'End', 'Home']) { await p.keyboard.press(key); seen.push(await read()); } if (seen.join(' ') !== '55 60 55 56 66 100 50') fails(`the handle in What if ${lang}`, seen.join(' ')); await p.close(); }
}
await browser.close(); console.log(bad ? `${bad} to put right` : 'nothing to put right'); process.exitCode = bad ? 1 : 0;
