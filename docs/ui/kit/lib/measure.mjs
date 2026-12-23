/**
 * How many lines some words take in a width. A drawing asks this before it places its rows, so a row is as tall as
 * its words at any width and any text size. In the app the same comes from `onTextLayout` on the label itself: the
 * drawing is laid out once the labels have said how many lines they took.
 */
import { env, esc, nameLines, narrow } from './env.mjs';

const pen = () => (pen.c ??= document.createElement('canvas').getContext('2d'));
const plain = (html) => html.replace(/<button class="src"[^>]*>(.*?)<\/button>/g, (_, w) => w.replace(/ /g, '\u00a0')).replace(/<[^>]+>/g, '').replace(/&nbsp;/g, '\u00a0').trim();
/** An English name in an Arabic page is set in Inter, so it is measured in Inter. */
const font = (size, weight, words) => { const c = pen(); c.font = `${weight} ${size * env.scale}px ${env.rtl && /[\u0600-\u06ff]/.test(words) ? '"IBM Plex Sans Arabic",' : ''}Inter,sans-serif`; return c; };
/** `words` may hold tags; words joined by a hard space stay together. Give the weight of the boldest part, so it never counts too few. */
export function linesOf(words, width, { size = 14, weight = 500 } = {}) {
  const c = font(size, weight, words); let n = 1; let at = 0; const gap = c.measureText(' ').width;
  for (const w of plain(words).split(' ')) { const l = c.measureText(w).width; if (at && at + gap + l > width) { n += 1; at = l; } else at += (at ? gap : 0) + l; }
  return n;
}
/** How tall a mixed line stands in a width: words with a source among them, which no pen can measure. */
export function heightOf(html, width) {
  const box = document.createElement('div'); box.style.cssText = `position:absolute;visibility:hidden;width:${width}px`; box.innerHTML = html; document.body.append(box); const h = box.offsetHeight; box.remove(); return h;
}
/** How wide some words stand on one line. */
export const widthOf = (words, { size = 14, weight = 500 } = {}) => font(size, weight, words).measureText(plain(words)).width;
/**
 * A date or a sum in bold and the basis it stands on. The basis stays beside it while the line holds both; otherwise it takes a line of its own, so no word of it is left alone.
 * `whole` asks for that only when the basis then fits its own line. Gives the lines.
 */
