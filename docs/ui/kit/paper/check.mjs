/**
 * Checks the paper pages in every state, width, language and appearance of the picture list. node docs/ui/kit/paper/check.mjs [filter]
 * Fails on: a page wider than its screen, words under 13 points (a page shown as a picture is a picture), a control under 44 by 44 on a phone or tablet (24 on a desktop),
 * words past their own box, notes that lie on one another, more than one orange action, no way to act on the first screen, labels on each other in a drawing,
 * a note further than a line from the words it is about with no line drawn back to them, a caption that runs into the one beside it, an Arabic letter drawn by any family but the app's own, an English name
 * in the middle of an Arabic sentence, and anything axe finds. Then it presses every control with the keyboard, in the pages that hold a decision,
 * and fails where the focus is lost.
 */
import { setPriority } from 'node:os';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { PICTURES, SIZES, address } from './pictures.mjs';

setPriority(15);
const need = createRequire(join(dirname(fileURLToPath(import.meta.url)), '../../../../apps/e2e/package.json')); const { chromium } = need('playwright'); const { AxeBuilder } = need('@axe-core/playwright');
const only = process.argv.slice(2); let bad = 0; const list = PICTURES.filter((p) => !only.length || only.some((f) => new RegExp(f).test(p.name)));

const measure = (touch) => {
  const out = []; const say = (what, el) => out.push(`${what}: ${el.tagName.toLowerCase()}.${el.className?.baseVal ?? el.className} "${(el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 50)}"`);
  if (document.documentElement.scrollWidth > innerWidth) out.push(`wider than the screen by ${document.documentElement.scrollWidth - innerWidth}`);
  const shown = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !el.closest('.sr') && !el.closest('[hidden]') && getComputedStyle(el).visibility !== 'hidden'; };
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); const small = new Set();
  while (walk.nextNode()) { const el = walk.currentNode.parentElement; if (!walk.currentNode.data.trim() || !shown(el) || el.closest('script,style,.cov')) continue; const px = parseFloat(getComputedStyle(el).fontSize); if (px < 13 && !small.has(el)) { small.add(el); say(`${px} point words`, el); } }
  for (const el of document.querySelectorAll('button,a,input,textarea')) {
    if (!shown(el) || el.closest('.cov')) continue; if (el.closest('p,li') && getComputedStyle(el).display === 'inline' && el.classList.contains('noted')) continue; /* words of the document that open their fact: the line is the target */
    const r = (el.matches('.field input,.field textarea') ? el.closest('.field') : el).getBoundingClientRect(); const a = getComputedStyle(el, '::after'); const more = a.content !== 'none' && a.position === 'absolute' ? [a.left, a.right, a.top, a.bottom].map((v) => Math.max(0, -parseFloat(v) || 0)) : [0, 0, 0, 0]; const wide = r.width + more[0] + more[1]; const high = r.height + more[2] + more[3]; const min = touch ? 44 : 24;
    if (high < min - 0.5 || wide < Math.min(min, 40) - 0.5) say(`${Math.round(wide)} by ${Math.round(high)} to press`, el);
  }
  for (const el of document.querySelectorAll('.btn,.answers button,.choice,.row,.file .fw,.note,.pline')) if (shown(el) && el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).display !== 'inline') say(`words ${el.scrollWidth - el.clientWidth} past their box`, el);
  const notes = [...document.querySelectorAll('.note,.ntop')].filter(shown).map((e) => [e, e.getBoundingClientRect()]).sort((a, b) => a[1].top - b[1].top); for (let i = 1; i < notes.length; i++) if (notes[i][1].top < notes[i - 1][1].bottom - 1) say(`a note ${Math.round(notes[i - 1][1].bottom - notes[i][1].top)} into the one above`, notes[i][0]);
  for (const host of document.querySelectorAll('.draw')) { const box = (e) => { const r = document.createRange(); r.selectNodeContents(e); return [...r.getClientRects()].filter((q) => q.width > 1); }; const labels = [...host.querySelectorAll('.lb')].filter((e) => shown(e) && e.textContent.trim()).map((e) => [e, box(e)]); const f = host.getBoundingClientRect();
    for (let i = 0; i < labels.length; i++) { for (const q of labels[i][1]) if (Math.max(f.left - q.left, q.right - f.right) > 1.5) { say('past the drawing’s edge', labels[i][0]); break; } for (let j = i + 1; j < labels.length; j++) if (labels[i][1].some((p) => labels[j][1].some((q) => Math.min(p.right, q.right) - Math.max(p.left, q.left) > 2 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 4))) say('labels on each other', labels[j][0]); } }
  for (const el of document.querySelectorAll('[data-off]')) if (Math.abs(Number(el.dataset.off)) > 28 && (el.classList.contains('oneline') || !['::before', '::after'].some((q) => parseFloat(getComputedStyle(el, q).height) > Number(el.dataset.off) - 8))) say(`a note ${el.dataset.off} from its words`, el);
  for (const shelf of document.querySelectorAll('.shelf:not(.asrows),.stands')) { const words = [...shelf.querySelectorAll('.file .fw')].filter(shown).map((e) => { const q = document.createRange(); q.selectNodeContents(e); return [e, [...q.getClientRects()].filter((x) => x.width > 1)]; }); for (let i = 0; i < words.length; i++) for (let j = i + 1; j < words.length; j++) if (words[i][1].some((a) => words[j][1].some((b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > -4 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 4))) say('a caption against the next one', words[j][0]); }
  if (document.documentElement.lang === 'ar') for (const el of document.querySelectorAll('p,h1,h2,h3,.act,.btn,.t-note')) if (shown(el) && !el.closest('[lang=en],.cov,.doc') && !el.querySelector('p,h1,h2,h3,bdi.line')) { const t = el.textContent.replace(/[\u2066-\u2069\u200e\u200f]/g, ''); if (/[\u0600-\u06ff]{2,}[^:،.\n]*\s(Qamar|Bayan|Sarab|Annex)\b/.test(t)) say('an English name inside an Arabic sentence', el); }
  /* Everything that holds an Arabic letter, for the browser to say which family drew it. */
  document.querySelectorAll('body *').forEach((el) => { if (!el.closest('.cov,script,style') && [...el.childNodes].some((n) => n.nodeType === 3 && /[\u0620-\u064a]/.test(n.data)) && shown(el)) el.dataset.arab = ''; });
  const over = document.querySelector('[role=dialog][aria-modal=true]'); const orange = [...(over ?? document).querySelectorAll('.btn.go')].filter(shown); const live = orange.filter((e) => { const c = getComputedStyle(e).backgroundColor; return !/rgba\(.*, 0\)|transparent/.test(c); }); if (live.length > 1) out.push(`${live.length} orange actions: ${live.map((e) => e.textContent.trim()).join(' / ')}`);
  const first = live[0]; const huge = parseFloat(getComputedStyle(document.documentElement).fontSize) >= 24 && document.querySelector('.les'); /* at twice the size the action stays with the lesson it answers */ if (first && !huge && scrollY === 0 && first.getBoundingClientRect().bottom > innerHeight) say(`the first action ends at ${Math.round(first.getBoundingClientRect().bottom)}`, first);
  for (const el of document.querySelectorAll('[role=dialog],nav,main,[role=menu]')) if (!el.closest('[hidden]') && el.matches('[role=dialog]') && !el.getAttribute('aria-label')) say('a panel without a name', el);
  return out;
};
const browser = await chromium.launch(); const queue = [...list];
const work = async () => { for (let p; (p = queue.shift());) {
  const [width, height] = SIZES[p.size]; const context = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce' }); const page = await context.newPage(); const found = [];
  page.on('pageerror', (e) => found.push(`error: ${e.message}`)); page.on('console', (m) => m.type() === 'error' && !/CORS|ERR_FAILED/.test(m.text()) && found.push(`console: ${m.text()}`));
  await page.goto(address(p, false), { waitUntil: 'load' }); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(200); found.push(...await page.evaluate(measure, p.size !== 'desktop'));
  const cdp = await context.newCDPSession(page); await cdp.send('DOM.enable'); await cdp.send('CSS.enable'); const { root } = await cdp.send('DOM.getDocument'); const { nodeIds } = await cdp.send('DOM.querySelectorAll', { nodeId: root.nodeId, selector: '[data-arab]' });
  for (const nodeId of nodeIds) { const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId }); const other = fonts.filter((f) => !/^(IBM Plex Sans Arabic|Inter)/.test(f.familyName)); if (other.length) { const { outerHTML } = await cdp.send('DOM.getOuterHTML', { nodeId }); found.push(`Arabic drawn in ${other.map((f) => f.familyName).join(', ')}: ${outerHTML.replace(/<[^>]+>/g, '').slice(0, 40)}`); } }
  const axe = await new AxeBuilder({ page }).options({ preload: false }).disableRules(['landmark-no-duplicate-banner', 'landmark-unique']).exclude('.cov').analyze(); for (const v of axe.violations.filter((v) => !(v.id === 'region' && v.nodes.every((n) => String(n.target) === '.live')))) /* the go-live line of the shell, which leaves the bar when words are very large */ found.push(`axe ${v.id}: ${v.nodes.slice(0, 3).map((n) => `${n.target.join(' ')} ${n.any[0]?.message ?? ''}`).join(' | ')}`);
  bad += found.length; console.log(found.length ? `${p.name}\n  ${[...new Set(found)].join('\n  ')}` : `${p.name} ok`); await context.close();
} };
await Promise.all([work(), work()]);
/* The keyboard: each control that changes the page in place is pressed, and the focus has to be somewhere a person can go on from. */
for (const name of ['report-approve', 'pack', 'pack-link', 'charter', 'contract', 'documents', 'knowledge', 'lesson', 'file']) { if (only.length && !only.some((f) => new RegExp(f).test(name))) continue;
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' }); await page.goto(address({ page: name, lang: 'en', look: 'light' }, false)); await page.evaluate(() => document.fonts.ready);
  const all = await page.evaluate(() => [...new Set([...document.querySelectorAll('main [data-do]:not([data-do=none])')].filter((e) => e.getBoundingClientRect().width && e.matches('button,a,input,[tabindex]')).map((e) => e.dataset.do))]);
  const kinds = {}; const some = all.filter((to) => { const k = to.split(':')[0]; kinds[k] = (kinds[k] ?? 0) + 1; return kinds[k] <= 2; }); /* Two of each kind: sixty facts of one contract open the same way. */
  for (const to of some) { await page.reload(); await page.evaluate(() => document.fonts.ready); const el = page.locator(`main :is(button,a,input,[tabindex])[data-do="${to}"]`).first(); if (!await el.count()) continue; await el.focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(140); const at = await page.evaluate(() => document.activeElement === document.body ? 'nowhere' : ''); if (at) { bad++; console.log(`${name}: after ${to} the focus is ${at}`); } }
  console.log(`${name}: ${some.length} controls pressed`); await page.close(); }
await browser.close(); console.log(bad ? `${bad} to fix` : 'all pass'); process.exit(bad ? 1 : 0);
