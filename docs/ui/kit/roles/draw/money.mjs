/**
 * The whole budget as one bar, cut by its lines to scale. Spent is solid from the start of each line. Past the budget's edge stands what it would cost more, hatched, because
 * it is a forecast, with both ends it could reach: a line inside it where it lands if the rest is on budget, and its own end at the cost so far. The drawing gives names and
 * proportions; the amounts stand once, in the table under it. On a phone each line has its own bar, on one scale, and there the bars are the table.
 */
import { L, env, money } from '../../lib/env.mjs';
import { heightOf, widthOf } from '../../lib/measure.mjs';
import { frame, label, rect, vline, path } from '../../draw/frame.mjs';
import { note } from '../../draw/bars.mjs';
import { stairs } from './stairs.mjs';
import { capped, rest } from './shared.mjs';

export const hatch = (x, y, w, h, { tone = 'var(--late)', every = 6, lw = 1.5 } = {}) => { let d = ''; for (let i = -h; i < w; i += every) { const a = Math.max(0, i); const b = Math.min(w, i + h); if (b > a) d += `M${(x + a).toFixed(1)} ${(y + h - (a - i)).toFixed(1)}L${(x + b).toFixed(1)} ${(y + h - (b - i)).toFixed(1)}`; } return path(d, { line: tone, w: lw }); };
const big = (v) => L(`SAR\u00a0${(v / 1e6).toFixed(2).replace(/0$/, '')}M`, `${(v / 1e6).toFixed(2).replace(/0$/, '')}\u00a0مليون ريال`);
/** `lines` [{name, plain, budget, spent}], `ends` { planned, pace }: the two totals it could reach. */
export function budgetBar(w, all, { budget, ends, list }) {
  if (!all.length || !budget) return ''; const k = env.scale; const labels = []; let svg = ''; let on = '';
  if (w / k < 600) {
    const [lines, more] = capped(all, true); const most = Math.max(ends.pace - budget, ...lines.map((l) => l.budget)); const X = w / most; let y = 0; const num = (v) => v.toLocaleString('en-US'); const fig = Math.max(...[...lines.map((l) => l.budget), ends.pace - budget].map((v) => widthOf(num(v), { size: 14, weight: 600 }))) + 6;
    /* The bars are this screen's table, so its amounts stand in one column, units under units, and their unit is in the heading over them. The name and its amount share a line while both fit; with large text the amount takes the line under the bar. */
    const stacked = k >= 1.6 || lines.some((l) => widthOf(l.plain, { size: 16, weight: 500 }) + fig + 16 > w);
    const row = (name, amount, draw, foot = '', late) => {
      const nw = stacked ? w : w - fig - 10; const h = heightOf(name, nw); labels.push(label(0, y, name, { w: nw, cls: 'clear' })); const own = `<span class="t-note num nb figs" style="display:block;width:${fig.toFixed(1)}px;text-align:right;${late ? 'font-weight:600' : ''}"${late ? ' data-over' : ''}>${late ? `<span class="latew">${num(amount)}</span>` : num(amount)}</span>`;
      if (!stacked) labels.push(label(w - fig, y + 2, own, { w: fig })); const by = y + h + 4; draw(by); y = by + 19; if (stacked) { labels.push(label(0, y, `<bdi class="t-note num nb${late ? ' latew b' : ''}">${num(amount)}</bdi>`, { w })); y += note(); } if (foot) { const f = `<span class="t-small mute" style="display:block">${foot}</span>`; labels.push(label(0, y, f, { w })); y += heightOf(f, w); } y += 18;
    };
    lines.forEach((l) => row(`<a class="t-body m5 hit" href="#">${l.name}</a>`, l.budget, (by) => { svg += rect(0.75, by, Math.max(4, l.budget * X) - 1.5, 14, 4, { line: 'var(--control)', w: 1.5 }); if (l.spent) on += rect(0, by - 0.75, Math.min(l.budget, l.spent) * X, 15.5, 4, { fill: 'var(--ink)' }); }, l.spent ? L(`${num(l.spent)} spent, ${num(l.budget - l.spent)} left`, `أُنفق ${num(l.spent)}، والمتبقي ${num(l.budget - l.spent)}`) : ''));
    if (more) { labels.push(rest(more, list, y - 8, w)); y += 40 * k; }
    const beyond = (name, v) => row(`<span class="t-body"><b class="b latew">${L('Over', 'زيادة')}</b> ${name}</span>`, v, (by) => { const x = Math.max(8, v * X); svg += rect(0.75, by, x - 1.5, 14, 3, { line: 'var(--late)', w: 1.5 }) + hatch(1.5, by + 0.75, x - 3, 12.5); }, '', true);
    if (ends.pace > budget) { y += 4; if (ends.planned > budget) beyond(L('if the rest is on budget', 'إذا التزم باقي العمل بالميزانية'), ends.planned - budget); beyond(L('at the cost so far', 'بمعدل الإنفاق الحالي'), ends.pace - budget); }
    return frame({ w, h: y - 14, svg, over: on, labels });
  }
  const [lines, more] = capped(all, false, 12); const reach = Math.max(ends.pace, ends.planned, budget); const X = (w - 2) / reach; const H = 44; const step = 25 * k; const E = budget * X; const tell = [[E, `<b class="b">${L('The budget', 'الميزانية')}</b> <span class="mute nb">${big(budget)}</span>`, 'var(--ink)']]; let x = 0;
  if (ends.planned > budget) tell.push([ends.planned * X, `<b class="b nb">${big(ends.planned)}</b> ${L('if the rest is on budget', 'إذا التزم باقي العمل بالميزانية')}`, 'var(--late)']); if (ends.pace > budget) tell.push([ends.pace * X, `<b class="b latew">${L('Over', 'زيادة')}</b> ${L('at the cost so far', 'بمعدل الإنفاق الحالي')}`, 'var(--late)']);
  /* Each end is named before its own stem, the furthest one highest, so no stem runs through a word. */
  const top = tell.length * step + 12; tell.forEach(([at, words, line], i) => { const y = (tell.length - 1 - i) * step; const s = i ? at - 1 : at + 0.5; svg += vline(s, y + 4, top + (i ? 1 : H + 8), { line, w: i ? 1.5 : 2 }); labels.push(label(s - 8, y, `<span class="t-note nb">${words}</span>`, { w: Math.min(at - 10, 420 * k), a: 'end' })); });
  const cut = lines.map((l) => { const s = { ...l, x, b: l.budget * X }; x += s.b; return s; }); if (more) cut.push({ name: L('the rest', 'غيرها'), plain: L('the rest', 'غيرها'), budget: budget - x / X, spent: 0, x, b: E - x });
  cut.forEach((l) => { svg += rect(l.x + 1.5, top + 0.75, l.b - 3, H - 1.5, Math.min(5, l.b / 4), { line: 'var(--control)', w: 1.5 }); if (l.spent) on += rect(l.x + 0.75, top, Math.min(l.b, l.spent * X) - 1.5, H, Math.min(5, l.b / 4), { fill: 'var(--ink)' }); });
  if (reach > budget) { const o = reach * X; svg += rect(E + 3, top + 0.75, o - E - 3.5, H - 1.5, 4, { line: 'var(--late)', w: 1.5 }) + hatch(E + 4, top + 1.5, o - E - 5.5, H - 3); if (ends.planned > budget && ends.planned < reach) on += vline(ends.planned * X, top, top + H, { line: 'var(--late)', w: 2.5 }); }
  const names = stairs(cut.map((l) => { const own = widthOf(l.plain, { size: 14, weight: 500 }) + 6; const room = w - l.x - 10; return { ...l, x: l.x + 1, width: Math.min(own, room), n: own > room ? 2 : 1 }; })); const y0 = top + H + 12; const deep = Math.max(...names.map((l) => l.s + l.n));
  names.forEach((l) => { const y = y0 + l.s * step; svg += vline(l.x + 0.5, top + H + 2, y + note() - 5, { line: 'var(--planned)', w: 1 }); labels.push(label(l.x + 9, y, `<a href="#" class="t-note m5${l.n > 1 ? '' : ' nb'} hit" style="display:block">${l.name}</a>`, { w: l.width })); });
  return frame({ w, h: y0 + deep * step, svg, over: on, labels, alt: L(`Budget ${money(budget)}; ${money(ends.planned)} if the rest is on budget; ${money(ends.pace)} at the cost so far`, `الميزانية ${money(budget)}، و${money(ends.planned)} إذا التزم باقي العمل بالميزانية، و${money(ends.pace)} بمعدل الإنفاق الحالي`) });
}
/** What a line has cost against what its work is worth, one over the other on one scale; what is over is hatched. */
export function worth(w, { spent, worth: value }, { most }) {
  if (!most) return ''; const X = (w - 2) / most; const h = 14; const a = Math.min(spent, value) * X; const labels = [];
  let svg = rect(1, 1, a, h, 4, { fill: 'var(--ink)' }); if (spent > value) svg += rect(a + 3, 1.75, (spent - value) * X - 2, h - 1.5, 3, { line: 'var(--late)', w: 1.5 }) + hatch(a + 3, 2, (spent - value) * X - 2, h - 2, { every: 5 });
  svg += rect(1.75, h + 7, value * X - 1.5, h, 4, { line: 'var(--ink)', w: 1.5 }); return frame({ w, h: 2 * h + 9, svg, labels });
}
