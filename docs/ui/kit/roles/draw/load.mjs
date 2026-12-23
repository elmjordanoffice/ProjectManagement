/**
 * The work a person holds, week by week, against the five days a week holds. A column is an outline, because the work is planned; the days over the five stand above the
 * line, hatched, because they don't fit. It measures the plan, not the person: no colour of trouble, no order by load, and nothing drawn where nothing is planned.
 */
import { L, env, shortDate, days, daysOf } from '../../lib/env.mjs';
import { widthOf } from '../../lib/measure.mjs';
import { frame, label, rect, hline, path } from '../../draw/frame.mjs';
import { small } from '../../draw/bars.mjs';

export const COL = 26; export const FULL = 5;
const hatch = (x, y, w, h) => { let d = ''; for (let i = -h; i < w; i += 5) { const a = Math.max(0, i); const b = Math.min(w, i + h); if (b > a) d += `M${(x + a).toFixed(1)} ${(y + h - (a - i)).toFixed(1)}L${(x + b).toFixed(1)} ${(y + h - (b - i)).toFixed(1)}`; } return path(d, { line: 'var(--ink)', w: 1.25, op: 0.75 }); };
/** What the hatched part says in words: how many weeks go over, and the fullest one. */
export const overWords = (loads, weeks) => {
  const over = loads.filter((d) => d > FULL).length; if (!over) return ''; const top = Math.max(...loads); const at = weeks[loads.indexOf(top)];
  return L(`Over five days in ${over === 1 ? 'one week' : `${over} weeks`}, up to ${top} in the week of ${shortDate(at)}`, `أكثر من خمسة أيام في ${over === 1 ? 'أسبوع واحد' : over === 2 ? 'أسبوعين' : `${over} أسابيع`}، وأقصاها ${daysOf(top)} في أسبوع ${shortDate(at)}`);
};
/** `loads` a number of days each week. `unit` is the height of a day. */
export function load(w, loads, { unit = 4, weeks } = {}) {
  if (!loads.some((d) => d > 0)) return ''; const n = loads.length; const step = Math.min(44, w / n); const cw = Math.min(COL, step - 8); const tall = Math.max(FULL, Math.min(10, Math.max(...loads))); const top = (tall - FULL) * unit + 4; const y0 = top + FULL * unit; let svg = '';
  loads.forEach((d, i) => { const x = i * step + 1; const in5 = Math.min(d, FULL); if (!d) { svg += hline(x, x + cw, y0 - 0.75, { line: 'var(--planned)', w: 1.5, op: 0.6 }); return; } svg += rect(x + 0.6, y0 - in5 * unit, cw - 1.2, in5 * unit - 0.6, 2, { line: 'var(--ink)', w: 1.5 }); if (d > FULL) { const h = (Math.min(d, 10) - FULL) * unit; svg += rect(x + 0.6, y0 - FULL * unit - 2.5 - h, cw - 1.2, h, 2, { line: 'var(--ink)', w: 1.25 }) + hatch(x + 1, y0 - FULL * unit - 2.5 - h, cw - 2, h); } });
  if (loads.some((d) => d > FULL)) svg += hline(0, n * step - (step - cw) + 2, y0 - FULL * unit - 1.25, { line: 'var(--control)', w: 1, dash: '3 3' });
  const over = loads.map((d, i) => [d - FULL, i]).filter(([d]) => d > 0); const alt = weeks ? (over.length ? L(over.map(([d, i]) => `week of ${shortDate(weeks[i])}: ${days(d)} over`).join(', '), over.map(([d, i]) => `أسبوع ${shortDate(weeks[i])}: زيادة ${daysOf(d)}`).join('، ')) : L('Never over five days a week', 'لا يتجاوز خمسة أيام في الأسبوع')) : '';
  return frame({ w, h: y0 + 2, svg, alt });
}
/** The weeks' own dates, over the columns: every second one, or fewer with large text. */
export const weekNames = (w, weeks) => { const step = Math.min(44, w / weeks.length); const own = Math.max(...weeks.map((d) => widthOf(shortDate(d), { size: 13 }))) + 8; const each = [2, 4].find((n) => n * step >= own) ?? weeks.length; return frame({ w, h: small(), svg: '', labels: weeks.map((d, i) => (i % each ? '' : label(i * step, 0, `<span class="t-small mute nb">${shortDate(d)}</span>`, { w: Math.min(own, w - i * step), silent: true }))) }); };
