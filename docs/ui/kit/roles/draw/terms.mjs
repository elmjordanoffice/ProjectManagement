/**
 * What was signed, on one line: the contract's dates above it, each as Plan writes a date (the day, then the name), and under it the fee as one bar cut into its instalments,
 * each joined to the date that releases it. A part whose date has come is solid; one whose date was missed has a red edge. Shares only: a sum is a sum of the fee, and the
 * fee may not be confirmed yet. On a phone the bar stands alone and its parts are named in rows under it, each with its day.
 */
import { L, env, day, date, between, days, daysOf, percent } from '../../lib/env.mjs';
import { heightOf, widthOf } from '../../lib/measure.mjs';
import { frame, label, scale, vline, hline, path, rect } from '../../draw/frame.mjs';
import { milestone, bar } from '../../draw/marks.mjs';
import { axis, small, note } from '../../draw/bars.mjs';
import { TODAY } from '../../lib/project.mjs';
import { either, promised } from './shared.mjs';
import { stairs } from './stairs.mjs';

const lateBy = (n) => L(`${days(n)} late`, `متأخر ${daysOf(n)}`);
const bare = (h) => h.replace(/<[^>]+>/g, '');
const missed = (m, today) => !m.done && !m.far && m.due < today;
/** `marks` [{id, name, due, open, done, words, far}] in date order; `parts` [{of, share, name}] in the same order. `far` stands past the break at the end of the line; `left` is a date the contract no longer holds, which goes out where it stood. */
export function terms(w, { marks, parts, today = TODAY, from = '2026-12-06', to = '2027-10-10' }) {
  if (!marks.length || !parts.length) return ''; const k = env.scale; const labels = []; let svg = ''; let over = ''; const total = parts.reduce((a, p) => a + p.share, 0); const of = (p) => marks.find((m) => m.id === p.of) ?? {};
  const cut = (y, h) => { let x = 0; return parts.map((p) => { const b = (p.share / total) * w; const m = of(p); const c = { ...p, x, b, mid: x + b / 2, done: m.done }; svg += rect(x + 1.5, y + 0.75, b - 3, h - 1.5, 6, m.done ? { fill: 'var(--ink)' } : { line: missed(m, today) ? 'var(--late)' : 'var(--ink)', w: missed(m, today) ? 2 : 1.5, fill: 'var(--paper-here,var(--paper))' }); x += b; return c; }); };
  if (w / k < 700) {
    cut(1, 30); let y = 48;
    parts.forEach((p) => {
      const m = of(p); const when = m.words ? `<span class="mute">${m.words}</span>` : m.done ? `<span class="mute">${L('done', 'أُنجز')}</span>` : missed(m, today) ? `<span class="nb mute">${date(m.due, true)}</span> · <b class="b latew nb">${lateBy(between(m.due, today))}</b>` : `<span class="mute nb">${either(m.due, m.open, true)}</span>`;
      const row = `<div style="display:flex;gap:0 14px;width:${w}px"><span class="t-body b num" style="flex:none;min-width:3.25rem">${percent(p.share)}</span><span style="flex:1;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:baseline;gap:0 12px"><span class="t-body">${p.name}</span><span class="t-note">${when}</span></span></div>`;
      labels.push(label(0, y, row, { w })); y += heightOf(row, w) + 12;
    });
    return frame({ w, h: y - 8, svg, labels });
  }
  const said = (m) => (m.far || m.words ? `<span class="mute">${m.words}</span>` : m.done ? `<span class="mute">${L('done', 'أُنجز')}</span>` : missed(m, today) ? `<b class="b latew nb">${lateBy(between(m.due, today))}</b>` : '');
  const say = (m) => `${m.far ? '' : `<b class="b nb">${either(m.due, m.open, true)}</b> `}<span class="m5">${m.name}</span>${said(m) ? ` ${said(m)}` : ''}`;
  const all = marks.map((m) => ({ ...m, width: widthOf(bare(say(m)), { size: 14, weight: 600 }) + 8 })); const far = all.find((m) => m.far); const a = 0; const at0 = day(from);
  const end = Math.min(far ? w - 120 * k : w - 8, ...all.filter((m) => !m.far).map((m) => a + ((w - 12 - m.width) * (day(to) - at0)) / Math.max(1, day(m.due) - at0))); const X = scale(at0, day(to), a, end);
  /* The date past the break has its words before it, so it takes its step by where they begin. */
  all.forEach((m) => { m.at = m.far ? w - 34 : X.at(day(m.due)); m.x = m.far ? w - m.width - 9 : m.at; });
  /* Where there is no room between the last stem and the end, it stands over all of them, so no stem runs through its words. */
  const near = all.filter((m) => !m.far); const over1 = far && far.x < Math.max(...near.map((m) => m.at)) + 12; const names = over1 ? [...stairs(near), far] : stairs(all); if (over1) { const top = Math.max(...near.map((m) => m.s)); far.s = near.some((m) => m.s === top && m.x + m.width + 20 > far.x) ? top + 1 : top; } const step = 25 * k; const deep = Math.max(...names.map((m) => m.s + 1)) * step; const Y = deep + 26; const T = X.at(day(today));
  names.forEach((m) => {
    const y = Y - 22 - (m.s + 1) * step + 4; const red = missed(m, today); svg += vline(m.at, y + (m.far ? note() + 4 : 6), Y, { line: red ? 'var(--late)' : 'var(--planned)', w: red ? 1.75 : 1.25 }); labels.push(label(m.far ? w : m.x + 9, y, `<span class="t-note nb">${say(m)}</span>`, { w: m.width, a: m.far ? 'end' : 'start' }));
    if (m.left) over += `<g class="goes">${milestone('open', X.at(day(m.left)), Y, 5)}</g>`; over += m.done ? milestone('done', m.at, Y, 6.5) : m.far ? milestone('open', m.at, Y, 6.5) : promised(X, m, Y);
  });
  svg += hline(0, far ? end - 6 : w, Y, { line: 'var(--planned)', w: 1.5 }) + (far ? path(`M${end - 2} ${Y - 7}l-4 14M${end + 6} ${Y - 7}l-4 14`, { line: 'var(--planned)', w: 1.5 }) + hline(end + 8, w, Y, { line: 'var(--planned)', w: 1.5 }) : ''); over = bar(0, T, Y, { h: 5 }) + over + vline(T, Y - 12, Y + 14, { line: 'var(--today)', w: 2.5, cap: 'round' });
  const months = []; const by = Y + 9; svg += axis(X, at0, day(to), by, months, { edge: end - 10 }); labels.push(...months.filter((m) => { const s = Number(/start:([\d.]+)px/.exec(m)?.[1] ?? 0); return s < T - 40 || s > T + 52 * k; }), label(T + 6, by - 1.5, `<span class="t-small todayw b">${L('Today', 'اليوم')}</span>`, { w: 60 * k }));
  /* Each part is joined to its date by a line that leaves the axis, crosses in its own lane and comes down on the part's middle: parts and dates share one order, so no two cross. */
  const top = by + small() + 12; const drop = 46; const H = 60 * k; const B = top + drop; const boxes = cut(B, H);
  boxes.forEach((c, i) => { const m = names.find((x) => x.id === c.of); const lane = top + 8 + (c.mid < m.at ? i : parts.length - 1 - i) * 6; svg += path(`M${m.at} ${by + small() - 2}V${lane}H${c.mid}V${B}`, { line: missed(m, today) ? 'var(--late)' : 'var(--ink)', w: 1.5, join: 'round' }); labels.push(label(c.mid, B + H / 2, `<b class="t-title num"${c.done ? ' style="color:var(--paper)"' : ''}>${percent(c.share)}</b>`, { w: c.b, a: 'mid', mid: true, cls: c.done ? 'clear' : '' })); });
  const foot = boxes.map((c) => [c, `<span class="t-note mute bal" style="display:block">${c.name}</span>`, Math.max(c.b - 8, 100 * k)]); foot.forEach(([c, words, own]) => labels.push(label(Math.min(w - own / 2, Math.max(own / 2, c.mid)), B + H + 8, words, { w: own, a: 'mid' })));
  return frame({ w, h: B + H + 8 + Math.max(...foot.map(([, words, own]) => heightOf(words, own))), svg, over, labels, alt: parts.map((p) => `${bare(p.name)} ${p.share}%`).join(L(', ', '، ')) });
}
