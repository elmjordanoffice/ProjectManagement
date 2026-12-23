/**
 * The Schedule's drawing: every task a row, its name in a pane that stays, its days on one scale that runs from the reading side. A bar is what the house style says it is: solid has
 * happened, on the days it happened; an outline is planned; red is days lost. The words a row needs stand at its bar's end: how late it is, when it should have started, who has it.
 * `mode` is the plan as it was written (`plan`), the same work with everything unfinished starting today (`now`: each bar leaves its old place as dots), or that work once it has
 * been moved (`moved`: the new dates are the plan's own).
 */
import { env, L, day, iso, between, shortDate, daysOf, days, isOff, month, typed, percent } from '../lib/env.mjs';
import { widthOf, linesOf } from '../lib/measure.mjs';
import { icon } from '../lib/html.mjs';
import { path, rect, label, scale, vline } from '../draw/frame.mjs';
import { bar, diamond, milestone } from '../draw/marks.mjs';
import { TODAY, GOLIVE } from '../lib/project.mjs';
import { TASKS, LINKS } from './schedule.mjs';
import { names } from './people.mjs';
import { lateSaid, because, ownDue } from './state.mjs';

export const byRow = Object.fromEntries(TASKS.map((t) => [t.n, t]));
export const phaseOf = (t) => TASKS.find((p) => p.kind === 'phase' && t.wbs.startsWith(`${p.wbs}.`));
export const inPhase = (p) => TASKS.filter((t) => t.wbs.startsWith(`${p.wbs}.`));
export const work = TASKS.filter((t) => t.kind !== 'phase');
export const lateNow = work.filter((t) => t.late); export const behind = work.filter((t) => t.behind); export const promised = work.filter((t) => t.due); export const moved = work.filter((t) => t.now);
const NOW = day(TODAY);
export { lateSaid };
/** How many calendar days past its contract date a row lands. Where the contract holds two dates, both. */
export const pastDue = (t, on) => [t.due[0], t.due[2]].filter(Boolean).map((d) => between(d, on));
export const pastSaid = (t, on, masculine) => { const [a, b] = pastDue(t, on); if (a <= 0) return ''; return b === undefined ? lateSaid(a, masculine) : L(`${b} or ${days(a)} late`, `${masculine ? 'متأخر' : 'متأخرة'} ${b} أو ${daysOf(a)}`); };
/** The contract's date of a row, both of them where it holds two. */
export const dueSaid = (t) => (t.due[2] ? L(`${Number(t.due[0].slice(8))} or ${shortDate(t.due[2])}`, `${Number(t.due[0].slice(8))} أو ${shortDate(t.due[2])}`) : shortDate(t.due[0]));
/** The date a row owes: the contract's, or its own where the plan passes it. */
export const owes = (t) => (t.due ? dueSaid(t) : ownDue(t) ? shortDate(t.on) : '');
/** The days a row really has: from the day it began, and to the day it ended once it is done. */
export const realDays = (t) => (t.kind === 'phase' ? (inPhase(t).every((c) => c.done === 100) ? [inPhase(t).map((c) => c.began).sort()[0], inPhase(t).map((c) => c.ended).sort().at(-1)] : [t.from, t.to]) : [t.began ?? t.from, t.ended ?? t.to]);

const DOTS = { line: 'var(--planned)', w: 1.5, dash: '1.5 3' };
/** A planned length is an outline; what decides the end of the project has a heavier one. Under 14 wide a bar is 6 high, so it never reads as a ring. */
const outline = (a, b, y, { w = 1.5, tone = 'var(--ink)', h = 10 } = {}) => { const H = b - a < 14 ? 6 : h; return rect(a + w / 2, y - H / 2 + w / 2, Math.max(b - a - w, 1), H - w, (H - w) / 2, { line: tone, w }); };
const solid = (a, b, y, h = 10, tone) => bar(a, b, y, { h: b - a < 14 ? 6 : h, ...(tone ? { tone } : {}) });
/**
 * One row's marks on a scale `X`, at the height `y`. `under` may be covered by words (the dots from an old place), `over` never is. `from` and `to` are how far the marks reach, and
 * `link` is where the lines between tasks leave and arrive. The desktop's rows and a phone's lanes are both drawn by it.
 */