export function apartLines(words, room, { whole = false, ...o } = {}) {
  const m = /^(<b .*?<\/b>) (.+)$/s.exec(words ?? ''); if (!m || widthOf(words, o) <= room || (whole && widthOf(m[2], o) > room)) return [words];
  return [widthOf(m[1], { ...o, weight: 600 }) > room ? m[1].replace(/ nb(?=[ "])/, '') : m[1], m[2]];
}
/** The arm of a kaf reaches 0.11 of the letter's size past the edge its line starts on. A headline that begins with one starts that much further in, so it stands on the edge with the rest. */
export function kaf(root) { if (env.rtl) for (const el of root.querySelectorAll('.t-lead>span,h2:not(.t-lead),h3')) el.style.textIndent = /^ك/.test(el.textContent.trim()) ? '.14em' : ''; }
/**
 * A dot between two facts belongs between them, never at the end of a line or the start of one. Where the line breaks at a dot, the break says it. In the app the
 * two facts are two texts in a row that wraps, and the dot is drawn only while they share a line.
 */
export function dots(root) {
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); const found = []; while (walk.nextNode()) if (walk.currentNode.data.includes(' · ') && !walk.currentNode.parentElement.closest('.sep,.sr')) found.push(walk.currentNode);
  for (const n of found) { const f = document.createDocumentFragment(); n.data.split(' · ').forEach((part, i) => { if (i) { const s = document.createElement('span'); s.className = 'sep'; s.textContent = ' · '; f.append(s); } if (part) f.append(part); }); n.replaceWith(f); }
  const near = (s, way) => { const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); w.currentNode = s; if (way > 0) { w.nextNode(); while (w.currentNode && !w.currentNode.data?.trim()) if (!w.nextNode()) return null; } else if (!w.previousNode()) return null; const n = w.currentNode; if (s.contains(n) && way > 0) { do { if (!w.nextNode()) return null; } while (!w.currentNode.data.trim()); } const t = w.currentNode; const r = document.createRange(); const at = way > 0 ? t.data.search(/\S/) : t.data.trimEnd().length - 1; r.setStart(t, at); r.setEnd(t, at + 1); return r.getBoundingClientRect(); };
  for (const s of root.querySelectorAll('.sep')) { const a = near(s, -1); const b = near(s, 1); if (a && b && b.top > a.bottom - 4) s.replaceWith(document.createElement('br')); }
}
/**
 * The large thing's lines are set, so with larger text it grows only as far as its longest line still fits its width. Past 1.3 it stops growing and may take a
 * third line. On a phone narrower than 360 it may go down to four fifths for the same reason. Cards in a deck share one size and the height of the tallest, so they
 * always start together.
 */
export function fitLead(root) {
  const all = [...root.querySelectorAll('.t-lead')]; for (const el of all) { el.style.fontSize = el.style.lineHeight = el.style.minHeight = ''; el.classList.remove('flow'); }
  if (env.size !== 'phone' || (env.scale <= 1 && !narrow())) return; const cards = all.filter((el) => el.closest('.leaf')); const alone = all.filter((el) => !cards.includes(el));
  for (const group of [cards, ...alone.map((el) => [el])]) {
    if (!group.length) continue;
    if (env.scale <= 1.3) {
      const share = Math.min(...group.map((el) => { el.style.whiteSpace = 'nowrap'; const wide = Math.max(...[...el.children].map((x) => { const r = document.createRange(); r.selectNodeContents(x); return r.getBoundingClientRect().width; })); el.style.whiteSpace = ''; return (el.clientWidth - 1) / wide; }));
      if (share < 1) for (const el of group) { const c = getComputedStyle(el); const by = Math.max(share, (narrow() ? 0.8 : 1) / env.scale); const size = parseFloat(c.fontSize) * by; const line = parseFloat(c.lineHeight) * by; el.style.fontSize = `${size}px`; el.style.lineHeight = `${line}px`; }
    }
    /* Larger still, a line of the form no longer fits. Its set breaks then go and the words fill lines of like length, so none is left alone. */
    else for (const el of group) if (!el.querySelector('svg') && [...el.children].some((x) => x.offsetHeight > parseFloat(getComputedStyle(el).lineHeight) * 1.5)) el.classList.add('flow');
    if (group.length > 1) { const tall = Math.max(...group.map((el) => el.offsetHeight)); for (const el of group) el.style.minHeight = `${tall}px`; }
  }
}
/**
 * Cuts a record's name at the end of a word. It is cut only when it doesn't fit its lines, the «…» stands inside the column, and
 * the whole name stays for a screen reader. In the app `onTextLayout` gives the lines and the same words are dropped.
 */
export function cut(root) {
  for (const box of root.querySelectorAll('.two')) {
    const el = box.querySelector('bdi') ?? box; const whole = el.dataset.whole ?? el.textContent; const room = Number(box.dataset.lines) || nameLines(); const lh = parseFloat(getComputedStyle(box).lineHeight);
    el.textContent = whole; const over = () => box.scrollHeight > (room + 0.5) * lh; if (!box.clientWidth || !over()) continue;
    const words = whole.split(' '); let lo = 1; let hi = words.length - 1; const put = (n) => { el.textContent = `${words.slice(0, n).join(' ').replace(/[,.;:]$/, '')}…`; };
    while (lo < hi) { const mid = Math.ceil((lo + hi) / 2); put(mid); if (over()) hi = mid - 1; else lo = mid; }
    put(lo); el.dataset.whole = whole; el.innerHTML = `<span aria-hidden="true">${el.innerHTML}</span><span class="sr">${esc(whole)}</span>`;
  }
}
