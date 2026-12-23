/**
 * Checks every page at every width, language, appearance and text size. node docs/ui/kit/check.mjs [filter] [--at=320,720]
 * `--at` runs the light pages at other widths: 320 is a 1280 window at 400%, 720 a 1440 window at 200%.
 * Fails on: a page wider than its screen, words under 13 points, a control under 44 by 44 on a phone or tablet (24 on a desktop), words cut by their own box,
 * a label on another label, a line through a label's words, a cut name past its column, one orange action too many, a first action below the first screen,
 * a thing to press under the phone's bars, a focus the bars hide, headings side by side that don't share a line, a large thing that starts elsewhere than on the other pages,
 * a record's name the demo project doesn't hold, and anything axe finds.
 * It also holds the drawings and the words to what they say: a landing stands as many days from its date as its number says, a row's name is level with its mark,
 * no label's ground covers a mark, a day and its month and a clause and its number stay on one line, a source's card marks the date it stands beside, no dot is left at
 * a line's end, a date keeps clear of the name after it, a percent sign stands on its figure's right, and the eight tasks planned before today are never called past their dates.
 * A go-live date past the contract is red or stands beside its red count, the testing release never shows one of its two dates alone, no Arabic line says the system is restarted,
 * a state that opens something says true or false, and at a large text size the lines of one label start on one edge.
 * Then it presses every control with the keyboard and fails where the focus is lost, and watches a change being tried: a date is shown that neither plan holds, the frame moves,
 * or the open list and the drawing give one task two dates. It prints the brief for the call and fails if a forecast, a private part or a control is on the paper; holds Coming up
 * to every date the project has in the next two weeks; and draws the slip line and the other drawings on the kit's sheet, on days this project hasn't had.
 */
import { setPriority } from 'node:os';
import { createRequire } from 'node:module';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { PICTURES, SIZES, hash } from './pictures.mjs';
import { DATED } from './lib/project.mjs';

setPriority(15);
const here = dirname(fileURLToPath(import.meta.url)); const ui = join(here, '..'); const root = join(ui, '../..'); const need = createRequire(join(root, 'apps/e2e/package.json'));
const { chromium } = need('playwright'); const { AxeBuilder } = need('@axe-core/playwright');
const at = process.argv.find((a) => a.startsWith('--at='))?.slice(5).split(',').map(Number); const only = process.argv.slice(2).filter((a) => !a.startsWith('--')); let bad = 0;

