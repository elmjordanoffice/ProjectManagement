/**
 * What a change does to dates, in three drawings on one grammar: a tick is the contract's date, a dotted mark is where the plan as it is lands, a dashed mark is where the change lands,
 * red once that is after its date. `overlap` is the change itself, two bars that slide over each other; `moves` one contract date; `lane` one option's go-live against the contract.
 */
import { env, L, typed, day, shortDate, date, month, percent } from '../lib/env.mjs';
import { path, hline, vline, rect, label, frame, scale } from '../draw/frame.mjs';
import { milestone } from '../draw/marks.mjs';
import { TODAY } from '../lib/project.mjs';

const T = day(TODAY); const first = (n) => { const d = new Date(n * 864e5); return Math.round(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + (d.getUTCDate() > 1 ? 1 : 0), 1) / 864e5); };
/** The first of every month between two days. */
export const months = (a, b) => { const out = []; for (let d = first(a); d < b; d = first(d + 2)) out.push(d); return out; };
const monthName = (d) => month(new Date(d * 864e5).getUTCMonth());
const arrow = (a, b, y, o) => { const way = b > a ? 1 : -1; return hline(a, b - way * 9, y, o) + path(`M${(b - way * 14).toFixed(1)} ${y - 4}l${way * 5} 4l${-way * 5} 4`, { ...o, dash: undefined, cap: 'round', join: 'round' }); };

/** The months a drawing this wide has room to name. A line is drawn only for a month that has its name. */
const named = (X, a, b, w) => { const step = X.at(day(a) + 30) - X.at(day(a)); return months(day(a), day(b)).filter((m, i) => (step > (env.rtl ? 54 : 34) * env.scale || i % 2 === 0) && X.at(m) < w - (env.rtl ? 50 : 32) * env.scale); };

/**
 * The first task's bar, solid for the days it has been worked on and an outline from today to its planned end, and the second task's bar under it, over the place it has in the plan. The handle stands on the
 * outline: at today the first task is as far as it is now, at the outline's end it is done, so the share it gives can only be one that is still to come.
 */
