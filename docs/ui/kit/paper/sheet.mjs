/**
 * The sheet and what stands beside it.
 *
 * A sheet is 720 wide with 72 inside, on the grey: it is the document, exactly as its reader gets it, and nothing of ours is ever printed on it. What only the person at work
 * sees is a note at its end, on the line of the words it is about. On a phone and a tablet the same note is a grey strip that cuts across the sheet under those words.
 */
import { env, L, keep, phone } from '../lib/env.mjs';
import { attrs, icon } from '../lib/html.mjs';
import { stone } from '../draw/marks.mjs';

/** Beside the sheet from here; below it, under its words. */
export const apart = () => env.size === 'desktop' && env.content / env.scale >= 1000;

/** A note's words, and its actions after them. On a tablet the two share a line, so a strip is as low as it can be. */
export const saying = (words, acts = '') => `${words ? `<div class="nw">${words}</div>` : ''}${acts ? `<div class="acts">${acts}</div>` : ''}`;

/** The one compact line over a sheet: the way back, the document's name, how far it has come, and its action. 48 high, on the grey; it stays at the top as the sheet scrolls. */
export const line1 = ({ back, name, note = '', steps = '', end = '' }) => `<header class="pline"><a class="sq" href="#" style="margin-inline-start:-12px" aria-label="${back}" title="${back}">${icon('CaretLeftBold', { flip: true, size: 18 })}</a><h1 class="t-name" tabindex="-1">${name}${note ? `<small class="t-note mute">${note}</small>` : ''}</h1>${steps}<span class="end">${end}</span></header>`;
/** How far a document has come: a stone and a word for each step, the current one in ink. [[word, 'done' | 'now' | 'next', date]] */
export const steps = (items, o = {}) => `<ol class="steps${o.down ? ' down' : ''}" aria-label="${L('How far it has come', 'مراحله')}">${items.map(([w, s, on]) => `<li class="${s}"${s === 'now' ? ' aria-current="step"' : ''}>${stone(s === 'done' ? 'done' : 'open')}<span>${w}${on ? ` <span class="on">${on}</span>` : ''}</span></li>`).join('')}</ol>`;
export const more = (id) => `<button class="sq" data-menu="${id}" aria-haspopup="menu" aria-expanded="false" aria-label="${L('More', 'المزيد')}">${icon('DotsThreeBold', { size: 22 })}</button>`;
/** A document's own menu. [[words, action, icon]] with null for a rule. */
export const moreMenu = (id, items) => `<div class="menu" id="${id}" role="menu" hidden>${items.map((x) => (x ? `<button role="menuitem"${attrs({ 'data-do': x[1] })}>${x[2] ? icon(x[2]) : ''}${x[0]}</button>` : '<hr>')).join('')}</div>`;

/**
 * Notes. `const N = notes()`; in the sheet `N.at(id, html)` where the words are, and `N.col(top)` once for the column. A note is words on the grey and never a box;
 * one that asks for an answer is a raised card (`card`). Where notes stand as close as clauses do, each is one line, and only the one being worked on opens: it lies `over`
 * the column, on its own line, and moves no other.
 */
export const notes = () => {
  const all = []; const held = {}; const beside = apart(); const own = ` lang="${env.lang}" dir="${env.rtl ? 'rtl' : 'ltr'}"`; /* A strip speaks its reader's language inside a sheet that speaks the document's. */
  const strip = (id) => { const x = held[id]; if (!x) return ''; delete held[id]; return `<div role="note" class="strip${x[1].card || x[1].over ? ' asks' : ''}"${own} id="note-${id}">${x[0]}</div>`; };
  const say = (id, html, o) => { if (html) { if (beside) all.push([id, html, o]); else held[id] = [html, o]; } };
  return {
    /** Where the words begin: the line the note stands on. Off the desktop nothing is written here; `under(id)` puts the strip after the words. */
    at: (id, html, o = {}) => { say(id, html, o); return beside ? `<i class="spot" data-at="${id}"></i>` : ''; },
    under: strip,
    /** The words themselves, marked: a dotted line where they have a source or a fact, an ink line where they wait for an answer (`open`). The note beside them stands on their line. */
    words: (id, html, o = {}) => `<span class="noted${o.open ? ' asked' : ''}" data-at="${id}" aria-details="note-${id}">${html}</span>`,
    say: (id, html, o = {}) => { say(id, html, o); return ''; },
    col: (top = '') => (beside ? `<div class="notes">${top ? `<div class="ntop" data-top>${top}</div>` : ''}${all.map(([id, html, o]) => `<div role="note" class="note${o.card || o.over ? ' asks' : ''}${o.over ? ' over' : ''}${o.quiet ? ' quiet' : ''}${o.line ? ' oneline' : ''}" data-by="${id}" id="note-${id}">${html}</div>`).join('')}</div>` : ''),
    beside,
  };
};
/**
 * After each drawing: the middle of a note's first line goes to the middle of its words' line. One that would lie on another goes below it, and its hair line then bends
 * back to its words. A note that lies over the column stays on its line and moves nothing. (`onLayout` in the app.)
 */
