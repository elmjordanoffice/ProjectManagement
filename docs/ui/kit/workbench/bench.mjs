/**
 * The frame of a workbench. One line across the top (the page's name, one count, its views, its one action), under it the row of filters and tools, then the tool,
 * which owns the window down to its foot. A workbench has no large thing. On a phone the line folds into the page and the tool scrolls with it.
 *
 * The kit's `shell` knows Qamar patient portal and the pages of Plan and Report. A workbench also stands in Run and in a sprint project, so `bench` gives the shell's
 * own markup those two things: the pages of Run, and which project it is. When the kit takes this in, both become arguments of `shell`.
 */
import './icons.mjs';
import { env, L, typed, phone, shortDate, day } from '../lib/env.mjs';
import { icon, attrs } from '../lib/html.mjs';
import { shell } from '../shell.mjs';
import { panel as kitPanel } from '../parts/panel.mjs';
import { NAME } from '../lib/project.mjs';
import { NAME as WADI } from './sprint.mjs';
/** Six contracts read into one table of two hundred rows, to show that it holds. It has no plan, so its frame has no dates. */
const SAMPLE = 'Sample contracts';
import { path, scale } from '../draw/frame.mjs';
import { bar, milestone } from '../draw/marks.mjs';

/** What needs the reader today, as Today itself counts it. The sidebar, the rail and the phone's tab bar take it from here, so it is one number on every page of the project. */
export const NEEDS = 4;
const RUN = { qamar: [['tasks', 'Tasks', 'المهام'], ['commitments', 'Commitments', 'الالتزامات'], ['rundecisions', 'Decisions', 'القرارات', 1], ['notheard', 'Not heard yet', 'لم يصلنا بعد']], wadi: [['sprint', 'Sprint', 'الدورة'], ['tasks', 'Tasks', 'المهام'], ['commitments', 'Commitments', 'الالتزامات']] };
const MINE = { Schedule: 'schedule', 'الجدول الزمني': 'schedule', Contract: 'register', 'العقد': 'register', 'Risks and issues': 'register+log', 'المخاطر والمشكلات': 'register+log', 'What if…': 'whatif', 'What\u00a0if…': 'whatif', 'ماذا لو…': 'whatif', 'ماذا\u00a0لو…': 'whatif' };
const FILES = { tasks: 'tasks', commitments: 'commitments', sprint: 'sprint' };
/** A project on time: solid to today, dotted to its last date, the contract's diamond past it. Rollout complete is planned for 15 July and due on 29 July. */
const wadiLine = (w) => { const X = scale(day('2027-01-03'), day('2027-07-29'), 1, w - 7); const t = X.at(day('2027-03-10')); const p = X.at(day('2027-07-15')); return `<svg width="${w}" height="16" viewBox="0 0 ${w} 16" class="${env.rtl ? 'turned' : ''}" aria-hidden="true">${path(`M${t.toFixed(1)} 8H${p.toFixed(1)}`, { line: 'var(--planned)', w: 1.5, dash: '1.5 3' })}${bar(1, t, 8, { h: 4 })}${path(`M${p.toFixed(1)} 3V13`, { line: 'var(--ink)', w: 2 })}<g style="--paper-here:transparent">${milestone('open', w - 6.5, 8, 5)}</g></svg>`; };
const wadiDates = () => `<span>${L(`${shortDate('2027-07-29')} in the contract`, `${shortDate('2027-07-29')} في العقد`)}</span><span>${L(`${shortDate('2027-07-15')} if the rest goes to plan`, `${shortDate('2027-07-15')} إن سار الباقي حسب الخطة`)}</span>`;