export function marksOf(t, X, y, { mode = 'plan', path: crit, reach = 9 } = {}) {
  const t0 = X.at(NOW); const half = X.per / 2; const at = (d) => X.at(day(d)); const [o1, o2] = [at(t.from), at(t.to) + X.per]; const next = mode !== 'plan' && t.now; const [x1, x2] = next ? [at(t.now[0]), at(t.now[1]) + X.per] : [o1, o2]; const old = mode === 'now' && next;
  const heavy = crit && t.crit ? 2.25 : 1.5; let under = ''; let over = ''; const ends = [x1, x2]; const trace = (a, b) => { if (b - a > 3) under += path(`M${a.toFixed(1)} ${y}H${b.toFixed(1)}`, DOTS); };
  const tick = (q, r) => { over += path(`M${q.toFixed(1)} ${y - r}V${y + r}`, { line: 'var(--ink)', w: 1.75, cap: 'round' }); ends.push(q - 1, q + 1); };
  if (t.kind === 'phase') {
    const over2 = inPhase(t).every((c) => c.done === 100); const [a, b] = over2 ? realDays(t).map((d, i) => at(d) + (i ? X.per : 0)) : [x1, x2];
    if (old && o1 < x1 - 2) trace(o1, x1);
    over += path(`M${(a + 1).toFixed(1)} ${(y + 5).toFixed(1)}V${y.toFixed(1)}H${(b - 1).toFixed(1)}V${(y + 5).toFixed(1)}`, { line: over2 ? 'var(--ink)' : 'var(--planned)', w: 2, join: 'round' });
    return { under, over, from: a, to: b, link: { x1: a, x2: b, y } };
  }
  if (t.kind === 'milestone') {
    const x = at(t.done === 100 ? t.ended : next ? t.now[1] : t.to) + half; const o = at(t.to) + half; ends.length = 0; ends.push(x - 7, x + 7);
    if (t.done === 100 && t.ended !== t.to) { over += path(diamond(o, y, 5), { line: 'var(--planned)', w: 1.25 }); ends.push(o - 6); }
    if (old) { trace(o + 7, x - 9); over += milestone('was', o, y, 5); ends.push(o - 6); }
    if (t.due) { if (mode === 'plan' && t.late) { over += path(`M${(at(t.due[0]) + half).toFixed(1)} ${y}H${t0.toFixed(1)}`, { line: 'var(--late)', w: 4 }); ends.push(t0); } for (const d of [t.due[0], t.due[2]].filter(Boolean)) tick(at(d) + half, reach); }
    over += milestone(t.done === 100 ? 'done' : old ? (t.due && pastDue(t, t.now[1])[0] > 0 ? 'late' : 'forecast') : 'open', x, y, 6);
    return { under, over, from: Math.min(...ends), to: Math.max(...ends), link: { x1: x - 7, x2: x + 7, y, stone: true } };
  }
  /* Finished work stands on the days it took, with the days it was planned for as a thin line behind. */
  if (t.done === 100) { const [a, b] = [at(t.began), at(t.ended) + X.per]; if (t.began !== t.from || t.ended !== t.to) over += outline(o1, o2, y, { w: 1.25, tone: 'var(--planned)' }); over += solid(a, b, y); return { under, over, from: Math.min(a, o1), to: Math.max(b, o2), link: { x1: a, x2: b, y } }; }
  if (t.done) {
    const a = at(t.began); const b = a + ((o2 - o1) * t.done) / 100;
    if (next) { over += solid(a, b, y); trace(b + 3, t0 - 1); over += outline(t0, x2, y, { w: heavy }); ends[0] = a; } else { over += outline(o1, o2, y, { w: 1.25, tone: 'var(--planned)' }) + solid(a, b, y); if (t.late) { over += bar(Math.max(o2, b) + 1.5, t0 - 1, y, { tone: 'var(--late)', h: 10 }); ends.push(t0); } }
  } else {
    if (old) { trace(o1, x1 - 2); ends.push(o1); }
    over += outline(x1, x2, y, { w: heavy });
    if (mode === 'plan' && t.late) { over += bar(o2 + 1.5, t0 - 1, y, { tone: 'var(--late)', h: 10 }); ends.push(t0); }
  }
  /* The contract's date stands taller than a date the row owes only to the plan. */
  if (t.due) for (const d of [t.due[0], t.due[2]].filter(Boolean)) tick(at(d) + half, reach); else if (ownDue(t)) tick(at(t.on) + half, reach - 3);
  return { under, over, from: Math.min(...ends), to: Math.max(...ends), link: { x1: mode === 'plan' ? o1 : x1, x2, y } };
}