/** What the demo project holds, as its seed types it. A name on a page has to be in here, letter for letter. */
const plain = (s) => s.replace(/\\(['"`])/g, '$1').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim();
const HELD = plain(['packages/db/seed', 'apps/e2e/fixtures'].flatMap((d) => readdirSync(join(root, d)).filter((f) => /\.(ts|json|md|txt)$/.test(f)).map((f) => readFileSync(join(root, d, f), 'utf8'))).join('\n'));

/** Measured in the page: what a person would see and press. */
const measure = ([touch, other, scaled]) => {
  const out = []; const say = (what, el) => out.push(`${what}: ${el.tagName.toLowerCase()}.${el.className?.baseVal ?? el.className} "${(el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 50)}"`);
  if (document.documentElement.scrollWidth > innerWidth) out.push(`wider than the screen by ${document.documentElement.scrollWidth - innerWidth}`);
  const shown = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !el.closest('.sr') && !el.closest('[hidden]') && getComputedStyle(el).visibility !== 'hidden'; };
  const wordsOf = (el) => { const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); const all = []; while (w.nextNode()) { if (!w.currentNode.data.trim() || w.currentNode.parentElement.closest('.sr')) continue; const r = document.createRange(); r.selectNodeContents(w.currentNode); for (const q of r.getClientRects()) if (q.width > 1) all.push(q); } return all; };
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); const small = new Set();
  while (walk.nextNode()) { const el = walk.currentNode.parentElement; if (!walk.currentNode.data.trim() || !shown(el) || el.closest('script,style')) continue; const px = parseFloat(getComputedStyle(el).fontSize); if (px < 13 && !small.has(el)) { small.add(el); say(`${px} point words`, el); } }
  for (const el of document.querySelectorAll('button,a,input,[role=slider]')) {
    if (!shown(el) || el.closest('.leaf[aria-hidden=true]')) continue; const r = (el.matches('.stretch') ? el.closest('.row') : el.matches('.field input') ? el.closest('.field') : el).getBoundingClientRect(); const after = getComputedStyle(el, '::after'); const more = after.content !== 'none' && after.position === 'absolute' ? [after.left, after.right, after.top, after.bottom].map((v) => Math.max(0, -parseFloat(v) || 0)) : [0, 0, 0, 0]; const wide = r.width + more[0] + more[1]; const high = r.height + more[2] + more[3]; const min = touch ? 44 : 24;
    if (high < min - 0.5 || wide < Math.min(min, 40) - 0.5) say(`${Math.round(wide)} by ${Math.round(high)} to press`, el);
  }
  for (const el of document.querySelectorAll('.lb,.btn,.answers button,.choice,.row,.entry')) if (shown(el) && !el.querySelector('.hold') && el.scrollWidth > el.clientWidth + (el.matches('.lb') || el.querySelector('[data-src]') ? 5 : 2) && getComputedStyle(el).display !== 'inline') say(`words ${el.scrollWidth - el.clientWidth} past their box`, el);

  for (const host of document.querySelectorAll('.draw')) {
    if (host.closest('.leaf[aria-hidden=true]')) continue;
    const labels = [...host.querySelectorAll('.lb')].filter((e) => shown(e) && e.textContent.trim()).map((e) => ({ e, words: wordsOf(e), open: ![...e.querySelectorAll('.gr')].some((g) => !/, 0\)$|transparent/.test(getComputedStyle(g).backgroundColor)) }));
    /* Labels that lie on one another. */
    for (let i = 0; i < labels.length; i++) for (let j = i + 1; j < labels.length; j++) for (const p of labels[i].words) for (const q of labels[j].words) { const x = Math.min(p.right, q.right) - Math.max(p.left, q.left); const y = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top); if (x > 2 && y > 4 * Math.max(1, scaled)) { out.push(`labels on each other: "${labels[i].e.textContent.trim().slice(0, 30)}" and "${labels[j].e.textContent.trim().slice(0, 30)}"`); } }
    /* No words pass the drawing's own edge. */
    const frame = host.getBoundingClientRect(); for (const l of labels) for (const q of l.words) { const by = Math.max(frame.left - q.left, q.right - frame.right); if (by > 1.5) { out.push(`"${l.e.textContent.trim().slice(0, 40)}" ${Math.round(by)} past the drawing's edge`); break; } }
    /* Counted days stand clear of the diamonds they lead to. */
    for (const g of host.querySelectorAll('[data-ticks]')) { const a = g.getBoundingClientRect(); for (const m of host.querySelectorAll('[data-mark]')) { const b = m.getBoundingClientRect(); if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0) out.push(`ticks run into a diamond by ${(Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)).toFixed(1)}`); } }
    /* At a large text size the lines of one label start on one edge. */
    if (scaled > 1) for (const l of labels) { const cs = getComputedStyle(l.e); if (cs.textAlign === 'center' || cs.textAlign === 'end') continue; const rtl = document.dir === 'rtl'; const rows = []; for (const q of l.words) { const r = rows.find((x) => Math.abs(x.mid - (q.top + q.height / 2)) < q.height / 2); const s = rtl ? -q.right : q.left; if (r) r.s = Math.min(r.s, s); else rows.push({ mid: q.top + q.height / 2, s }); } const off = Math.max(...rows.map((r) => r.s)) - Math.min(...rows.map((r) => r.s)); if (rows.length > 1 && off > 1) out.push(`the lines of "${l.e.textContent.trim().slice(0, 40)}" start ${off.toFixed(1)} apart`); }
    /* A line through words: whatever lies over the labels, and what lies under a label that has no ground of its own. */
    for (const shape of host.querySelectorAll('svg path,svg rect,svg circle')) {
      const box = shape.getBoundingClientRect(); const over = !!shape.closest('.over'); const cs = getComputedStyle(shape); if ((cs.stroke === 'none' && cs.fill === 'none') || !(box.width || box.height)) continue; const m = shape.getScreenCTM()?.inverse(); if (!m) continue;
      for (const l of labels) { if (!over && !l.open) continue; let hit = 0; for (const q of l.words) {
        const top = q.top + q.height * 0.24; const bottom = q.bottom - q.height * 0.24; if (box.right < q.left || box.left > q.right || box.bottom < top || box.top > bottom) continue;
        for (let x = q.left + 1; x < q.right; x += 2) for (let y = top; y < bottom; y += 3) { const p = new DOMPoint(x, y).matrixTransform(m); if ((cs.stroke !== 'none' && shape.isPointInStroke(p)) || (cs.fill !== 'none' && shape.isPointInFill(p))) hit++; }
      } if (hit > 1) out.push(`a line through "${l.e.textContent.trim().slice(0, 40)}"`); }
    }
  }
  /* A name that is cut stays inside the column it stands in. */
  for (const el of document.querySelectorAll('.two,.line')) { if (!shown(el)) continue; const box = (el.classList.contains('two') ? el : el.closest('.lb,.grow,li,td,p,div')).getBoundingClientRect(); for (const q of wordsOf(el)) if (q.left < box.left - 1.5 || q.right > box.right + 1.5) { say(`a name ${Math.round(Math.max(box.left - q.left, q.right - box.right))} past its column`, el); break; } }
  /* Parts that stand side by side have their headings on one line. */
  if (!scaled || scaled === 1) for (const row of document.querySelectorAll('.cols')) { const heads = [...row.children].map((c) => [c, c.querySelector('.hd h2')]).filter(([c, h]) => h && shown(h) && Math.abs(c.getBoundingClientRect().top - row.getBoundingClientRect().top) < 1).map(([, h]) => { const q = wordsOf(h)[0]; return [h, q.top + q.height / 2]; }); for (const [h, y] of heads) if (Math.abs(y - heads[0][1]) > 0.6) say(`${(y - heads[0][1]).toFixed(1)} off the line of the heading beside it`, h); }
  const go = [...document.querySelectorAll('.btn.go')].filter((b) => shown(b) && !b.closest('.leaf[aria-hidden=true]') && !/, 0\)$|transparent/.test(getComputedStyle(b).backgroundColor)); if (go.length > 1) out.push(`${go.length} orange actions`);
  const dock = document.querySelector('.dock')?.getBoundingClientRect(); const first = [...document.querySelectorAll('main .btn,main .answers,main .try,main .compare,main .entry')].filter(shown)[0]; const room = dock ? dock.top : innerHeight;
  if (!other && first && first.getBoundingClientRect().top + scrollY + Math.min(50, first.offsetHeight) > room) out.push(`first action at ${Math.round(first.getBoundingClientRect().top + scrollY)}, not whole on the first screen (${Math.round(room)})`);
  if (!other && dock) for (const el of document.querySelectorAll('.leaf:not([aria-hidden=true]) button,.leaf:not([aria-hidden=true]) a')) if (shown(el) && el.getBoundingClientRect().bottom > dock.top + 0.5) say(`${Math.round(el.getBoundingClientRect().bottom - dock.top)} under the tab bar`, el);
  return out;
};
/** Measured in the page: whether the marks and the words agree. */
const agree = () => {
  const out = []; const shown = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !el.closest('[hidden],.sr,.leaf[aria-hidden=true]'); }; const mid = (r, a = 'x') => (a === 'x' ? r.left + r.width / 2 : r.top + r.height / 2); const short = (el) => el.textContent.trim().slice(0, 44);
  const lines = (node, from = 0, to = node.length) => { const r = document.createRange(); r.setStart(node, from); r.setEnd(node, to); return [...r.getClientRects()].filter((q) => q.width > 0.5); };
  for (const host of document.querySelectorAll('.draw')) {
    if (host.closest('.leaf[aria-hidden=true]')) continue; const step = Number(host.dataset.step);
    if (step) for (const m of host.querySelectorAll('[data-days]')) { const post = host.querySelector(`[data-post="${m.dataset.of}"]`); if (!post) { out.push(`a landing with no post: ${m.dataset.of}`); continue; } const n = Math.abs(mid(m.getBoundingClientRect()) - mid(post.getBoundingClientRect())) / step; if (Math.abs(n - Math.abs(m.dataset.days)) > 0.35) out.push(`a landing drawn ${n.toFixed(1)} days from its date says ${m.dataset.days}`); }
    for (const l of host.querySelectorAll('.lb[data-row]')) { const g = host.querySelector(`svg [data-row="${l.dataset.row}"] [data-mark],svg [data-mark][data-row="${l.dataset.row}"]`); if (!g) continue; const w = document.createTreeWalker(l, NodeFilter.SHOW_TEXT); let top = Infinity; let bottom = -Infinity; while (w.nextNode()) for (const q of lines(w.currentNode)) { top = Math.min(top, q.top); bottom = Math.max(bottom, q.bottom); } const by = (top + bottom) / 2 - mid(g.getBoundingClientRect(), 'y'); if (Math.abs(by) > 1) out.push(`"${short(l)}" ${by.toFixed(1)} off its mark`); }
    for (const gr of host.querySelectorAll('.lb .gr')) { if (/, 0\)$|transparent/.test(getComputedStyle(gr).backgroundColor)) continue; for (const r of gr.getClientRects()) for (const m of host.querySelectorAll('svg:not(.over) [data-mark]')) { if (m.closest('.over')) continue; const q = m.getBoundingClientRect(); if (Math.min(r.right, q.right) - Math.max(r.left, q.left) > 1 && Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top) > 1) out.push(`the ground of "${short(gr)}" covers a mark`); } }
  }
  const month = '(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?|يناير|فبراير|مارس|أبريل|مايو|يونيو|يوليو|أغسطس|سبتمبر|أكتوبر|نوفمبر|ديسمبر)';
  const whole = new RegExp(`\\d{1,2}[ \u00a0]${month}|(?:Clause|البند)[ \u00a0](?:B\\.)?\\d[\\d.]*|Annex[ \u00a0][AB]\\b|SAR[ \u00a0][\\d.,]+M?`, 'g');
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) {
    const node = walk.currentNode; const el = node.parentElement; if (!node.data.trim() || !shown(el) || el.closest('script,style')) continue;
    for (const m of node.data.matchAll(whole)) { const q = lines(node, m.index, m.index + m[0].length); if (q.some((r) => Math.abs(r.top - q[0].top) > 6)) out.push(`"${m[0]}" is on two lines`); }
    if (document.dir === 'rtl' && !el.closest('[lang=en],bdi[dir=ltr]') && /\d%(?!\u2069)/.test(node.data)) out.push(`a percent sign left to luck: "${node.data.trim().slice(0, 40)}"`);
    const dot = node.data.indexOf('·'); if (dot >= 0) { const [a] = lines(node, dot, dot + 1); const rest = document.createRange(); const block = el.closest('p,li,.lb,.t-note,.t-small,div') ?? el; rest.setStart(node, dot + 1); rest.setEnd(block, block.childNodes.length); if (a && rest.toString().trim()) { const b = [...rest.getClientRects()].filter((q) => q.width > 3)[0]; if (b && b.top - a.top > 6) out.push(`a dot at a line's end: "${short(el)}"`); } }
  }
  for (const row of document.querySelectorAll('.row.by')) { const d = row.querySelector('.when'); const n = row.querySelector('.grow'); if (!d || !n || !shown(row)) continue; const box = (el) => { const t = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); const all = []; while (t.nextNode()) if (!t.currentNode.parentElement.closest('.sr')) all.push(...lines(t.currentNode)); return { left: Math.min(...all.map((r) => r.left)), right: Math.max(...all.map((r) => r.right)), top: Math.min(...all.map((r) => r.top)), bottom: Math.min(...all.map((r) => r.bottom)) }; }; const a = box(d); const b = box(n); if (b.top >= a.bottom - 4) continue; const gap = document.dir === 'rtl' ? a.left - b.right : b.left - a.right; if (gap < 11.5) out.push(`${Math.round(gap)} between "${d.textContent.trim()}" and its name`); }
  /* Go-live past the contract is red wherever it stands, or has its red count beside it. What a date was, and a letter, are words about it. */
  const late = /(?<![\d.])(?:26[ \u00a0](?:September|Sep|سبتمبر)|3[ \u00a0](?:October|Oct|أكتوبر)|3[ \u00a0](?:November|Nov|نوفمبر)|8[ \u00a0](?:December|Dec|ديسمبر)|15[ \u00a0](?:December|Dec|ديسمبر))/; const red = (el) => { const [r, g, b] = getComputedStyle(el).color.match(/[\d.]+/g).map(Number); return r > 1.8 * g && r > 1.6 * b; };
  const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); while (texts.nextNode()) { const node = texts.currentNode; const el = node.parentElement; if (!late.test(node.data) || !shown(el) || el.closest('.t-lead,.onpaper,.letter,textarea,script,.sr,.said')) continue; if (red(el)) continue; const block = el.closest('.mvw') ?? el.closest('.lb,li,td,.try,.col,.facts,p,button,div'); const all = block.textContent; if ([...block.querySelectorAll('.latew')].some(shown) || /Hand over|handover|التسليم|was|كان|in the plan as it is|في الخطة كما هي/.test(all)) continue; out.push(`a late go-live date that isn't red: "${all.trim().slice(0, 60)}"`); }
  /* The contract gives the testing release two dates. Until an answer settles it, neither stands alone. */
  for (const n of document.querySelectorAll('bdi')) { if (!n.textContent.startsWith('Release for user') || !shown(n) || n.closest('.answered')) continue; const all = (n.closest('.lb,li,td') ?? n.parentElement).textContent; if (/15[ \u00a0](?:Jun|يونيو)/.test(all) && !/22|both dates|الموعدين كليهما/.test(all)) out.push(`one date alone for a release that has two: "${all.trim().slice(0, 60)}"`); }
  if (document.dir === 'rtl') { const m = /(?:يُ?عيد|تُ?عيد|إعادة|يعود|تعود|عودة|استعادة)\s+التشغيل/.exec(document.body.textContent); if (m) out.push(`"${m[0]}" says the system is restarted`); }
  for (const el of document.querySelectorAll('[aria-expanded],[aria-pressed],[aria-selected],[aria-checked],[aria-disabled]')) for (const a of ['expanded', 'pressed', 'selected', 'checked', 'disabled']) if (el.hasAttribute(`aria-${a}`) && !/^(true|false|mixed)$/.test(el.getAttribute(`aria-${a}`))) out.push(`aria-${a} is "${el.getAttribute(`aria-${a}`)}" on "${short(el)}"`);
  /* A name in a list and the line under it start on one edge, and an open entry's line starts where its title does. */
  const edge = (el) => { const t = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); const all = []; while (t.nextNode()) if (t.currentNode.data.trim() && !t.currentNode.parentElement.closest('.sr')) all.push(...lines(t.currentNode)); const first = all.filter((q) => q.top < all[0].bottom - 4 && q.bottom > all[0].top + 4); return !all.length ? null : document.dir === 'rtl' ? Math.max(...first.map((q) => q.right)) : Math.min(...first.map((q) => q.left)); };
  for (const [a, b] of [...[...document.querySelectorAll('.way.on')].map((w) => [w.querySelector('h2'), w.querySelector('.wayb>p')]), ...[...document.querySelectorAll('.rows .grow')].filter((g) => g.children.length > 1).map((g) => [g.children[0], g.children[1]])]) { if (!a || !b || !shown(a) || !shown(b)) continue; const p = a.getBoundingClientRect(); const q = b.getBoundingClientRect(); if (q.top < p.bottom - 4) continue; const x = edge(a); const y = edge(b); if (x !== null && y !== null && Math.abs(x - y) > 1.5 + 0.14 * parseFloat(getComputedStyle(a).fontSize) * (/^ك/.test(a.textContent.trim()) ? 1 : 0)) out.push(`"${short(a)}" and the line under it start ${Math.abs(x - y).toFixed(1)} apart`); }
  /* The deck's action is under the thumb at one height on every card, and the last card's answers end where the others' links do. */
  const leaves = [...document.querySelectorAll('.leaf')]; if (leaves.length === 4 && innerWidth >= 390 && innerHeight >= 844 && getComputedStyle(document.documentElement).fontSize === '16px') {
    const btn = leaves.slice(0, 3).map((l) => l.querySelector('.foot .btn')?.getBoundingClientRect().top ?? 0); if (Math.max(...btn) - Math.min(...btn) > 1) out.push(`the deck's action stands at ${btn.map((t) => Math.round(t)).join(', ')}`);
    const last = leaves[3].querySelector('.answers'); const card = last?.closest('.card'); if (last) { const by = card.getBoundingClientRect().bottom - parseFloat(getComputedStyle(card).paddingBottom) - last.getBoundingClientRect().bottom; if (Math.abs(by) > 4) out.push(`the last card's answers end ${by.toFixed(1)} above its foot`); }
  }
  const tops = [...document.querySelectorAll('.leaf .card')].map((c) => Math.round(c.getBoundingClientRect().top)); if (new Set(tops).size > 1) out.push(`cards that don't share a top: ${tops.join(', ')}`);
  const ruler = document.querySelector('.ruler'); if (ruler && !ruler.closest('[hidden]') && ruler.getAttribute('aria-valuenow') === '0') { const t = ruler.querySelector('.todayw'); const r = ruler.getBoundingClientRect(); const q = t?.getBoundingClientRect(); if (!q || q.left < r.left - 1 || q.right > r.right + 1) out.push('the day ruler rests past today'); for (const l of ruler.querySelectorAll('.lb')) { const b = l.getBoundingClientRect(); if (b.left < r.left - 6 || b.right > r.right + 6) out.push(`"${short(l)}" outside the day ruler`); } }
  const dock = document.querySelector('.dock'); if (dock && !dock.parentElement.classList.contains('app')) out.push('a page that closes more than it opens');
  if (/8[\s\u00a0]*مهام[^.]{0,24}فات/.test(document.body.textContent) || /فات موعد[^.]{0,24}8[\s\u00a0]*مهام/.test(document.body.textContent)) out.push('the 8 tasks planned before today are called past their dates');
  return [...new Set(out)];
};
/** Presses every source and says which card marks another date than the one it stands beside. */
const proofs = async () => {
  const names = { 1: 'January|Jan|يناير', 2: 'February|Feb|فبراير', 3: 'March|Mar|مارس', 4: 'April|Apr|أبريل', 5: 'May|مايو', 6: 'June|Jun|يونيو', 7: 'July|Jul|يوليو', 8: 'August|Aug|أغسطس', 9: 'September|Sep|سبتمبر', 10: 'October|Oct|أكتوبر', 11: 'November|Nov|نوفمبر', 12: 'December|Dec|ديسمبر' };
  const datesIn = (s) => Object.entries(names).flatMap(([n, w]) => [...s.matchAll(new RegExp(`(\\d{1,2})[ \u00a0](?:${w})(?![a-z])`, 'g'))].map((m) => [m.index, `${m[1]}/${n}`])).sort((a, b) => a[0] - b[0]).map(([, d]) => d);
  const out = []; for (const chip of document.querySelectorAll('[data-src]')) {
    if (!chip.getBoundingClientRect().width || chip.closest('.leaf[aria-hidden=true]')) continue; const block = chip.closest('.row,.lb,.choice,p,li') ?? chip.parentElement; const r = document.createRange(); r.setStart(block, 0); r.setEndBefore(chip); const beside = datesIn(r.toString()).at(-1); if (!beside) continue;
    chip.click(); await new Promise((ok) => setTimeout(ok, 20)); const card = document.querySelector('.clip'); if (!card) { out.push(`no card for ${chip.textContent}`); continue; } const marked = [...card.querySelectorAll('mark')].map((m) => m.textContent).join(' '); const held = datesIn(marked || card.textContent); if (held.length && !held.includes(beside)) out.push(`the card of "${chip.textContent}" marks ${held.join(', ')} beside ${beside}`);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  } return out;
};
/** Goes through a phone's page with the keyboard and says what has focus behind a bar. */
const hidden = () => {
  const el = document.activeElement; if (!el || el === document.body) return null; if (el.classList.contains('skip')) return { key: 'skip' }; const r = el.getBoundingClientRect(); const key = `${el.tagName}|${el.dataset.key ?? ''}|${el.textContent.slice(0, 30)}|${Math.round(r.top + scrollY)}`;
  if (el.closest('.dock,.top')) return { key }; const dock = document.querySelector('.dock')?.getBoundingClientRect(); const top = document.querySelector('.top'); const roof = top && getComputedStyle(top).position !== 'static' ? top.getBoundingClientRect().bottom : 0;
  const tall = r.height > (dock?.top ?? innerHeight) - roof; const by = Math.max((dock ? r.bottom - dock.top : 0), roof - r.top); return { key, bad: !tall && by > 1 ? `focus ${Math.round(by)} behind a bar: "${(el.getAttribute('aria-label') || el.textContent).trim().slice(0, 40)}"` : null };
};
const wanted = PICTURES.filter((x) => !only.length || only.some((f) => new RegExp(f).test(x.name)));
const runs = at ? at.flatMap((w) => wanted.filter((x) => x.size === (w < 700 ? 'phone' : w < 1100 ? 'tablet' : 'desktop') && x.look === 'light' && !x.text).map((x) => ({ ...x, name: `${x.name} at ${w}`, view: [w, 900] }))) : wanted;
const PRESSED = {}; const tops = {}; const queue = [...runs]; const browser = await chromium.launch();
const work = async () => {
  for (let p; (p = queue.shift());) {
    const file = join(ui, 'pages', `${p.page}.html`); if (!existsSync(file)) continue; const [width, height] = p.view ?? SIZES[p.size];
    const context = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce' }); const page = await context.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`${pathToFileURL(file).href}#${hash(p, false)}`); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(200);
    const found = [...errors, ...(await page.evaluate(measure, [p.size !== 'desktop', !!p.view || !!p.text || !!p.first || (!!p.state && p.page !== 'today'), p.text ?? 1]))];
    found.push(...(await page.evaluate(agree))); if (p.look === 'light' && !p.first) found.push(...(await page.evaluate(proofs)));
    for (const name of await page.evaluate(() => [...document.querySelectorAll('bdi[lang=en]')].map((e) => e.dataset.whole ?? e.getAttribute('aria-label') ?? e.textContent))) { const n = plain(name).replace(/ ?…$/, ''); if (n && !HELD.includes(n)) found.push(`the project holds no "${n}"`); }
    if (p.size === 'desktop' && !p.view && p.page !== 'risks' && !p.first) { const y = await page.evaluate(() => Math.round(document.querySelector('h1').getBoundingClientRect().top + scrollY)); ((tops[p.lang] ??= {})[y] ??= []).push(p.name); }
    if (p.size === 'phone' && p.look === 'light' && !p.first) { const seen = new Set(); for (let i = 0; i < 160; i++) { await page.keyboard.press('Tab'); const f = await page.evaluate(hidden); if (!f || seen.has(f.key)) break; seen.add(f.key); if (f.bad) found.push(f.bad); } await page.evaluate(() => { document.activeElement?.blur(); scrollTo(0, 0); }); }
    const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    /* What scrolls under the tab bar isn't too small: it is reached by scrolling. */
    const under = await page.evaluate((sel) => { const d = document.querySelector('.dock')?.getBoundingClientRect(); return sel.map((q) => { const r = document.querySelector(q)?.getBoundingClientRect(); return !!(d && r && r.bottom > d.top); }); }, axe.violations.filter((v) => v.id === 'target-size').flatMap((v) => v.nodes.map((n) => n.target[0])));
    for (const v of axe.violations) { if (v.id === 'target-size') { v.nodes = v.nodes.filter((_, i) => !under[i]); if (!v.nodes.length) continue; } found.push(`axe ${v.id}: ${v.nodes.slice(0, 3).map((n) => `${n.target.join(' ')} ${n.any?.[0]?.message ?? ''}`).join(' | ')}`); }
    if (found.length) { bad += found.length; console.log(`\n${p.name}\n  ${[...new Set(found)].join('\n  ')}`); }
    await context.close();
  }
};
await Promise.all([work(), work()]);
/** Presses each control on its own, with the keyboard, on a page just opened. */
if (!at) for (const p of wanted.filter((x) => x.lang === 'ar' && x.look === 'light' && !x.text && !x.rail && x.size !== 'tablet')) {
  const [width, height] = SIZES[p.size]; const context = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce' }); const page = await context.newPage(); const url = `${pathToFileURL(join(ui, 'pages', `${p.page}.html`)).href}#${hash(p, false)}`; const lost = [];
  await page.goto(url); await page.waitForTimeout(80); const keys = await page.evaluate(() => [...new Set([...document.querySelectorAll('[data-do]')].filter((e) => e.getBoundingClientRect().width && !e.closest('[inert],[aria-hidden=true]') && e.dataset.do !== 'print' && !e.ariaDisabled).map((e) => e.dataset.do))]);
  const other = PRESSED[p.page + p.size] ??= new Set();
  for (const key of keys) {
    if (other.has(key)) continue; other.add(key); await page.goto('about:blank'); await page.goto(url); await page.evaluate(() => document.fonts.ready); await page.evaluate((k) => { [...document.querySelectorAll('[data-do]')].find((e) => e.dataset.do === k).focus(); }, key); await page.keyboard.press('Enter'); await page.waitForTimeout(120);
    const where = await page.evaluate(() => { const e = document.activeElement; if (!e || e === document.body) return 'the focus is lost'; const r = e.getBoundingClientRect(); return r.bottom < 0 || r.top > innerHeight ? 'the focus is out of view' : e.closest('[aria-hidden=true],[inert]') ? 'the focus is on a hidden part' : null; }); if (where) lost.push(`${key}: ${where}`);
  }
  if (lost.length) { bad += lost.length; console.log(`\n${p.name}, pressed\n  ${lost.join('\n  ')}`); } await context.close();
}
/** A change being tried: only marks travel. Every date shown on the way is one that the plan before or the plan after holds. */
if (!at && !only.length) for (const [size, press] of [['desktop', 'pick:early'], ['phone', 'pick:early']]) {
  const [width, height] = SIZES[size]; const page = await browser.newPage({ viewport: { width, height } }); await page.goto(`${pathToFileURL(join(ui, 'pages', 'plan.html')).href}#`); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(300);
  const strange = await page.evaluate(async (k) => { const words = () => [...document.querySelectorAll('.draw .lb')].map((e) => e.textContent.trim()); const seen = new Set(); const start = words(); document.querySelector(`[data-do="${k}"]`).click(); const t0 = performance.now(); while (performance.now() - t0 < 700) { await new Promise(requestAnimationFrame); for (const w of words()) seen.add(w); } const end = words(); return [...seen].filter((w) => !start.includes(w) && !end.includes(w)); }, press);
  if (strange.length) { bad++; console.log(`\nplan ${size}: words neither plan holds while it bends: ${strange.join(' | ')}`); } await page.close();
}
const pageAt = async (name, state, lang, size, more = {}) => { const [width, height] = SIZES[size]; const page = await browser.newPage({ viewport: { width, height }, ...more }); const errors = []; page.on('pageerror', (e) => errors.push(e.message)); await page.goto(`${pathToFileURL(join(ui, name.endsWith('.html') ? name : `pages/${name}.html`)).href}#${[lang === 'ar' && 'ar', state && `state=${state}`].filter(Boolean).join(',')}`); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(300); page.errors = errors; return page; };
const tell = (where, found) => { const all = [...new Set(found)]; if (all.length) { bad += all.length; console.log(`\n${where}\n  ${all.join('\n  ')}`); } };
/** The Rehearsal room's cascade: a change is tried and nothing but the marks and the dates moves; and the list a person opens beside it gives every task the date the drawing gives it. */
const still = () => { const d = document.querySelector('[data-draw=reach] .draw'); const at = (e) => { const r = e.getBoundingClientRect(); return [r.left, r.top + scrollY].map((v) => v.toFixed(1)).join(' '); }; return { height: d.getBoundingClientRect().height.toFixed(1), names: [...d.querySelectorAll('bdi')].map((e) => `${e.textContent.slice(0, 20)} ${at(e)}`).join('; '), today: at(d.querySelector('.todayw')), press: document.querySelector('[data-do="try:build"]').getBoundingClientRect().top.toFixed(0) }; };
const dated = () => { const day = (t) => /\d{1,2}[ \u00a0](?:[A-Z][a-z]{2,}|يناير|فبراير|مارس|أبريل|مايو|يونيو|يوليو|أغسطس|سبتمبر|أكتوبر|نوفمبر|ديسمبر)/.exec(t)?.[0].replace(/\u00a0/g, ' '); const three = (d) => (/[a-z]/i.test(d ?? '') ? d.slice(0, d.indexOf(' ') + 4) : d); const all = [...document.querySelectorAll('[data-draw=reach] .lb')]; return all.map((l, i) => { const n = l.querySelector('bdi'); const next = all[i + 1]; const said = n && (l.textContent.trim().length > n.textContent.trim().length + 4 ? l.textContent.replace(n.textContent, '') : next?.classList.contains('lands') ? next.textContent : ''); return n && { name: n.dataset.whole ?? n.textContent, on: three(day(said ?? '')) }; }).filter((r) => r?.name && r.on); };
const listed = () => { const day = (t) => /\d{1,2}[ \u00a0](?:[A-Z][a-z]{2,}|يناير|فبراير|مارس|أبريل|مايو|يونيو|يوليو|أغسطس|سبتمبر|أكتوبر|نوفمبر|ديسمبر)/.exec(t)?.[0].replace(/\u00a0/g, ' '); const three = (d) => (/[a-z]/i.test(d ?? '') ? d.slice(0, d.indexOf(' ') + 4) : d); return Object.fromEntries([...document.querySelectorAll('.panel li')].map((l) => { const n = l.querySelector('bdi'); return [n?.dataset.whole ?? n?.textContent, three(day(l.querySelector('.end')?.textContent ?? ''))]; })); };
if (!at && !only.length) for (const lang of ['en', 'ar']) for (const size of ['desktop', 'tablet', 'phone']) {
  const page = await pageAt('rehearsal', '', lang, size, { reducedMotion: 'reduce' }); const found = []; const compare = async (when) => { const drawn = await page.evaluate(dated); await page.evaluate(() => document.querySelector('[data-do^="list"]').click()); await page.waitForTimeout(150); const list = await page.evaluate(listed); await page.keyboard.press('Escape'); await page.waitForTimeout(150); if (!drawn.length) found.push(`${when}: no dates read from the drawing`); for (const r of drawn) if (list[r.name] !== r.on) found.push(`${when}, ${r.name}: the drawing says ${r.on}, the list ${list[r.name]}`); };
  const press = () => page.evaluate(() => { const b = document.querySelector('[data-do="try:build"]'); b.focus({ preventScroll: true }); b.click(); });
  const before = await page.evaluate(still); await press(); await page.waitForTimeout(300); const after = await page.evaluate(still); for (const k of Object.keys(before)) if (before[k] !== after[k]) found.push(`trying a change moves ${k}: ${before[k].slice(0, 160)} to ${after[k].slice(0, 160)}`); await compare('after'); await press(); await page.waitForTimeout(300); await compare('before'); tell(`rehearsal ${size} ${lang}, a change tried`, [...page.errors, ...found]); await page.close();
}
/** What leaves the page on paper: the questions, their clauses and what is owed. No forecast, nothing private, nothing to press. */
if (!at && !only.length) for (const lang of ['en', 'ar']) for (const state of ['call', 'callopen', 'callsome']) {
  const page = await pageAt('today', state, lang, 'desktop'); await page.emulateMedia({ media: 'print' }); await page.setViewportSize({ width: 658, height: 987 }); await page.waitForTimeout(150);
  const found = await page.evaluate(() => { const out = []; const seen = (e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden'; const words = document.body.innerText; for (const [what, is] of [['go-live at the pace so far', /8[ \u00a0](?:December|Dec\b|ديسمبر)|3[ \u00a0](?:November|نوفمبر)/], ['a forecast', /pace so far|rest goes to plan|الوتيرة الحالية|حسب الخطة|وفق الخطة/], ['a private part', /comes up|Private to you|خاص بك|إذا سأل|Deputy|النائب/], ['a colleague’s share', /\d%/]]) if (is.test(words)) out.push(`the paper holds ${what}: "${is.exec(words)[0]}"`); for (const l of document.querySelectorAll('.onpaper li')) if (/Go-live/.test(l.textContent) && !/31[ \u00a0](?:August|أغسطس)/.test(l.textContent)) out.push('go-live is printed on another date than the contract’s'); const press = [...document.querySelectorAll('button,a,input')].filter(seen); if (press.length) out.push(`${press.length} controls on the paper: "${press[0].textContent.trim()}"`); if (document.querySelectorAll('.onpaper li').length < 13) out.push('the paper is missing a line'); if (document.documentElement.scrollWidth > innerWidth) out.push('wider than the paper'); return out; });
  tell(`today ${state} ${lang}, printed`, [...page.errors, ...found]); await page.close();
}
/** Every dated thing of the next two weeks stands on Today: in Coming up, or as a question with its date. */
if (!at && !only.length) { const page = await pageAt('today', '', 'en', 'desktop'); const all = await page.evaluate(() => ({ rows: [...document.querySelectorAll('.row.by')].map((r) => [r.querySelector('.when').textContent.replace(/\u00a0/g, ' ').trim(), [...r.querySelectorAll('bdi')].map((b) => b.dataset.whole ?? b.getAttribute('aria-label') ?? b.textContent).join(' ')]), page: document.querySelector('main').innerText.replace(/\u00a0/g, ' ') })); const months = ['Jan', 'Feb', 'Mar', 'Apr'];
  tell('today, Coming up', DATED.filter((d) => { const on = `${Number(d.on.slice(8))} ${months[Number(d.on.slice(5, 7)) - 1]}`; return d.asked ? !(all.page.includes(d.asked) && all.page.includes(on)) : !all.rows.some(([w, n]) => w === on && plain(n).startsWith(plain(d.name))); }).map((d) => `${d.name} on ${d.on} isn't there`)); await page.close(); }
/** The drawings on the kit's sheet: the slip line early, on its day, 5, 18 and 99 days late and with no pace, the post on track, and the drawings with thirty tasks. */
if (!at && !only.length) for (const lang of ['en', 'ar']) { const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' }); const errors = []; page.on('pageerror', (e) => errors.push(e.message)); await page.goto(`${pathToFileURL(join(here, 'sheet.html')).href}#${lang}`); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(600); const mine = /^labels on|^a line through|past the drawing|run into a diamond|covers a mark|days from its date|with no post/; tell(`sheet ${lang}`, [...errors, ...[...(await page.evaluate(measure, [false, true, 1])), ...(await page.evaluate(agree))].filter((f) => mine.test(f))]); await page.close(); }
await browser.close();
for (const [lang, by] of Object.entries(tops)) if (Object.keys(by).length > 1) { bad++; console.log(`\nThe large thing starts at different heights (${lang}): ${Object.entries(by).map(([y, n]) => `${y} on ${n.join(', ')}`).join('; ')}`); }
console.log(bad ? `\n${bad} to fix` : `All clear: ${runs.length} pages`); process.exitCode = bad ? 1 : 0;