function frame(given, body) {
  const wadi = given.project === 'wadi'; const sample = given.project === 'sample'; const run = given.space === 'run'; const p = wadi || sample ? given : { count: NEEDS, ...given };
  let html = shell(sample ? { ...p, drafts: 0, early: true, golive: L('No go-live date yet', 'لم يُحدَّد موعد التشغيل بعد') } : wadi ? { ...p, drafts: 0, golive: phone() ? L(`Rollout ${shortDate('2027-07-15')} if the rest goes to plan`, `الإطلاق ${shortDate('2027-07-15')} إن سار الباقي حسب الخطة`) : wadiDates() } : p, '@@page@@');
  if (run && p.sub) {
    const subs = RUN[wadi ? 'wadi' : 'qamar'].map(([id, en, ar, gap]) => `<a href="${FILES[id] ? `${FILES[id]}.html${location.hash}` : '#'}" class="sub${gap ? ' gap' : ''}${id === p.sub ? ' on' : ''}"${attrs({ 'aria-current': id === p.sub ? 'page' : null })}>${L(en, ar)}</a>`).join('');
    html = html.replace(new RegExp(`(<nav class="nav">.*?<span>${L('Run', 'التنفيذ')}</span></a>)`, 's'), `$1${subs}`);
  }
  if (wadi) html = html.replaceAll(NAME, '@@was@@').replaceAll(WADI, NAME).replaceAll('@@was@@', WADI).replace(/<svg width="196".*?<\/svg>/s, wadiLine(196)).replace('aria-label="QP, ', 'aria-label="WG, ').replace(/>QP<\/span><\/button>/, '>WG</span></button>');
  if (sample) html = html.replaceAll(NAME, SAMPLE).replace(/<svg width="196".*?<\/svg>/s, '').replace('aria-label="QP, ', 'aria-label="SC, ').replace(/>QP<\/span><\/button>/, '>SC</span></button>');
  /* These pages stand one folder down from the reference pages. */
  html = html.replace(/href="(today|plan|rehearsal|risks|report)\.html/g, 'href="../$1.html').replace(/<a href="[^"]*"( class="sub[^"]*"[^>]*)>([^<]+)<\/a>/g, (all, rest, name) => { const to = MINE[name.replaceAll('&nbsp;', ' ')]; if (!to) return all; const [file, state] = to.split('+'); const kept = location.hash.slice(1).split(',').filter((x) => x && !x.startsWith('state=')); return `<a href="${file}.html#${[...kept, state && `state=${state}`].filter(Boolean).join(',')}"${rest}>${name}</a>`; });
  return html.replace('@@page@@', () => body);
}

/** Views and filters are words. The one that is on is ink with a line of 2 under it, and a filter's number says what pressing it would leave. A filter with nothing in it isn't offered. */
export const words = (name, items, on, o = {}) => `<div class="seg${o.cls ? ` ${o.cls}` : ''}" role="group" aria-label="${o.label}">${items.filter(([, , n]) => n !== 0).map(([id, w, n, tone]) => `<button aria-pressed="${on === id}" data-do="${name}:${id}" data-key="${name}:${id}"><span>${w}${n === undefined ? '' : `<i class="n num${tone ? ` ${tone}` : ''}">${n}</i>`}</span></button>`).join('')}</div>`;
/** Two readings of the same drawing, in one frame: As planned or From today. The one that is on is ink. */
export const either = (name, items, on, label) => `<div class="either" role="group" aria-label="${label}">${items.map(([id, w]) => `<button aria-pressed="${on === id}" data-do="${name}:${id}" data-key="${name}:${id}">${w}</button>`).join('')}</div>`;
/** A tool that is one shape: 40 to a pointer, 44 to a finger, its name on hover and aloud. */
export const tool = (name, ic, said, o = {}) => `<button class="sq tl"${attrs({ 'data-do': o.menu ? null : name, 'data-menu': o.menu, 'aria-haspopup': o.menu ? 'menu' : null, 'aria-expanded': o.menu ? 'false' : null, 'data-key': name, 'aria-label': said, title: said, 'aria-disabled': o.off ? 'true' : null, 'aria-pressed': o.on === undefined ? null : String(o.on), 'aria-keyshortcuts': o.keys })}>${icon(ic, { flip: o.flip })}</button>`;
/** A tool that opens a menu under its own words. */
export const drop = (id, w, o = {}) => `<button class="drop${o.on ? ' on' : ''}" data-menu="${id}" data-key="${id}" aria-haspopup="menu" aria-expanded="false">${o.icon ? icon(o.icon) : ''}<span>${w}</span>${icon('CaretDownBold', { size: 12 })}</button>`;
export const menu = (id, items) => `<div class="menu" id="${id}" role="menu" hidden>${items.map((i) => (i ? `<button role="${i.on === undefined ? 'menuitem' : 'menuitemradio'}"${attrs({ 'data-do': i.to ?? 'none', 'aria-checked': i.on === undefined ? null : String(i.on), 'aria-disabled': i.off ? 'true' : null })}>${i.icon ? icon(i.icon, { flip: i.flip }) : ''}<span class="mw">${i.name}${i.note ? `<small>${i.note}</small>` : ''}</span>${i.on ? icon('CheckBold', { size: 14, cls: 'end' }) : ''}</button>` : '<hr>')).join('')}</div>`;

/**
 * `line` {name, count, views, end}: the one line. `row` the filters and what stands at their end. `body` the tool. `foot` what floats over the tool's end while something
 * waits for a decision. `flow` lets the page scroll as a whole, for a workbench whose tool is not one surface.
 */
export function bench(p, { line, row, body, foot = '', menus = '', flow, cls = '' }) {
  const small = phone();
  const head = `<header class="wb-line">${line.before ?? ''}<h1 class="${small ? 't-title' : 't-name'}" tabindex="-1">${line.name}</h1>${line.count ? `<span class="wb-n t-note mute">${line.count}</span>` : ''}${line.views && !small ? line.views : ''}${line.end ? `<div class="wb-end">${line.end}</div>` : ''}</header>${line.views && small ? line.views : ''}`;
  return frame(p, `<div class="wb${flow ? ' flow' : ''}${foot ? ' footed' : ''} ${cls}">${head}${row ? `<div class="wb-row">${row}</div>` : ''}<div class="wb-tool" data-tool>${body}</div>${foot ? `<div class="wb-foot" role="region" aria-label="${L('What waits for a decision', 'ما ينتظر قرارًا')}">${foot}</div>` : ''}</div>${menus}`);
}
/** What waits for a decision, in one bar that stands in one place on every page: its words at the reading side, its one action always at the far side. */
export const footBar = ({ said, note = '', acts }) => `<div class="bar0"><div class="words"><p class="t-body b">${said}</p>${note ? `<p class="t-note mute">${note}</p>` : ''}</div><div class="acts">${acts}</div></div>`;
/**
 * The same on a phone. The result stands under the choice that made it (`result`), and its action is held over the tab bar from the first screen (`held`). While the result can be
 * read the bar is only the action; once it has gone under the page's head, the bar says it in one line beside the action. So it is said once on any screen.
 */
export const result = (said, note, more = '') => `<div class="result0" data-result><p class="t-body b">${said}</p>${note ? `<p class="t-note mute">${note}</p>` : ''}${more}</div>`;
export const held = (short, button) => `<div class="held"><p class="held-w t-note" aria-hidden="true">${short}</p>${button}</div>`;
export const watchResult = () => { const at = document.querySelector('[data-result]'); const bar = document.querySelector('.held'); if (!at || !bar) return; const away = () => bar.classList.toggle('away', document.documentElement.classList.contains('still') || at.getBoundingClientRect().bottom < 64); away(); if (watchResult.off) removeEventListener('scroll', watchResult.off); watchResult.off = away; addEventListener('scroll', away, { passive: true }); };
/** Redrawing a page puts its tool back where it stood; `to` is where it opens. */
export const keepPlace = (state, to) => { const el = document.querySelector('[data-tool]'); if (!el) return; const at = state.place ?? to?.(el); if (at) { el.scrollLeft = at[0]; el.scrollTop = at[1]; } el.addEventListener('scroll', () => { state.place = [el.scrollLeft, el.scrollTop]; }, { passive: true }); };
/** The filter in use is scrolled into sight, and the side that has more of them fades. */
export const slides = () => { for (const el of document.querySelectorAll('.wb .slide')) { const on = el.querySelector('[aria-pressed=true]'); if (on) { const a = on.getBoundingClientRect(); const b = el.getBoundingClientRect(); if (a.right > b.right - 28) el.scrollLeft += a.right - b.right + 40; else if (a.left < b.left + 28) el.scrollLeft -= b.left + 40 - a.left; } const see = () => { const at = Math.abs(el.scrollLeft); el.classList.toggle('before', at > 2); el.classList.toggle('after', el.scrollWidth - el.clientWidth - at > 2); }; see(); el.addEventListener('scroll', see, { passive: true }); } };
/** The tab's own name, which the kit gives to one project only. */
export const named = (words2, project) => { document.title = `${words2} · ${project === 'wadi' ? WADI : project === 'sample' ? SAMPLE : NAME} · Almodeer`; };
/** The kit's panel. Its heading isn't the page's banner, so it says so: a dialog over a phone's page would otherwise make a second one. */
/** `quiet` sets the panel's heading as a grey line over the name of what it holds. `fit` lets a phone's sheet end where what it holds ends. */
export const panel = (o) => kitPanel(o).replace(o.quiet ? '<h2 class="t-name"' : '\0', '<h2 class="t-note mute" style="font-weight:400"').replace(`aria-label="${o.title}"`, `aria-label="${o.title.replace(/<[^>]+>/g, '')}"`).replace('<header>', '<header role="none">').replace('class="panel"', o.fit ? 'class="panel fit"' : 'class="panel"');
export { typed };