/** What a bar's end can say, from the whole of it down to the least: the state in its own ink, how much is done, and who has it, by name, then by first name, then not at all. */
function sayings(t, mode, people) {
  if (t.kind === 'phase') return [];
  const comma = L(', ', '، '); let state = ''; let brief = ''; const next = mode !== 'plan' && t.now;
  if (next && t.due) { const p = pastSaid(t, t.now[1]); state = `<b class="b">${shortDate(t.now[1])}</b>${p ? `${comma}<b class="b latew">${p}</b>` : ''}`; } else if (next && ownDue(t)) { state = `<b class="b">${shortDate(t.now[1])}</b>${comma}<span class="m5">${L(`due ${owes(t)}`, `والاستحقاق ${owes(t)}`)}</span>`; brief = `<b class="b m5">${shortDate(t.now[1])}</b>`; } else if (t.late && mode !== 'now') state = `<b class="b latew">${lateSaid(t.late)}</b>${because(t) ? `<span class="mute">${comma}${because(t)}</span>` : ''}`;
  else if (t.behind && mode === 'plan') { const due = ownDue(t) ? `${comma}${L(`due ${owes(t)}`, `والاستحقاق ${owes(t)}`)}` : ''; state = `<span class="m5">${L(`Should have started ${shortDate(t.from)}`, `كان بدؤها مقررًا في ${shortDate(t.from)}`)}${due}</span>`; brief = `<span class="m5">${L('Not started', 'لم تبدأ')}${due}</span>`; } else if (t.due && t.done < 100) { state = `<span class="m5">${shortDate(t.to)}${comma}${L(`due ${dueSaid(t)}`, `والاستحقاق ${dueSaid(t)}`)}</span>`; brief = `<span class="m5">${L(`due ${dueSaid(t)}`, `الاستحقاق ${dueSaid(t)}`)}</span>`; }
  const share = t.late && t.done && mode === 'plan' ? `<span class="mute">${L(`${percent(t.done)} done`, `اكتمل ${percent(t.done)}`)}</span>` : ''; const own = (short) => (people && t.people.length ? `<span class="mute">${names(t.people, short)}</span>` : '');
  const join = (...parts) => parts.filter(Boolean).join('<span class="mute"> · </span>'); const all = [join(state, share, own(false)), join(state, share, own(true)), join(state, own(true)), join(state, share), state, join(brief, own(true)), brief];
  return [...new Set(all.filter(Boolean))];
}
/** What waits for what. The line leaves the first bar's end from below, runs between two rows and comes down on the second, so it never runs through a word and never doubles back over a bar. */
const arrow = (x, y, down, tone, w) => path(`M${(x - 3.5).toFixed(1)} ${(y - down * 4).toFixed(1)}L${x.toFixed(1)} ${y.toFixed(1)}L${(x + 3.5).toFixed(1)} ${(y - down * 4).toFixed(1)}`, { line: tone, w, join: 'round', cap: 'round' });
const landOn = (b, down) => b.y - down * (b.stone ? 10 : 8); const door = (m, end) => (m.stone ? m.x1 + 7 : end ? m.x2 - 6 : m.x1 + 6);
const elbow = (a, b, type, tone, h, w) => {
  const down = b.y > a.y ? 1 : -1; const x0 = door(a, type[0] === 'F'); const x1 = door(b, type[1] === 'F'); const edge = b.y - down * (h / 2); const land = landOn(b, down);
  return path(`M${x0.toFixed(1)} ${(a.y + down * (a.stone ? 8 : 6)).toFixed(1)}${Math.abs(x0 - x1) < 1 ? '' : `V${edge.toFixed(1)}H${x1.toFixed(1)}`}V${land.toFixed(1)}`, { line: tone, w, join: 'round' }) + arrow(x1, land, down, tone, w);
};
export const RANGE = ['2027-01-03', '2027-12-05'];
/** The pane is as wide as the longest name it holds, so on a desktop no task's name is cut. */
export const paneFor = (rows, { pick = true, most = 420 } = {}) => Math.min(most, Math.ceil(Math.max(...rows.filter((t) => t.kind !== 'phase').map((t) => widthOf(t.name, { size: 14, weight: 500 }) + (t.talk ? 38 : 0))) + (pick ? 28 : 0) + 18));