export function settle() {
  const col = document.querySelector('.notes'); if (!col) return; const y0 = col.getBoundingClientRect().top; let y = 0; const top = col.querySelector('[data-top]'); if (top) y = top.offsetHeight + 28;
  const middle = (id) => { const spots = [...document.querySelectorAll(`[data-at="${id}"]`)]; const at = spots.find((s) => s.classList.contains('noted')) ?? spots[0]; if (!at) return 0; if (at.classList.contains('noted')) { const r = at.getClientRects()[0]; return r.top + r.height / 2 - y0; } let n = at.nextElementSibling; while (n?.firstElementChild && !n.firstChild.data?.trim() && n.matches('section,div,header,ul,li')) n = n.firstElementChild; return at.getBoundingClientRect().top - y0 + (n ? parseFloat(getComputedStyle(n).lineHeight) / 2 || 12 : 12); };
  const list = [...col.querySelectorAll('[data-by]')].map((n) => { const lh = parseFloat(getComputedStyle(n).lineHeight); return [n, middle(n.dataset.by) - lh / 2 - (n.classList.contains('asks') ? 15 : 0)]; }).sort((a, b) => a[1] - b[1]);
  for (const [n, at] of list) {
    if (n.classList.contains('over')) { n.style.top = `${at}px`; continue; }
    const t = Math.max(at, y); const off = t - at; n.style.top = `${t}px`; n.style.setProperty('--off', `${Math.max(0, off)}px`); n.dataset.off = Math.round(off); n.classList.toggle('moved', off > 3); y = t + n.offsetHeight + (n.classList.contains('oneline') ? 4 : n.classList.contains('quiet') ? 10 : 22);
  }
  /* What the open one covers steps back until it is closed, so that no hair line leads to nothing. */
  const open = col.querySelector('.over'); if (open) { const o = open.getBoundingClientRect(); for (const [n] of list) if (n !== open) { const r = n.getBoundingClientRect(); n.classList.toggle('under', r.bottom > o.top && r.top < o.bottom); } }
  col.style.minHeight = `${y}px`;
}
/** A small form about one thing on the sheet (a date, a reason) opens beside that thing: a raised note in the column, or on a phone a sheet as tall as what it holds, with the words left standing just above it. */
export const low = (html) => html.replace('class="panel"', 'class="panel low"');
export const lift = (sel) => { const el = document.querySelector(sel); const p = document.querySelector('.panel.low'); if (!el || !p || !phone()) return; scrollBy(0, el.getBoundingClientRect().bottom - (innerHeight - p.offsetHeight) + 28); };

/** The sheet with its column, and its outline when it has one. */
export const desk = ({ line = '', outline = '', sheet, notes: col = '', foot = '', cls = '' }) => `<div class="desk ${cls}${outline && !phone() ? ' three' : ''}${col ? '' : ' alone'}">${phone() ? '' : line}<div class="lay">${env.size === 'desktop' ? outline : ''}<div class="mid">${sheet}${foot}</div>${col}</div></div>`;
export const sheet = (body, o = {}) => `<article class="doc${o.cls ? ` ${o.cls}` : ''}"${attrs({ lang: o.lang, dir: o.dir, 'aria-label': o.label })}>${body}</article>`;
/** A part of a document. `press` opens what can be done with it, on the draft only. */
export const part = (title, body, o = {}) => `<section class="part"${attrs({ id: o.id })}>${title ? `<header class="ph"><h2 class="t-name">${o.n ? `<span class="nbr num">${o.n}</span>` : ''}${title}</h2>${o.press ? `<button class="sq pen" data-do="${o.press}" data-key="${o.press}" aria-label="${L(`Change ${o.label ?? title}`, `تعديل ${o.label ?? title}`)}">${icon('PencilSimple', { size: 18 })}</button>` : ''}</header>` : ''}${body}</section>`;
/** The parts of a long document at its start. Where something waits, an outlined stone and its words stand under the part's name. [[id, words, stateWords]] */
export const outline = (items, here, label) => `<nav class="outl" aria-label="${label}"><ol>${items.map(([id, w, said]) => `<li><a href="#" data-do="to:${id}" data-key="to:${id}" class="${id === here ? 'on' : ''}"${attrs({ 'aria-current': id === here ? 'true' : null })}><span>${keep(w)}</span>${said ? `<span class="os">${stone('open', 0.72)}${said}</span>` : ''}</a></li>`).join('')}</ol></nav>`;
/** The same as one chip where there is no room for a column: it opens the list. */
export const outlineChip = (id, words) => `<button class="chip1" data-menu="${id}" aria-haspopup="menu" aria-expanded="false">${words}${icon('CaretDownBold', { size: 12 })}</button>`;
/** Scrolls to a part, so that it stands a third of the way down. */
export const goTo = (sel) => { const el = document.querySelector(sel); if (!el) return; const r = el.getBoundingClientRect(); scrollTo({ top: scrollY + r.top - innerHeight / 3, behavior: 'smooth' }); };
/** Two ways to see the same thing, or two languages of it: words with an ink line under the chosen one. */
export const seg = (name, items, chosen, label) => `<span class="seg" role="group" aria-label="${label}">${items.map(([id, w, lang]) => `<button aria-pressed="${chosen === id}" data-do="${name}:${id}" data-key="${name}:${id}"${attrs({ lang })}><span>${w}</span></button>`).join('')}</span>`;
