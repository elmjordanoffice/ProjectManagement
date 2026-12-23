/** Spans of days on one honest scale: work that moves, and one wait against another. */
import { forms, marks, most as limit } from '../tokens.mjs';
import { L, day, iso, month, env, date, count } from '../lib/env.mjs';
import { widthOf, linesOf, heightOf } from '../lib/measure.mjs';
import { frame, label, scale, vline, path } from './frame.mjs';
import { bar, ticks, milestone } from './marks.mjs';

/** A line of the two smallest styles, as tall as the reader's text makes it. */
export const small = () => (env.rtl ? 21 : 18) * env.scale;
export const note = () => (env.rtl ? 23 : 20) * env.scale;

/** The first of each month inside a span, its own first day included. */
export const months = (from, to) => { const out = []; const d = new Date(`${iso(from).slice(0, 8)}01T00:00Z`); if (iso(from).endsWith('-01')) d.setUTCMonth(d.getUTCMonth() - 1); for (;;) { d.setUTCMonth(d.getUTCMonth() + 1); const n = day(d.toISOString().slice(0, 10)); if (n >= to) return out; out.push([n, month(d.getUTCMonth())]); } };
/**
 * The axis: a strip at `y`, one line of small words tall. Every month has a tick, and its name stands beside the tick when all of
 * them have room; else every second one is marked and named, or every third, always evenly. `lines` is the height
 * month lines start from, and only a drawing whose words stand in columns of their own may ask for them: a line never runs through a word.
 * The months are for the eye. A screen reader is given each landing's own date, so the axis is silent.
 */
export const axis = (X, from, to, y, labels, { edge = Infinity, lines } = {}) => {
  const all = months(from, to).map(([n, name]) => [X.at(n), name, widthOf(name, { size: 13 })]); let svg = '';
  const fits = (each) => all.every(([x, , w], i) => i % each || i + each >= all.length || x + 5 + w + 8 <= all[i + each][0]); const each = [1, 2, 3, 4].find(fits) ?? 6;
  all.forEach(([x, name, w], i) => {
    if (i % each || x + 5 + w > edge) return; svg += vline(x, y + 3, y + 15 * env.scale, { line: 'var(--planned)', w: 1 });
    if (lines !== undefined) svg += vline(x, lines, y + 3, { line: 'var(--hair)', w: 1 });
    labels.push(label(x + 5, y, `<span class="t-small mute nb" style="display:block">${name}</span>`, { w: w + 6, silent: true }));
  });
  return svg;
};
/** Today: a blue line with its word at its head. The line stops short of the axis, so it never crosses a month's name. */
export const todayLine = (x, top, bottom, labels, { a = 'mid', at = top - small() - 2, by = 0 } = {}) => { labels.push(label(x - by, at, `<span class="t-small todayw b">${L('Today', 'اليوم')}</span>`, { w: 60 * env.scale, a })); return vline(x, top, bottom, { line: 'var(--today)', w: 2, cap: 'round' }); };

/** On a phone the names stand across the whole width, so a line down the drawing would be cut at every row. Today is a tick at the head, under its word, and one at the axis. */
export const todayTicks = (x, top, base, labels) => todayLine(x, top - 6, top + 2, labels, { a: x < 24 ? 'start' : 'mid', by: x < 24 ? 1 : 0 }) + vline(x, base - 5, base + 15 * env.scale, { line: 'var(--today)', w: 2, cap: 'round' });
/**
 * What a drawing with a row a task shows: every row up to the cap; past it, those that move go-live (`drives`) before the rest, in their own order, and how many are left
 * for the list. The line that says so stands in the last row's place and opens the list.
 */
export const few = (rows, phone) => { if (rows.length <= limit.rows) return [rows, 0]; const n = phone ? limit.phoneRows : limit.rows; const kept = [...rows.filter((r) => r.drives), ...rows.filter((r) => !r.drives)].slice(0, n); return [rows.filter((r) => kept.includes(r)), rows.length - n]; };
export const moreRows = (n, list) => `<button class="act sm" data-do="list:${list}" data-key="list:${list}:more" aria-label="${moreSaid(n)}${L(', show as a list', '، عرضها كقائمة')}">${moreSaid(n)}</button>`;
const moreSaid = (n) => count(n, [L('more task', ''), L('more tasks', '')], ['مهمة أخرى', 'مهمتان أخريان', 'مهام أخرى', 'مهمة أخرى', 'مهمة أخرى']);
/**
 * Work that moves: each row's old place as a trace and its new place as an outline (planned), on one axis with today.
 * `rows` are [name, from, to, newFrom, newTo]; `p` runs from 0 (as it is) to 1 (moved). The name stands in a column of its
 * own where there is room for one, and over its own bar on a phone: a row never stands without its name. The marks lie above
 * the names' patches, so nothing takes an edge off a bar.
 */