/**
 * `rows` are the tasks shown, in order. `chosen` rows are lit and their links drawn; `path` keeps what decides the end and lets the other bars stand back. `zoom` is points to a day, or
 * nothing for the whole project. `above` are tasks that stand over the drawing: their links come in from its top edge.
 */
export function gantt({ rows, room, pane, H, mode = 'plan', path: crit, chosen = [], folded = [], zoom, people = true, links, pick = true, above = [] }) {
  const k = env.scale; const h = H * k; const head = 48 * k; const [from, to] = RANGE.map(day); const chart = Math.max(room - pane, zoom ? zoom * (to - from) : 0); const X = scale(from, to, 0, chart); const total = rows.length * h;
  const labels = []; let under = ''; const at = {}; const t0 = X.at(NOW); const c0 = X.at(day(GOLIVE.due) + 1);
  /* Months: a hairline each, and in weeks a fainter one each Sunday. */
  const heads = []; const d = new Date(`${RANGE[0].slice(0, 7)}-01T00:00Z`); const M = [];
  for (;;) { d.setUTCMonth(d.getUTCMonth() + 1); const n = day(d.toISOString().slice(0, 10)); if (n > to) break; M.push([n, d.getUTCMonth()]); }
  if (mode === 'now') under += rect(c0, 0, chart - c0, total, 0, { fill: 'var(--quiet)' });
  if (zoom >= 9) for (let n = from; n < to; n++) if (new Date(n * 864e5).getUTCDay() === 0) under += vline(X.at(n), 0, total, { line: 'var(--hair)', w: 0.5 });
  [[from, new Date(from * 864e5).getUTCMonth()], ...M].forEach(([n, m], i, all) => { const x = X.at(n); const next = i + 1 < all.length ? X.at(all[i + 1][0]) : chart; const name = `<span class="t-small mute nb">${month(m)}</span>`; const fits = next - x > widthOf(month(m), { size: 13 }) + (i ? 8 : 2); if (i) under += vline(x, 0, total, { line: 'var(--hair)', w: 1 }); if (fits) heads.push(label(x + (i ? 5 : 0), head - 21 * k, name, { w: Math.min(next - x - (i ? 5 : 0) + 2, 60 * k), silent: true })); });
  if (zoom >= 9) { heads.length = 0; for (let n = from; n < to; n++) { const u = new Date(n * 864e5); if (u.getUTCDay() === 0) heads.push(label(X.at(n) + 5, head - 21 * k, `<span class="t-small mute nb">${u.getUTCDate() <= 7 ? shortDate(iso(n)) : u.getUTCDate()}</span>`, { w: 66 * k, silent: true })); } }
  /* The contract's day and today lie over the words' ground, so nothing on the page rubs them out. The marks come after them. */
  let over = vline(c0, 0, total, { line: 'var(--ink)', w: 1.5 }) + vline(t0, 0, total, { line: 'var(--today)', w: 2 });
  const inHead = (x, html, w) => heads.push(label(x > chart - w / 2 ? chart : x < w / 2 ? 0 : x, 5 * k, html, { w, a: x > chart - w / 2 ? 'end' : x < w / 2 ? 'start' : 'mid' }));
  inHead(t0, `<span class="t-small todayw b">${L('Today', 'اليوم')}</span>`, 60 * k);
  const said = L(`${shortDate(GOLIVE.due)} in the contract`, `${shortDate(GOLIVE.due)} في العقد`); inHead(c0, `<span class="t-small b nb">${said}</span>`, widthOf(said, { size: 13, weight: 600 }) + 14);

  rows.forEach((t, i) => {
    const y = i * h + h / 2; const dim = crit && !t.crit && t.kind !== 'phase'; const m = marksOf(t, X, y, { mode, path: crit }); at[t.n] = m.link; const veil = (s) => (dim && s ? `<g opacity=".3">${s}</g>` : s); under += veil(m.under); over += veil(m.over);
    /* The words stand after the marks. Where they would cross the contract's day, today or the window's edge they go before the marks; then the owner's name shortens and goes. */
    const all = sayings(t, mode, people); if (!all.length) return; const wide = (html) => widthOf(html, { size: 13, weight: 600 }) + 6; const clear = (a, b) => a >= 0 && b <= chart && ![c0, t0].some((q) => a - 6 < q && b + 5 > q);
    /* A tall row has room for two lines. A state is never left out: at worst it crosses a line, on a ground of its own. */
    const tall = h >= 44 * k; const pair = (html) => { const words = html.replace(/<[^>]+>/g, '').split(' '); const least = Math.max(...words.map((x) => widthOf(x, { size: 13, weight: 600 }))); return [Math.max(least, widthOf(html, { size: 13, weight: 600 }) * 0.58) + 8, least + 5, least + 2].filter((w) => linesOf(html, w - 1, { size: 13, weight: 600 }) <= 2); };
    const spots = (w) => { const a = m.to + 9; const b = m.from - 9; return clear(a, a + w) ? [a, 'start'] : clear(b - w, b) ? [b, 'end'] : null; }; let put;
    for (const html of all) { const state = /m5|latew/.test(html); let w = wide(html); let at2 = spots(w); if (at2) { put = [html, at2[0], w, at2[1]]; break; } if (tall && state && (w = pair(html).find(spots))) { at2 = spots(w); put = [html, at2[0], w, at2[1], true]; break; } }
    if (!put && all.some((html) => /m5|latew/.test(html))) { const html = all.filter((x) => /m5|latew/.test(x)).at(-1); const w = wide(html); put = m.to + 9 + w <= chart ? [html, m.to + 9, w, 'start'] : [html, m.from - 9, w, 'end']; }
    if (!put) return; const [html, s, w, a, two] = put; const near = a === 'end' ? s - w : s; const ground = chosen.includes(t.n) ? 'var(--fill)' : mode === 'now' && near > c0 ? 'var(--quiet)' : '';
    labels.push(label(s, y, `<span class="gp${two ? ' two0' : ''}"${ground ? ` style="background:${ground}"` : ''}><span class="t-small${two ? '' : ' nb'}">${html}</span></span>`, { w: w + 2, a, mid: true }));
  });
  const shown = LINKS.filter(([a, b]) => at[a] && at[b] && (links || (crit && byRow[a].crit && byRow[b].crit) || chosen.includes(a) || chosen.includes(b))); const lit = crit || chosen.length; const tone = lit ? 'var(--ink)' : 'var(--planned)'; const heavy = crit ? 2 : 1.5;
  const incoming = LINKS.filter(([a, b]) => above.includes(a) && at[b]).filter(([, b], i, all) => all.findIndex((x) => x[1] === b) === i).map(([, b]) => path(`M${door(at[b])} 0V${landOn(at[b], 1).toFixed(1)}`, { line: 'var(--planned)', w: 1.5 }) + arrow(door(at[b]), landOn(at[b], 1), 1, 'var(--planned)', 1.5)).join('');
  const strings = shown.map(([a, b, type]) => elbow(at[a], at[b], type, tone, h, heavy)).join('') + incoming;
  const svg = (inner, cls = '', alt) => `<svg class="${env.rtl ? 'turned ' : ''}${cls}" width="${chart}" height="${total}" viewBox="0 0 ${chart} ${total}"${alt ? ` role="img" aria-label="${alt}"` : ' aria-hidden="true"'}>${inner}</svg>`;
  const ends = mode === 'plan' ? '2027-09-26' : '2027-10-31'; const alt = mode === 'now' ? L(`The Schedule with everything unfinished starting today. Go-live lands on ${shortDate(GOLIVE.plan)}, past ${shortDate(GOLIVE.due)} in the contract.`, `الجدول الزمني وكل عمل غير منجز يبدأ اليوم. موعد التشغيل ${shortDate(GOLIVE.plan)}، بعد ${shortDate(GOLIVE.due)} في العقد.`) : L(`The Schedule as planned, from ${shortDate('2027-01-10')} to ${shortDate(ends)}.`, `الجدول الزمني كما خُطط، من ${shortDate('2027-01-10')} إلى ${shortDate(ends)}.`);
  const name = (t) => {
    if (t.kind === 'phase') { const all = inPhase(t); const n = all.filter((c) => c.done === 100).length; const shut = folded.includes(t.n); return `<button class="g-fold" data-do="fold:${t.n}" data-key="fold:${t.n}" aria-expanded="${!shut}">${icon(shut ? 'CaretRightBold' : 'CaretDownBold', { size: 12, flip: shut })}<b class="t-note b">${typed(t.name)}</b></button><span class="t-small mute num nb">${n === all.length ? L('Done', 'مكتملة') : n ? L(`${n} of ${all.length} done`, `اكتمل ${n} من ${all.length}`) : ''}</span>`; }
    return `<button class="g-task t-note" data-do="open:${t.n}" data-key="open:${t.n}"><span class="two" data-lines="${H >= 44 || k > 1 ? 2 : 1}">${typed(t.name)}</span></button>${t.talk ? `<span class="g-talk t-small mute num" title="${L('Comments', 'التعليقات')}">${icon('ChatCircle', { size: 14 })}${t.talk}</span>` : ''}`;
  };
  return `<div class="gantt" style="--pane:${pane}px;--h:${h}px;--head:${head}px;width:${pane + chart}px"><div class="g-head"><div class="g-corner t-small mute">${L('Task', 'المهمة')}</div><div class="g-axis" style="width:${chart}px">${heads.join('')}</div></div>
    <div class="g-body" style="height:${total}px">${rows.map((t) => `<div class="g-row${t.kind === 'phase' ? ' ph' : ''}${chosen.includes(t.n) ? ' on' : ''}${crit && !t.crit && t.kind !== 'phase' ? ' faint' : ''}" data-row="${t.n}"><div class="g-name">${t.kind === 'phase' || !pick ? '' : `<button class="g-tick" role="checkbox" aria-checked="${chosen.includes(t.n)}" aria-label="${L(`Choose ${t.name}`, `اختيار ${t.name}`)}" data-do="choose:${t.n}" data-key="choose:${t.n}">${icon('CheckBold', { size: 12 })}</button>`}${name(t)}</div></div>`).join('')}
    <div class="g-chart" style="width:${chart}px;height:${total}px">${svg(under + strings, '', alt)}${labels.join('')}${svg(over, 'over')}</div></div></div>`;
}
export const openAt = (rows, zoom) => zoom && Math.max(0, zoom * (NOW - day(RANGE[0])) - 160);
export { isOff };