export const SPAN = ['2027-01-21', '2027-03-22']; const FROM = () => day(env.size === 'phone' ? '2027-02-26' : '2027-02-15'); const TO = day('2027-05-23');
export function overlap(w, { share, now, book, was }) {
  const k = env.scale; const X = scale(FROM(), TO, 0, w - 4); const t = X.at(T); const b = X.at(day(SPAN[1])); const p = t + ((b - t) * (share - now)) / (100 - now); const y1 = 58 * k; const y2 = y1 + 46 * k; const s = X.at(day(book[0])); const e = X.at(day(book[1]) + 1); const g = [X.at(day(was[0])), X.at(day(was[1]) + 1)]; const H = y2 + (k < 1.6 ? 48 : 12) * k; const top = 40 * k; const ms = months(FROM(), TO).filter((m) => X.at(m) < w - 26 * k);
  const svg = ms.map((m) => vline(X.at(m), top, H, { line: 'var(--hair)', w: 1 })).join('') + rect(g[0], y2 - 5, g[1] - g[0], 10, 5, { line: 'var(--planned)', w: 1.5, dash: '1.5 3.5' });
  const over = vline(t, 20 * k, H, { line: 'var(--today)', w: 2 }) + rect(t, y1 - 5, b - t, 10, 5, { line: 'var(--ink)', w: 1.75, fill: 'var(--paper)' }) + rect(0, y1 - 5.5, t, 11, 0, { fill: 'var(--ink)' }) + (p > t + 2 ? path(`M${p.toFixed(1)} ${y1}C${p.toFixed(1)} ${y1 + 32} ${(s + 6).toFixed(1)} ${y1 + 22} ${(s + 6).toFixed(1)} ${y2 - 5}`, { line: 'var(--ink)', w: 1.5 }) : '') + rect(s, y2 - 5.5, e - s, 11, 5.5, { line: 'var(--ink)', w: 1.75, fill: 'var(--paper)' });
  const range = (r) => `${shortDate(r[0])} ${L('to', 'إلى')} ${shortDate(r[1])}`; const wide = L(252, 272) * k; /* With text this large the words stand under the drawing instead. */ const said = k < 1.6; const x2 = Math.min(s + (s > t + 2 ? 0 : 8), w - wide);
  const labels = [label(t, 0, `<span class="t-small b todayw">${L('Today', 'اليوم')}</span>`, { w: 60 * k, a: 'mid', silent: true }), ...ms.map((m) => label(X.at(m) + 4, 20 * k, `<span class="t-small mute">${monthName(m)}</span>`, { w: 48 * k, silent: true, cls: 'clear' })),
    ...(!said ? [] : [label(b + 22, y1 - 18 * k, `<span class="t-small m5">${typed('UX design and clickable prototype')}</span><br><span class="t-small mute">${L(`${now}% done today`, `أُنجز منه ${percent(now)} حتى اليوم`)}</span>`, { w: Math.min(300 * k, w - b - 22) }),
    label(Math.max(0, x2), y2 + 9 * k, `<span class="t-small m5">${typed('Build appointment booking')}</span><br><span class="t-small nb">${range(book)}<span class="mute">${L(', was ', '، بدلًا من ')}${range(was)}</span></span>`, { w: Math.min(wide + 40, w - Math.max(0, x2)) })])];
  return { html: frame({ w, h: H, svg, over, labels, alt: L(`The build runs from ${date(book[0])} to ${date(book[1])}. In the plan as it is it runs from ${date(was[0])} to ${date(was[1])}.`, `يمتد البناء من ${date(book[0])} إلى ${date(book[1])}. وفي الخطة كما هي يمتد من ${date(was[0])} إلى ${date(was[1])}.`) }), at: [t, b], y: y1 };
}
/** One contract date. `ends` is the scale every row shares. */
export function moves(w, { due, now, was, ends, h = 50, head }) {
  const X = scale(day(ends[0]), day(ends[1]), 8, w - 8); const y = h / 2; const at = (d) => X.at(day(d)); const late = day(now) > day(due[0]); const out = [];
  const ms = named(X, ends[0], ends[1], w); let svg = ms.map((m) => vline(X.at(m), 0, h, { line: 'var(--hair)', w: 1 })).join('');
  if (head) { for (const m of ms) out.push(label(X.at(m) + 4, 0, `<span class="t-small mute">${monthName(m)}</span>`, { w: Math.min(48 * env.scale, w - X.at(m) - 4), silent: true, cls: 'clear' })); return frame({ w, h, svg: '', labels: out, alt: '' }); }
  svg += vline(X.at(T), 0, h, { line: 'var(--today)', w: 2 });
  /* A landing on the contract's own day covers its tick: the diamond stands alone, in ink. */
  const over = due.filter((d) => d !== now).map((d) => vline(at(d), y - 10, y + 10, { line: 'var(--ink)', w: 2 })).join('') + (was && was !== now ? arrow(at(was) + (at(now) < at(was) ? -8 : 8), at(now), y, { line: 'var(--planned)', w: 1.5 }) + milestone('was', at(was), y, 5) : '') + milestone(late ? 'late' : 'forecast', at(now), y, 6.5);
  return frame({ w, h, svg, over, labels: out, alt: '' });
}
/** One option: go-live if the rest goes to plan, and at the pace so far, with the contract's line down through every lane. */
export const RACE = ['2027-08-14', '2027-12-30'];
export function lane(w, { live, was, h = 84, head, said }) {
  const X = scale(day(RACE[0]), day(RACE[1]), 0, w - 30); const c = X.at(day('2027-08-31')); const small = env.size !== 'desktop'; const ms = months(day(RACE[0]), day(RACE[1])).filter((m) => X.at(m) > c + 12 && X.at(m) < w - 26 * env.scale);
  if (head) return frame({ w, h, svg: '', labels: [label(c - 4, 0, `<b class="t-small b">${L('31 Aug in the contract', '31 أغسطس في العقد')}</b>`, { w: Math.min(190 * env.scale, w - c + 4), silent: true }), ...ms.map((m) => label(X.at(m) + 4, 20 * env.scale, `<span class="t-small mute">${monthName(m)}</span>`, { w: Math.min(40 * env.scale, w - X.at(m) - 4), silent: true }))], alt: '' });
  const y = said ? 26 : h / 2 - 11; const [p, q] = live.map((d) => X.at(day(d))); const met = live[0] <= '2027-08-31'; const moved = was && was[0] !== live[0];
  const svg = ms.map((m) => vline(X.at(m), 0, h, { line: 'var(--hair)', w: 1 })).join('') + hline(p, q, y, { line: 'var(--late)', w: 2.5, dash: '6 5' });
  const over = vline(c, 0, h, { line: 'var(--ink)', w: 2 }) + (moved ? was.map((d) => milestone('was', X.at(day(d)), y, 5)).join('') : '') + milestone(met ? 'forecast' : 'late', p, y, 7) + milestone('late', q, y, 7);
  const near = small ? 66 : 74; const words = (d, basis, x, end) => label(Math.min(x, w - 40), y + 12, `<b class="t-small b${d > '2027-08-31' ? ' latew' : ''}">${shortDate(d)}</b>${said ? `<span class="t-small mute"> ${basis}</span>` : ''}`, { w: said ? 200 : near, a: end ? 'end' : met && !end ? 'start' : 'mid' });
  const labels = said ? [label(p, y + 12, `<b class="t-small b latew">${shortDate(live[0])}</b><br><span class="t-small mute">${small ? L('if the rest<br>goes to plan', 'إن سار الباقي<br>حسب الخطة') : L('if the rest goes to plan', 'إن سار الباقي حسب الخطة')}</span>`, { w: small ? 104 : 170, a: 'mid' }), label(q, y + 12, `<b class="t-small b latew">${shortDate(live[1])}</b><br><span class="t-small mute">${small ? L('at the pace<br>so far', 'بالوتيرة<br>الحالية') : L('at the pace so far', 'بالوتيرة الحالية')}</span>`, { w: small ? 92 : 130, a: 'mid' })] : [met ? label(p + 6, y + 12, `<b class="t-small b">${shortDate(live[0])}</b>`, { w: near }) : words(live[0], '', p), words(live[1], '', q)];
  return frame({ w, h, svg, over, labels, alt: L(`Go-live ${date(live[0])} if the rest goes to plan, ${date(live[1])} at the pace so far`, `التشغيل ${date(live[0])} إن سار الباقي حسب الخطة، و${date(live[1])} بالوتيرة الحالية`) });
}
