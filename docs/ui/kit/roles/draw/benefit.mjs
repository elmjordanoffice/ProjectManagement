/**
 * Benefits, before and after. `tracks` puts several on one scale, the share of the way from where each stood to its target, so calls, days and pages can stand under each other;
 * each keeps its own figures. `values` is one benefit month by month, from zero, with its target across it. A measured value ends its bar square and has its number beside it.
 * A diamond is a milestone and nothing else, so there is none here: the target is a plain line with its word.
 */
import { L, env } from '../../lib/env.mjs';
import { heightOf, widthOf } from '../../lib/measure.mjs';
import { frame, label, rect, vline, hline, scale } from '../../draw/frame.mjs';
import { stones } from '../../draw/marks.mjs';
import { small, note } from '../../draw/bars.mjs';
import { capped, rest } from './shared.mjs';

const n = (v) => (Number.isInteger(v) ? v.toLocaleString('en-US') : v.toFixed(1));
const spoken = (cols) => cols.filter((c) => c.value !== undefined).map((c) => `${c.name.replace(/<[^>]+>/g, '')} ${n(c.value)}`).join(L(', ', '، '));
const box = (s) => `<span style="display:inline-flex;justify-content:center;width:1rem;flex:none">${stones([s])}</span>`;
/** The state and its word: every stone in a column of 16, so the words start together. */
export const stateLine = (r) => `<span class="t-note" style="display:flex;gap:7px;margin-top:3px">${box(r.state)}<span${r.state === 'risk' ? ' class="riskw m5"' : ''}>${r.word}</span></span>`;
/** `rows` [{name, note, state, word, before, now, when, target, by, small}]. */
export function tracks(w, all, { open = () => '#', list } = {}) {
  if (!all.length) return ''; const k = env.scale; const phone = w / k < 700; const [rows, more] = capped(all, phone); const wide = w / k >= 940; const nameW = phone ? 0 : (wide ? 330 : 250) * k; const endW = phone ? 0 : (wide ? 190 : 150) * k; const X = scale(0, 1.12, nameW + (phone ? 0 : 8), w - endW - (phone ? 0 : 12)); const T = X.at(1); const labels = []; let svg = ''; let on = ''; let y = phone ? 0 : small() + 12; const marks = [];
  rows.forEach((r) => {
    const name = `<a class="nm two hit" data-lines="4" href="${open(r)}" style="font-size:1rem;line-height:1.375rem">${r.name}</a>${stateLine(r)}`; const h = heightOf(name, phone ? w : nameW - 28); const share = r.target === r.before ? 1 : (r.now - r.before) / (r.target - r.before); let m;
    const now = `<b class="t-name num">${n(r.now)}</b> <span class="t-note mute nb">${r.when}</span>`; const nw = Math.min(phone ? w : w - endW, widthOf(n(r.now), { size: 20, weight: 600 }) + widthOf(r.when, { size: 14 }) + 16); const nh = phone ? heightOf(now, nw) : 26 * k;
    if (phone) { labels.push(label(0, y, name, { w })); m = y + h + 14 + nh + 10; } else { m = y + Math.max(40 * k, h / 2 + 4); labels.push(label(0, m - h / 2 - 2, name, { w: nameW - 28 })); }
    const at = Math.max(X.at(0) + 3, X.at(Math.min(1.12, Math.max(0, share)))); svg += hline(X.at(0), T, m, { line: 'var(--planned)', w: 1.5 }); on += rect(X.at(0), m - 4, at - X.at(0), 8, 1, { fill: 'var(--ink)' }); marks.push(m);
    const left = phone ? Math.max(0, Math.min(at - nw, w - nw)) : Math.max(X.at(0), share > 1 ? T - 14 - nw : Math.min(at - nw / 2, w - endW - nw)); labels.push(phone && left > 0 ? label(left + nw, m - 12 - nh, now, { w: nw, a: 'end' }) : label(left, m - 12 - nh, now, { w: nw }));
    if (phone) { const foot = `<span class="t-note" style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:0 14px;width:${w}px"><span class="mute">${L(`${n(r.before)} before`, `${n(r.before)} قبل التشغيل`)}</span><span>${L('Target', 'المستهدف')} <b class="b num">${n(r.target)}</b> <span class="mute">${r.by}</span></span></span>`; labels.push(label(0, m + 12, foot, { w })); y = m + 12 + heightOf(foot, w) + 30; }
    else { labels.push(label(X.at(0), m + 9, `<span class="t-note mute nb">${L(`${n(r.before)} before`, `${n(r.before)} قبل التشغيل`)}</span>`, { w: 150 * k }), label(w - endW + 14, m - note() / 2 - 11 * k, `<b class="t-body b num" style="display:block">${n(r.target)}</b><span class="t-note mute">${r.by}</span>`, { w: endW - 14 })); y = Math.max(m + 52 * k, m + h / 2 + 18); }
  });
  if (phone) on += marks.map((m) => vline(T, m - 10, m + 10, { line: 'var(--ink)', w: 2, cap: 'round' })).join(''); else { svg += vline(T, small() + 6, y - 12, { line: 'var(--ink)', w: 2, cap: 'round' }); labels.push(label(T, 0, `<b class="t-small b">${L('Target', 'المستهدف')}</b>`, { w: 90 * k, a: 'mid' })); }
  if (more) { labels.push(rest(more, list, y - 14, w)); y += 40 * k; } return frame({ w, h: y - (phone ? 28 : 8), svg, over: on, labels, alt: rows.map((r) => `${r.name.replace(/<[^>]+>/g, '')}${L(', ', '، ')}${n(r.now)} ${r.when}${L(', target ', '، المستهدف ')}${n(r.target)}`).join('. ') });
}
/**
 * `cols` [{name, value, was, next, target}]: `was` is before the change, `next` has no value yet, `target` is the month it falls due; a month with none of them keeps its empty
 * place, so no month is hidden. `target` {value, name}. `event` {after, words} between two columns. Where the figures no longer fit beside each other the months turn into rows.
 */
