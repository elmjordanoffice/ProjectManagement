/**
 * What a sprint can hold: a container as tall as the most the team has finished, one step a point. What Sprint 4 may leave behind lies at the bottom, dashed because it may still be done;
 * what is chosen lies on it, outlined because it is planned. A line stands at the average and one at the best, and the sprints they come from are marked down the side.
 */
import { env, L, points } from './points.mjs';
import { path, label, frame, hline } from '../draw/frame.mjs';
import { typed } from '../lib/env.mjs';
import { icon } from '../lib/html.mjs';

export function container({ w, step, items, average, best, past }) {
  const k = env.scale; const u = step * k; const total = items.reduce((a, i) => a + i.points, 0); const top = Math.max(best + 1, total + 1); const side = 104; const W = w - side; const H = top * u + 10; const base = H - 4; const Y = (n) => base - n * u; const labels = []; let svg = ''; let at = 0;
  svg += path(`M1 ${Y(best) - 6}V${base - 13}Q1 ${base} 14 ${base}H${W - 14}Q${W - 1} ${base} ${W - 1} ${base - 13}V${Y(best) - 6}`, { line: 'var(--ink)', w: 2, cap: 'round' });
  const slots = items.map((i) => { const h = i.points * u - 4; const y = Y(at + i.points) + 1; at += i.points; svg += `<rect x="6.75" y="${y + 0.75}" width="${W - 13.5}" height="${h - 1.5}" rx="9" fill="${i.kept ? 'none' : 'var(--raised)'}" stroke="var(--${i.kept ? 'planned' : 'ink'})" stroke-width="1.5"${i.kept ? ' stroke-dasharray="4 4"' : ''}/>`;
    return `<div class="slot" style="inset-inline-start:6px;top:${y}px;width:${W - 12}px;height:${h}px"><b class="${h > 40 * k ? 't-note' : 't-small'} b num">${i.points}</b><span class="${h > 40 * k ? 't-note' : 't-small tight'} two${i.kept ? ' mute' : ' m5'}" data-lines="${Math.max(1, Math.floor((h - 2) / ((h > 40 * k ? 18 : 15) * k)))}">${typed(i.name.replace(/(\p{L})-(?=\p{L})/gu, '$1\u2011'))}</span>${i.kept ? '' : `<button class="sq tl" data-do="take:${i.id}" data-key="out:${i.id}" aria-label="${L(`Take out ${i.name}`, `إخراج ${i.name}`)}">${icon('XBold', { size: 14 })}</button>`}</div>`; });
  if (average - total > 1) labels.push(label(W / 2, (Y(average) + Y(total)) / 2, `<span class="t-note mute">${L(`${points(average - total)} of room`, `متسع لـ${points(average - total)}`)}</span>`, { w: W - 40, a: 'mid', mid: true, lands: true }));
  svg += hline(0, W + 10, Y(average), { line: 'var(--ink)', w: 1.5 }); for (const [, , d] of past) svg += hline(W + 2, W + 10, Y(d), { line: 'var(--planned)', w: 1.5 });
  const side1 = [...past.map(([n, , d]) => ({ y: Y(d), html: `<span class="t-small mute nb"><b class="b num">${d}</b> ${L(`Sprint ${n}`, `الدورة ${n}`)}</span>` })), { y: Y(average), html: `<b class="t-small b nb"><span class="num">${average}</span> ${L('average', 'المتوسط')}</b>` }].sort((a, b) => b.y - a.y); let last = 1e9; for (const s of side1) { const y = Math.min(s.y, last - 17 * k); last = y; labels.push(label(W + 14, y, s.html, { w: side - 14, mid: true })); }
  return `<div class="box0">${frame({ w, h: H, svg, labels, alt: L(`${points(total)} in the sprint. The last three sprints finished 13, 18 and 17, ${average} on average.`, `في الدورة ${points(total)}. أنجزت الدورات الثلاث الأخيرة 13 و18 و17، بمتوسط ${average}.`) })}${slots.join('')}</div>`;
}
/** The same laid down, for a phone: it stays under the page's name while the backlog moves. */
export function lying({ w, items, average, best }) {
  const k = env.scale; const top = Math.max(best, items.reduce((a, i) => a + i.points, 0)); const u = (w - 4) / top; let at = 0; const y0 = 27 * k; const h = 30; let svg = path(`M${w - 1} ${y0}H13Q1 ${y0} 1 ${y0 + 12}V${y0 + h - 4}Q1 ${y0 + h + 8} 13 ${y0 + h + 8}H${w - 1}`, { line: 'var(--ink)', w: 2, cap: 'round' });
  for (const i of items) { svg += `<rect x="${(4 + at * u + 0.75).toFixed(1)}" y="${y0 + 4.75}" width="${(i.points * u - 4.5).toFixed(1)}" height="${h - 1.5}" rx="8" fill="${i.kept ? 'none' : 'var(--raised)'}" stroke="var(--${i.kept ? 'planned' : 'ink'})" stroke-width="1.5"${i.kept ? ' stroke-dasharray="4 4"' : ''}/>`; at += i.points; }
  const n = (s, x, i) => label(x, y0 + 19, `<b class="t-small b num" style="background:none">${i.points}</b>`, { w: 24, a: 'mid', mid: true, silent: true, cls: 'clear' }); at = 0; const nums = items.map((i) => { const x = 4 + (at + i.points / 2) * u; at += i.points; return n(0, x - 2, i); });
  const xa = 3 + average * u; svg += path(`M${xa.toFixed(1)} ${y0 - 2}V${y0 + h + 10}`, { line: 'var(--ink)', w: 1.5 });
  const said = L(`${average} average`, `المتوسط ${average}`); return frame({ w, h: y0 + h + 12, svg, labels: [...nums, label(xa, 0, `<b class="t-small b nb">${said}</b>`, { w: 130, a: xa > w - 50 ? 'end' : 'mid' })], alt: L(`${points(items.reduce((a, i) => a + i.points, 0))} in the sprint, ${average} on average`, `في الدورة ${points(items.reduce((a, i) => a + i.points, 0))}، والمتوسط ${average}`) });
}
