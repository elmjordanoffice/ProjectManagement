/**
 * Who waits on whom, one person at a time. In the middle what this person has promised; before it, on the reading side, what those promises wait for; after it, what waits for them.
 * Time runs as reading does. A line for each link: red where what comes first is late, so a late start is seen running through to everyone behind it. Nobody is counted.
 */
import { path, frame } from '../draw/frame.mjs';
import { byRow } from './gantt.mjs';
import { WAITS } from './waiting.mjs';
import { day } from '../lib/env.mjs';
import { TODAY } from '../lib/project.mjs';

const byDay = (a, b) => day(a.on) - day(b.on);

export const openOf = (k) => Object.values(byRow).filter((t) => t.kind !== 'phase' && t.done < 100 && t.people.includes(k));
const before = (t) => (WAITS[t.n] ?? []).map((n) => byRow[n]).filter((b) => b.done < 100);
const AFTER = {}; for (const [n, list] of Object.entries(WAITS)) for (const b of list) (AFTER[b] ??= []).push(byRow[n]);
export const after = (t) => AFTER[t.n] ?? [];
/** Each promise takes the room its neighbours need; a neighbour stands at the first promise that names it, and a second line reaches it from the next. */
export function lay(k, { gap = 26, mineH = 76, sideH = 62, all = false } = {}) {
  const every = openOf(k); const near = every.filter((t) => t.late || t.behind || day(t.on) - day(TODAY) <= 56); const own = all || every.length <= 5 || !near.length ? every : near; const rest = every.filter((t) => !own.includes(t)).sort(byDay); const seen = { l: new Set(), r: new Set() }; const out = { own: [], l: [], r: [], lines: [] }; let y = 0; const isOwn = (t) => own.includes(t);
  for (const t of own) {
    const l = before(t).filter((b) => !isOwn(b) && !seen.l.has(b.n)).sort(byDay); const r = after(t).filter((b) => !isOwn(b) && !seen.r.has(b.n)).sort(byDay); l.forEach((b) => seen.l.add(b.n)); r.forEach((b) => seen.r.add(b.n));
    const m = typeof mineH === 'function' ? mineH(t) : mineH; const h = Math.max(m, l.length * sideH, r.length * sideH); const c = y + h / 2; out.own.push({ t, y: c - m / 2, h: m, from: before(t).filter(isOwn), to: after(t).filter(isOwn) });
    l.forEach((b, i) => out.l.push({ t: b, y: c - (l.length * sideH) / 2 + i * sideH, h: sideH })); r.forEach((b, i) => out.r.push({ t: b, y: c - (r.length * sideH) / 2 + i * sideH, h: sideH })); y += h + gap;
  }
  out.own.forEach((o, i) => { o.next = i > 0 && o.from.includes(out.own[i - 1].t); });
  const mid = (list, t) => { const o = list.find((x) => x.t === t); return o && o.y + o.h / 2; };
  for (const o of out.own) { for (const b of before(o.t)) { const a = mid(out.l, b); if (a !== undefined) out.lines.push(['l', a, o.y + o.h / 2, b, o.t]); } for (const b of after(o.t)) { const a = mid(out.r, b); if (a !== undefined) out.lines.push(['r', o.y + o.h / 2, a, o.t, b]); } }
  return { ...out, rest, H: Math.max(0, y - gap) };
}
/** The curves of one gap. */
export const strings = (w, H, lines, lit) => frame({ w, h: H, svg: [...lines].sort((a, b) => !!a[3].late - !!b[3].late).map(([, a, b, x, y]) => path(`M0 ${a.toFixed(1)}C${(w * 0.5).toFixed(1)} ${a.toFixed(1)} ${(w * 0.5).toFixed(1)} ${b.toFixed(1)} ${w} ${b.toFixed(1)}`, { line: x.late ? 'var(--late)' : 'var(--planned)', w: x.late ? 2.5 : 1.5, tag: lit && lit !== x.n && lit !== y.n ? 'opacity=".2"' : '' })).join('') });
