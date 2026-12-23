/**
 * Every commitment on one ground line, in the order of their dates, a gap between months. Each keeps the stone of its state, so what is past its date stands up out of the
 * line. Today is the blue line between what was due and what is to come. On a phone each month has its own line, with the contract's date in it at the end. Past twenty in a
 * month nobody counts stones: each state then stands once with its number.
 */
import { L, env, month } from '../../lib/env.mjs';
import { widthOf } from '../../lib/measure.mjs';
import { frame, label, vline } from '../../draw/frame.mjs';
import { stoneAt, milestone } from '../../draw/marks.mjs';
import { small } from '../../draw/bars.mjs';
import { most } from '../../tokens.mjs';
import { TODAY } from '../../lib/project.mjs';

export const STONE = { kept: 'done', late: 'late', lands: 'risk', held: 'risk', open: 'open' };
const ORDER = ['done', 'late', 'risk', 'open'];
/** `items` as COMMITMENTS. `state(item)` names its stone; `dates` {'2027-03': words} are the contract's own dates, for the end of a phone's line. */
export function months(w, items, { today = TODAY, state = (c) => STONE[c[4]], dates = {} } = {}) {
  if (!items.length) return ''; const k = env.scale; const groups = []; for (const c of [...items].sort((a, b) => a[1].localeCompare(b[1]))) { const m = c[1].slice(0, 7); if (groups.at(-1)?.m !== m) groups.push({ m, items: [] }); groups.at(-1).items.push(c); }
  const name = (m) => month(Number(m.slice(5)) - 1); const n = (st) => items.filter((c) => state(c) === st).length; const labels = []; let svg = ''; const alt = L(`${items.length} commitments by date: ${n('done')} done, ${n('late')} late`, `${items.length} التزامًا حسب الموعد: ${n('done')} منجزة و${n('late')} متأخرة`);
  const need = items.length * 24 + groups.length * 18; const full = Math.max(...groups.map((g) => g.items.length)); const nameW = Math.max(...groups.map((g) => widthOf(name(g.m), { size: 14, weight: 500 }))) + 18; const dateW = Math.max(0, ...Object.values(dates).map((d) => widthOf(d, { size: 13 }) + 34));
  const rows = w / k < Math.min(700, need * 0.8); const step = Math.min(24 * k, (w - nameW - 8) / full);
  if (full > most.stones || (rows && step < 17) || (!rows && w / items.length < 15)) {
    /* The same rows with a number beside each stone: this many stones would only be a texture. */
    let y = 4; const rowH = 34 * k; const col = Math.min(96 * k, (w - nameW) / 4); const now = today.slice(0, 7);
    for (const g of groups) { labels.push(label(0, y, `<span class="t-note m5">${name(g.m)}</span>`, { w: nameW })); ORDER.forEach((st, i) => { const c = g.items.filter((x) => state(x) === st).length; if (!c) return; const x = nameW + i * col + 10; svg += stoneAt(st, x, y + 16 * k, k); labels.push(label(x + 14 * k, y, `<span class="t-note num${st === 'late' ? ' latew b' : ''}">${c}</span>`, { w: col - 26 * k })); }); if (g.m === now) svg += vline(nameW - 8, y - 1, y + 20 * k, { line: 'var(--today)', w: 2, cap: 'round' }); y += rowH; }
    return frame({ w, h: y - 8, svg, labels, alt });
  }
  if (rows) {
    const K = Math.min(1.1 * k, step / 19); const rowH = Math.max(34, 30 * k); let y = 6; const long = nameW + full * step + dateW > w; const stone = 16 * K;
    for (const g of groups) {
      labels.push(label(0, y + 17 - 15 * k, `<span class="t-note m5">${name(g.m)}</span>`, { w: nameW })); g.items.forEach((c, i) => { svg += stoneAt(state(c), nameW + 8 * k + i * step, y + 17, K); if (c[1] < today && g.items[i + 1]?.[1] >= today) svg += vline(nameW + 8 * k + (i + 0.5) * step, y + 13 - stone, y + 21, { line: 'var(--today)', w: 2, cap: 'round' }); });
      const own = dates[g.m]; if (own && !(long && nameW + g.items.length * step + dateW > w)) { const dw = widthOf(own, { size: 13 }) + 6; svg += milestone('open', w - dw - 12, y + 11, 4.5); labels.push(label(w, y + 17 - 14 * k, `<span class="t-small mute nb"><span class="sr">${L('Contract date', 'موعد في العقد')} </span>${own}</span>`, { w: dw, a: 'end' })); } y += rowH;
    }
    return frame({ w, h: y - 8, svg, labels, alt });
  }
  const kk = Math.min(1.5, (w / need) * 1.02); const st = Math.min(34, (w - groups.length * 16 * kk) / items.length); const gap = (w - items.length * st) / groups.length; const K = Math.min(1.7, st / 19); const base = small() + 14 + 16 * K; let x = 0; let T = null; let prev = null;
  const starts = []; for (const g of groups) { starts.push(x); g.items.forEach((c) => { if (prev && prev < today && c[1] >= today) T = x - (g.items[0] === c ? gap / 2 : 0); svg += stoneAt(state(c), x + st / 2, base, K); prev = c[1]; x += st; }); x += gap; }
  /* A month's name needs its own room: with large text only every second one is named, always evenly. */
  const fits = (each) => groups.every((g, i) => i % each || i + each >= groups.length || starts[i] + 14 + widthOf(name(g.m), { size: 13 }) <= starts[i + each]); const each = [1, 2, 3].find(fits) ?? 4;
  groups.forEach((g, i) => { if (i % each) return; svg += vline(starts[i] + 1, base + 12, base + 12 + 14 * k, { line: 'var(--planned)', w: 1 }); labels.push(label(starts[i] + 7, base + 10, `<span class="t-small mute nb">${name(g.m)}</span>`, { w: widthOf(name(g.m), { size: 13 }) + 6, silent: true })); });
  if (T !== null) { svg += vline(T, small() + 6, base + 6, { line: 'var(--today)', w: 2, cap: 'round' }); labels.push(label(T, 0, `<span class="t-small todayw b">${L('Today', 'اليوم')}</span>`, { w: 60 * k, a: 'mid' })); }
  return frame({ w, h: base + 12 + small(), svg, labels, alt });
}
