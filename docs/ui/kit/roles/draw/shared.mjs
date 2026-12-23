/**
 * What the drawings of these pages share: a forecast's run in whole dashes, a date the contract gives twice, a promise that wasn't met, and how many rows a drawing holds
 * before it hands over to its list. Each is written once here, so the same fact wears the same mark on every page.
 */
import { most, marks } from '../../tokens.mjs';
import { L, env, day, date } from '../../lib/env.mjs';
import { hline, vline, label } from '../../draw/frame.mjs';
import { milestone, ticks, bar } from '../../draw/marks.mjs';
import { months, moreRows } from '../../draw/bars.mjs';
import { widthOf } from '../../lib/measure.mjs';

/** Only whole dashes, evenly apart, in the middle of the room between two marks. Where fewer than two fit, one short solid run: a crumb of a dash reads as a mark of its own. */
export const dashes = (a, b, y, { line = 'var(--late)', w = 3, on = 7, off = 4 } = {}) => {
  const room = b - a; if (room < 9) return ''; const n = Math.floor((room + off) / (on + off)); if (n < 2) return hline(a, b, y, { line, w });
  const x = a + (room - (n * (on + off) - off)) / 2; return Array.from({ length: n }, (_, i) => hline(x + i * (on + off), x + i * (on + off) + on, y, { line, w })).join('');
};

/** A date the contract gives twice, in words: «15 or 22 June». The month is said once where it is the same. */
export const either = (a, b, short = false) => (!b ? date(a, short) : a.slice(0, 7) === b.slice(0, 7) ? L(`${Number(a.slice(8))}\u00a0or ${date(b, short)}`, `${Number(a.slice(8))}\u00a0أو ${date(b)}`) : L(`${date(a, short)} or ${date(b, short)}`, `${date(a)} أو ${date(b)}`));
/** From the date promised to the date it lands on, said as an arrow for the eye and as a word for the ear. */
export const fromTo = (a, b, lands) => `<span class="nb">${either(a, b, true)}</span> <span aria-hidden="true">${env.rtl ? '←' : '→'}</span><span class="sr">${L('to', 'إلى')}</span> <span class="nb">${date(lands, true)}</span>`;
/**
 * What the contract promises, on a line of days: an outline, whole, whether its day has passed or not. The four corners are kept for where something is expected to
 * land, so a promise that wasn't met is never drawn as a forecast: what is red is its run and its words. A date given twice has two outlines, small enough to stand apart.
 */
export const promised = (X, { due, open }, y, r = 6.5) => { const x = X.at(day(due)); if (!open) return milestone('open', x, y, r); const z = X.at(day(open)); const s = Math.abs(z - x) < 2 * r + 2 ? Math.min(r, 5) : r; return milestone('open', x, y, s) + milestone('open', z, y, s); };

/** The first rows a drawing holds, and how many are left for its list. */
export const capped = (rows, phone, n = phone ? most.phoneRows : most.rows) => (rows.length <= n + 1 ? [rows, 0] : [rows.slice(0, n), rows.length - n]);
export const rest = (n, list, y, w) => label(0, y, list ? moreRows(n, list) : `<span class="t-note mute">${L(`${n} more`, `${n} أخرى`)}</span>`, { w });

/** Past this many days nobody counts ticks. */
export const MOST = marks.tick.most ?? 45;
/**
 * Days that have gone by, up to `end`: a tick each while they can be counted, then one bar with its months marked. `pitch` is the days' own length, so a long run and a
 * short one in the same drawing keep one scale. `from` is the first of the days.
 */
export const lost = (from, n, x, y, { pitch, tone = 'var(--late)', months: named = true } = {}) => {
  if (n <= MOST) return ticks(day(from), n, x, y, { pitch, tone }); const end = x + n * pitch; let svg = bar(x, end, y - 7, { tone, h: 8 });
  if (named) for (const [d] of months(day(from), day(from) + n)) svg += vline(x + (d - day(from)) * pitch, y - 11, y - 3, { line: 'var(--paper-here,var(--paper))', w: 1.5 });
  return svg;
};
/** A label that keeps inside its drawing whatever it stands on. */
export const inside = (x, y, html, words, w, o = {}) => { const own = Math.min(w, widthOf(words, o) + 10); const at = Math.max(0, Math.min(w - own, x - own / 2)); const a = at < 1 ? 'start' : at > w - own - 1 ? 'end' : 'mid'; return label(a === 'start' ? at : a === 'end' ? at + own : at + own / 2, y, html, { w: own, a, ...o.label }); };
