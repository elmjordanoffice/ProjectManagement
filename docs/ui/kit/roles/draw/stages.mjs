/**
 * The way from start to close in four lengths, each with its checks as stones: solid is ready, an outline is still open. The stage the project is in has the heavy line, in
 * both forms of the drawing. What is kept up all along runs under the middle two. On a phone the way stands up, the same lengths one under the other.
 */
import { L, env } from '../../lib/env.mjs';
import { heightOf } from '../../lib/measure.mjs';
import { frame, label, hline, vline, path } from '../../draw/frame.mjs';
import { stoneAt } from '../../draw/marks.mjs';
import { note } from '../../draw/bars.mjs';
import { most } from '../../tokens.mjs';

const K = 1.25;
const said = (s) => L(`${s.ready} of ${s.of} ready`, `${s.ready} من ${s.of} جاهزة`);
/** The words a button is known by: the stage, what is ready in it, and whether the project is there now. */
const known = (s, now) => `${s.name}${L(', ', '، ')}${said(s)}${s.id === now ? L(', the stage you are in', '، المرحلة الحالية') : ''}`;
/** `stages` [{id, name, ready, of}], `now` the one the project is in, `chosen` the one shown under it, `along` {name, ready, of}. */
export function stagePath(w, stages, { now, chosen, along }) {
  if (!stages.length) return ''; const k = env.scale; const phone = w / k < 700; const labels = []; let svg = '';
  const btn = (s, cls) => `<button class="stagebtn" data-do="stage:${s.id}" aria-pressed="${chosen === s.id}" data-key="stage:${s.id}" aria-label="${known(s, now)}"><span class="${cls}">${s.name}</span></button>`;
  if (phone) {
    let y = 0; const at = 20; const all = [...stages, { ...along, id: 'along' }]; const below = all.some((s) => s.of <= most.stones && s.of * 21 * k > w - at - 170 * k);
    all.forEach((s, i) => {
      /* The name with its count under it, and the stones at the end of the row, where they can be compared down the edge. Where the letters are large every row has its stones under the words. */
      const on = s.id === now; const last = i === stages.length; if (last) y += 6; const run = s.of * 21 * k; const fits = s.of <= most.stones && run < w - at; const under = fits && below;
      const words = `<button class="stagebtn" data-do="stage:${s.id}" aria-pressed="${chosen === s.id}" data-key="stage:${s.id}"><span class="${on ? 't-name' : 't-body m5'}">${s.name}</span> <span class="t-note mute">${said(s)}</span>${on ? `<span class="sr">${L('The stage you are in', 'المرحلة الحالية')}</span>` : ''}</button>`; const wide = w - at - (fits && !under ? run + 8 : 0); const h = Math.max(44, heightOf(words, wide)); const row = h + (under ? 24 * k : 0);
      labels.push(label(at, y, words, { w: wide })); if (fits) for (let j = 0; j < s.of; j += 1) svg += stoneAt(j < s.ready ? 'done' : 'open', (under ? at : w - run + 5 * k) + 8 * k + j * 21 * k, under ? y + h + 14 * k : y + 17 * k, 1.05 * k);
      if (!last) svg += vline(3, y + 2, y + row, { line: on ? 'var(--ink)' : 'var(--planned)', w: on ? 5 : 2, cap: 'butt' }); y += row + 9;
    });
    return frame({ w, h: y - 8, svg, labels });
  }
  const gap = 28; const cw = (w - gap * 3) / stages.length; const y0 = 30 * k; const line = y0 + 16;
  stages.forEach((s, i) => {
    const x = i * (cw + gap); const on = s.id === now; svg += hline(x, x + cw, line, { line: on ? 'var(--ink)' : 'var(--planned)', w: on ? 5 : 2 }); if (i < 3) svg += path(`M${x + cw + gap / 2 - 3} ${line - 5}l5 5l-5 5`, { line: 'var(--planned)', w: 1.5 });
    labels.push(label(x, 0, btn(s, on ? 't-name' : 't-body m5'), { w: cw })); if (s.of * 23 < cw) for (let j = 0; j < s.of; j += 1) svg += stoneAt(j < s.ready ? 'done' : 'open', x + 11 + j * 23, line + 32, K); labels.push(label(x, line + 40, `<span class="t-note mute" aria-hidden="true">${said(s)}</span>`, { w: cw }));
  });
  const x1 = cw + gap; const x2 = 3 * cw + 2 * gap; const y1 = line + 40 + note() + 34; svg += path(`M${x1} ${y1 - 7}V${y1}H${x2}V${y1 - 7}`, { line: 'var(--planned)', w: 1.5 });
  /* The same order as above: its name, its stones, and the count in words. */
  labels.push(label(x1, y1 + 8, btn({ ...along, id: 'along' }, 't-body m5'), { w: cw })); const x = x1 + cw + gap; for (let j = 0; j < along.of; j += 1) svg += stoneAt(j < along.ready ? 'done' : 'open', x + 11 + j * 23, y1 + 28, K); labels.push(label(x + along.of * 23 + 10, y1 + 21, `<span class="t-note mute" aria-hidden="true">${said(along)}</span>`, { w: cw - along.of * 23, mid: true }));
  return frame({ w, h: y1 + 42, svg, labels });
}
