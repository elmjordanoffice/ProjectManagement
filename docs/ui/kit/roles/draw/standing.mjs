/**
 * Where each person stands on influence and interest, and what that asks for. The lines are the rule's own: high influence and high interest are the last third of each
 * way, so every place on the drawing belongs to one of four named ways to deal with someone. It is worth drawing only once most people have a place; until then the list says more.
 */
import { L, env } from '../../lib/env.mjs';
import { heightOf } from '../../lib/measure.mjs';
import { frame, label, vline, hline } from '../../draw/frame.mjs';
import { small } from '../../draw/bars.mjs';

export const WAYS = () => ({ close: L('Manage closely', 'متابعة عن قرب'), satisfied: L('Keep satisfied', 'إرضاء'), informed: L('Keep informed', 'إطلاع مستمر'), watch: L('Watch', 'متابعة') });
/** The running app's own rule. */
export const wayOf = (influence, interest) => (influence === 3 ? (interest === 3 ? 'close' : 'satisfied') : interest === 3 ? 'informed' : 'watch');
/** `people` [{influence, interest, first, face}], each 1 to 3. */
export function standing(w, people) {
  if (!people.length) return ''; const k = env.scale; const side = small() + 8; const cw = (w - side) / 3; const labels = []; let svg = ''; const W = WAYS();
  /* The names of the four ways stand over and under the frame, so none of them lies on a line at any size. */
  const word = (s) => `<b class="t-small b" style="display:block">${s}</b>`; const upper = Math.max(heightOf(word(W.satisfied), cw * 2 - 8), heightOf(word(W.close), cw)); const lower = Math.max(heightOf(word(W.watch), cw * 2 - 8), heightOf(word(W.informed), cw)); const top = upper + 8;
  const cell = (inf, int) => people.filter((p) => p.influence === inf && p.interest === int); const per = Math.max(1, Math.floor(cw / (58 * k))); const one = 62 * k; const tall = (inf) => Math.max(92 * k, ...[1, 2, 3].map((int) => Math.ceil(cell(inf, int).length / per) * one + 24 * k)); const hs = [tall(3), tall(2), tall(1)]; const H = hs[0] + hs[1] + hs[2]; const X = side + 2 * cw; const Y = top + hs[0];
  svg += vline(side, top, top + H, { line: 'var(--ink)', w: 1.5 }) + hline(side, w, top + H, { line: 'var(--ink)', w: 1.5 }) + vline(X, top, top + H, { line: 'var(--planned)', w: 1.5 }) + hline(side, w, Y, { line: 'var(--planned)', w: 1.5 });
  labels.push(label(side, 0, word(W.satisfied), { w: cw * 2 - 8 }), label(X + 2, 0, word(W.close), { w: cw - 2 }), label(side, top + H + 7, word(W.watch), { w: cw * 2 - 8 }), label(X + 2, top + H + 7, word(W.informed), { w: cw - 2 }));
  let y = top; [3, 2, 1].forEach((inf, r) => { [1, 2, 3].forEach((int) => { const here = cell(inf, int); here.forEach((p, i) => { const row = Math.floor(i / per); const inRow = Math.min(per, here.length - row * per); labels.push(label(side + (int - 1) * cw + (cw / inRow) * ((i % per) + 0.5), y + 14 * k + row * one, `<span style="display:grid;justify-items:center;gap:3px">${p.face}<b class="t-small b nb">${p.first}</b></span>`, { w: cw / inRow, a: 'mid' })); }); }); y += hs[r]; });
  labels.push(label(w, top + H + 7 + lower + 6, `<span class="t-small mute">${L('More interest →', 'اهتمام أكبر ←')}</span>`, { w: w - side, a: 'end', silent: true }), `<div class="lb upright" style="inset-inline-start:0;top:${top}px;height:${H}px;width:${side - 6}px" aria-hidden="true"><span class="t-small mute">${L('More influence →', 'تأثير أكبر ←')}</span></div>`);
  return frame({ w, h: top + H + 7 + lower + 6 + small(), svg, labels });
}