export function values(w, cols, { target, event }) {
  if (!cols.some((c) => c.value !== undefined)) return ''; const k = env.scale; const phone = w / k < 560; const N = cols.length; const own = widthOf(target.name, { size: 14, weight: 600 }) + 8; const last = cols[N - 1]; const aside = (last.value ?? 0) > target.value && w / k >= 560; const wide = aside ? w - own - 14 : w; const step = wide / N; const most = Math.max(target.value, ...cols.map((c) => c.value ?? 0)); const labels = []; let svg = ''; let on = '';
  const tight = cols.some((c) => Math.max(widthOf(c.name, { size: 13 }), c.value === undefined ? 0 : widthOf(n(c.value), { size: phone ? 14 : 16, weight: 600 })) + 4 > step) || N > 14;
  if (tight) {
    const shown = cols.slice(-14); const nameW = Math.max(...shown.map((c) => widthOf(c.name, { size: 14 }))) + 12; const valueW = Math.max(...shown.map((c) => widthOf(c.value === undefined ? '' : n(c.value), { size: 14, weight: 600 }))) + 14; const X = (v) => nameW + (v / most) * (w - nameW - valueW); const T = X(target.value); const row = Math.max(34, 30 * k); const head = `<b class="t-note b">${target.name}</b>`; const hw = Math.min(w, widthOf(target.name, { size: 14, weight: 600 }) + 10); const top = heightOf(head, hw) + 10; let y = top;
    /* Where a name and a figure leave no room for the bar between them, the bar goes under both and has the whole width. */
    if (w - nameW - valueW < 130) {
      const Z = (v) => (v / most) * w; const at = Z(target.value); let v = top; labels.push(label(Math.max(hw / 2, Math.min(w - hw / 2, at)), 0, head, { w: hw, a: 'mid' }));
      shown.forEach((c, i) => {
        const says = c.value !== undefined ? `<b class="t-note b num">${n(c.value)}</b>` : c.next ? `<span class="t-note mute">${c.next}</span>` : ''; const words = `<span class="t-note" style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:0 14px;width:${w}px"><span class="${c.was ? 'm5' : 'mute'}">${c.name}</span>${says}</span>`; const h = heightOf(words, w); labels.push(label(0, v, words, { w })); v += h + 4;
        if (c.value !== undefined) on += rect(0, v, Z(c.value), 14, 2, { fill: c.was ? 'var(--mute)' : 'var(--ink)' }); else if (c.target) on += rect(0.75, v + 0.75, Z(c.target) - 1.5, 12.5, 2, { line: 'var(--ink)', w: 1.5, dash: '4 4' });
        if (c.value !== undefined || c.target) { on += vline(at, v - 4, v + 18, { line: 'var(--ink)', w: 2 }) + (c.value > target.value ? vline(at, v, v + 14, { line: 'var(--paper-here, var(--paper))', w: 2 }) : ''); v += 14; } v += i < shown.length - 1 ? 14 : 5;
      });
      return frame({ w, h: v, svg, over: on, labels, alt: spoken(cols) });
    }
    labels.push(label(Math.max(hw / 2, Math.min(w - hw / 2, T)), 0, head, { w: hw, a: 'mid' })); const free = [];
    shown.forEach((c) => {
      const m = y + row / 2; labels.push(label(0, m, `<span class="t-note${c.was ? ' m5' : ' mute'}">${c.name}</span>`, { w: nameW - 6, mid: true }));
      if (c.value !== undefined) { on += rect(nameW, m - 7, X(c.value) - nameW, 14, 2, { fill: c.was ? 'var(--mute)' : 'var(--ink)' }); labels.push(label(X(c.value) + 8, m, `<b class="t-note b num">${n(c.value)}</b>`, { w: valueW - 6, mid: true })); }
      else if (c.target) on += rect(nameW + 0.75, m - 6.25, X(c.target) - nameW - 1.5, 12.5, 2, { line: 'var(--ink)', w: 1.5, dash: '4 4' }); else if (c.next) { labels.push(label(nameW, m, `<span class="t-note mute">${c.next}</span>`, { w: w - nameW, mid: true })); free.push([y + 2, y + row - 2]); } y += row;
    });
    /* The target's line stops for words. */
    let from = top - 6; for (const [a, b] of [...free, [y - 4, y]]) { on += vline(T, from, a, { line: 'var(--ink)', w: 1.5, dash: '2 5' }); from = b; } return frame({ w, h: y, svg, over: on, labels, alt: spoken(cols) });
  }
  const cw = Math.min(72, step * 0.62); const top = small() + 34 * k; const H = phone ? 170 : 220; const Y = (v) => top + H - (v / most) * H; const nh = Math.max(...cols.map((c) => heightOf(`<span class="t-small" style="display:block">${c.name}</span>`, step - 2)));
  svg += hline(0, wide, top + H, { line: 'var(--ink)', w: 1.5 });
  cols.forEach((c, i) => {
    const x = i * step + (step - cw) / 2; const mid = x + cw / 2;
    if (c.value !== undefined) { const y = Y(c.value); svg += rect(x, y, cw, top + H - y, 3, { fill: c.was ? 'var(--mute)' : 'var(--ink)' }); labels.push(label(mid, y - 25 * k, `<b class="${phone ? 't-note' : 't-body'} b num">${n(c.value)}</b>`, { w: step, a: 'mid', cls: 'clear' })); }
    if (c.next) { const words = `<span class="t-small mute" style="display:block">${c.next}</span>`; labels.push(label(mid, top + H - heightOf(words, step - 4) - 6, words, { w: step - 4, a: 'mid', cls: 'clear' })); }
    if (c.target) { const y = Y(c.target); svg += rect(x + 0.75, y, cw - 1.5, top + H - y, 3, { line: 'var(--ink)', w: 1.5, dash: '4 4' }); }
    labels.push(label(mid, top + H + 6, `<span class="t-small${c.was ? ' m5' : ' mute'}" style="display:block">${c.name}</span>`, { w: step - 2, a: 'mid' }));
  });
  const y = Y(target.value); /* Where the last month stands higher than the target, the target has its name past the end of its line and not on that month. */
  on += hline(0, aside ? wide + 6 : w, y, { line: 'var(--ink)', w: 1.5, dash: '2 5' }); labels.push(aside ? label(w, y, `<b class="t-note b nb">${target.name}</b>`, { w: own, a: 'end', mid: true }) : label(w, y - note() - 5, `<b class="t-note b nb">${target.name}</b>`, { w: own, a: 'end' }));
  if (event) { const x = event.after * step; svg += vline(x, small() + 6, top + H, { line: 'var(--planned)', w: 1.5 }); const ew = widthOf(event.words, { size: 13, weight: 500 }) + 8; labels.push(label(Math.max(ew / 2, x), 0, `<span class="t-small m5 nb">${event.words}</span>`, { w: ew, a: 'mid' })); }
  return frame({ w, h: top + H + 6 + nh, svg, over: on, labels, alt: spoken(cols) });
}