export function moves(w, { rows: all, today, from, to, p = 1, list = 'moves' }) {
  const k = env.scale; const names = w / k >= forms.moves[0]; const [rows, rest] = few(all, !names); const nameW = names ? Math.min(310 * k, w * 0.5) : 0; const lh = names ? 20 * k : 17 * k; const rowH = names ? Math.max(30, lh + 10) : lh + 18; const top = small() + 8;
  /* On a phone a name stands nearer to its own bar than to the one above it: a third of the way. */
  const more = rest ? Math.max(36, lh + 12) : 0; const X = scale(day(from), day(to), nameW + (names ? 16 : 2), w - 8); const base = top + rows.length * rowH + more + 4; const labels = []; const t = X.at(day(today));
  let svg = axis(X, day(from), day(to), base, labels, { edge: w, lines: names ? top : undefined }); let over = ''; const mid = (i) => top + i * rowH + (names ? rowH / 2 : lh + 6);
  rows.forEach(([name, a, b, c, d], i) => {
    const y = mid(i); const [x1, x2, x3, x4] = [a, iso(day(b) + 1), c, iso(day(d) + 1)].map((s) => X.at(day(s))); const m = (u, v) => u + (v - u) * p; const words = `<span class="${names ? 't-note' : 't-small'} two" data-lines="1" style="line-height:${lh}px"><bdi lang="en">${name}</bdi></span>`;
    labels.push(names ? label(0, y, words, { w: nameW, mid: true, tag: `data-row="${i}"` }) : label(0, y - lh - 6, words, { w }));
    if (a === b) { if (p) over += path(`M${x1 + 7} ${y}H${m(x1, x3)}`, { line: 'var(--planned)', w: 1.5, dash: '1.5 3' }) + milestone('was', x1, y, 5); over += milestone('open', m(x1, x3), y, 5.5, `data-row="${i}"`); return; }
    if (p) over += path(`M${x1} ${y}H${Math.min(x2, m(x1, x3))}`, { line: 'var(--planned)', w: 1.5, dash: '1.5 3', cap: 'butt' });
    over += `<g data-row="${i}">${bar(m(x1, x3), m(x2, x4), y, { kind: 'plan', h: 9 })}</g>`;
  });
  if (rest) labels.push(label(0, top + rows.length * rowH + more / 2, moreRows(rest, list), { w: nameW || w, mid: true }));
  svg += names ? todayLine(t, top - 4, base - 4, labels) : todayTicks(t, top, base, labels);
  return frame({ w, h: base + small(), svg, over, labels, alt: L(`${all.length} tasks are still planned before today. Moved, they start today or later`, `${all.length} مهام ما زالت مخططة قبل اليوم، وبعد النقل تبدأ اليوم أو بعده`) });
}

/** Two waits, one above the other, at one scale: the days left, and what it took last time, each with its source after its words. Ticks while they can be counted, a bar past that. */
export function waits(w, { items }) {
  const most = Math.max(...items.map((i) => i.days)); const per = Math.min(marks.tick.pitch * 1.2, (w - 2) / most); const labels = []; let svg = ''; let y = 0;
  for (const it of items) {
    const words = `<span class="t-note" style="display:block">${it.words}</span>`; labels.push(label(0, y, words, { w })); y += heightOf(words, w) + 6;
    if (it.days <= marks.tick.most) svg += ticks(day(it.from), it.days, 0, y + 14, { pitch: per, kind: 'plan', tone: 'var(--ink)' }).replace('var(--planned)', 'var(--ink)');
    else svg += waited(0, it.days * per, y + 7);
    y += 14 + 14;
  }
  return frame({ w, h: y - 10, svg, labels });
}
/** A wait that was lived through, too long to count: one grey bar. The same mark wherever the wait is drawn. */
export const waited = (a, b, y) => bar(a, b, y, { kind: 'past', tone: 'var(--planned)', h: marks.bar.thick });

/** Days to a date: a tick a day from today with its number under it, days off lowest, and the dates that matter with their names. The days share the whole width. */
export function countdown(w, { today, until, marksAt }) {
  const k = env.scale; const n = day(until) - day(today); const labels = []; const phone = w / k < forms.countdown[0]; const last = (phone ? 62 : 90) * k; const pitch = (w - last) / n; const y = note() + 14 + 44; let svg = ''; const each = Math.ceil((widthOf('30', { size: 13 }) + 7) / pitch);
  for (let i = 1; i <= n; i++) { const s = iso(day(today) + i); const mark = marksAt.find((m) => m.date === s); if (!mark) svg += ticks(day(today) + i, 1, i * pitch, y, { kind: 'plan', off: true }); if (i % each === 0 || mark) labels.push(label(i * pitch + 1, y + 7, `<span class="t-small mute num">${Number(s.slice(8))}</span>`, { w: 30 * k, a: 'mid', silent: true })); }
  svg += path(`M1 ${y - 40}V${y}`, { line: 'var(--today)', w: 2.5, cap: 'round' }); labels.push(label(0, 0, `<span class="t-note b todayw">${L('Today', 'اليوم')}</span>`, { w: 80 * k }));
  /* Two marks close together share the room between them, so neither one's words lie on the other's. */
  const xs = marksAt.map((m) => (day(m.date) - day(today)) * pitch + 1); const wide = Math.min((phone ? 122 : 270) * k, ...xs.slice(1).map((x, i) => x - xs[i] - 6));
  marksAt.forEach((m) => { const x = (day(m.date) - day(today)) * pitch + 1; const own = Math.min(wide, widthOf(m.words) + 12); svg += vline(x, y - 24, y, { line: 'var(--planned)', w: 1 }) + milestone(m.state ?? 'open', x, y - 33, 7.5); labels.push(label(x, 0, `<b class="t-note b nb">${date(m.date, phone)}</b>`, { w: 110 * k, a: 'mid' }), label(Math.min(x, w - own / 2), y + 9 + small(), `<span class="t-note mute bal" style="display:block">${m.words}</span>`, { w: own, a: 'mid' })); });
  const lines = Math.max(...marksAt.map((m) => linesOf(m.words, wide)));
  return frame({ w, h: y + 11 + small() + lines * note(), svg, labels });
}
