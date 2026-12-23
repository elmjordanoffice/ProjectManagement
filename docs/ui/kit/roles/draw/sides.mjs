/**
 * Two sides: what each side owes the other, on one line of time. Theirs stands above the line, ours below it, each at its date, with the words Plan uses for a date: the day first,
 * then the name, on one line. Solid is done, an outline is a promise, met or not; a promise that wasn't met has its stem and its words in red. What only waits for the
 * other side is amber and says so before it says it is late. On a tablet the line stands up with a side on each hand; on a phone the two sides share one edge.
 */
import { L, env, day, date, between, days, daysOf } from '../../lib/env.mjs';
import { linesOf, widthOf, heightOf } from '../../lib/measure.mjs';
import { frame, label, scale, vline, hline } from '../../draw/frame.mjs';
import { milestone, stones } from '../../draw/marks.mjs';
import { axis, small, note } from '../../draw/bars.mjs';
import { TODAY } from '../../lib/project.mjs';
import { either, promised } from './shared.mjs';
import { stairs } from './stairs.mjs';

const lateBy = (n) => L(`${days(n)} late`, `متأخر ${daysOf(n)}`);
const missed = (r, today) => !r.done && !r.waits && r.due < today;
const waiting = (r) => `<span class="st2">${stones(['risk'])}<span class="riskw m5">${r.waits}</span></span>`;
/** What stands beside a date: that it is done, how late it is, or what it waits for. A date still to come needs nothing more. */
const how = (r, today) => (r.done ? `<span class="mute">${L('done', 'أُنجز')}</span>` : r.waits ? waiting(r) : missed(r, today) ? `<b class="b latew nb">${lateBy(between(r.due, today))}</b>` : '');
const when = (r, today, sep = ' · ') => { const h = how(r, today); return `<span class="nb${missed(r, today) || r.waits ? '' : ' mute'}">${either(r.due, r.open, true)}</span>${h ? (r.waits ? ` ${h}` : `${sep}${h}`) : ''}`; };

/** Past eleven, a line of dates is a list. It keeps what is late and the next six, and the rest are one press away. */
const shown = (all, today) => { if (all.length <= 11) return [all, 0]; const kept = new Set([...all.filter((r) => !r.done && r.due < today).slice(0, 4), ...all.filter((r) => !r.done && r.due >= today).slice(0, 6)]); return [all.filter((r) => kept.has(r)), all.length]; };
const both = (above, below) => [...above.items.map((r) => ({ ...r, side: 0 })), ...below.items.map((r) => ({ ...r, side: 1 }))].sort((a, b) => a.due.localeCompare(b.due));

/** `above` and `below` are { name, items: [{name, due, open, done, waits}] }. `open` is the other date the contract gives; `waits` says what of the other side's it waits for. */
export function sides(w, { above, below, today = TODAY, from = '2027-01-10', list = 'owed' }) {
  const [all, n] = shown(both(above, below), today); if (!all.length) return ''; const k = env.scale; const o = { above, below, today, all, n, list };
  if (w / k < 560) return standing(w, o); return (w / k >= 700 && lying(w, { ...o, from })) || facing(w, o);
}
function lying(w, { above, below, today, from, all, n, list }) {
  const k = env.scale; const headW = 112 * k; const first = Math.min(day(from), day(all[0].due) - 6); const last = Math.max(day(today) + 10, ...all.map((r) => day(r.open ?? r.due))); const labels = []; let svg = ''; let over = ''; const step = 25 * k; const reach = 22;
  const say = (r) => `<b class="b nb">${either(r.due, r.open, true)}</b> <bdi lang="en">${r.name}</bdi>${how(r, today) ? ` ${how(r, today)}` : ''}`;
  const items = all.map((r) => ({ ...r, width: widthOf(`${either(r.due, r.open, true)} ${how(r, today).replace(/<[^>]+>/g, '')}`, { size: 14, weight: 600 }) + widthOf(r.name, { size: 14, weight: 500 }) + (r.waits ? 24 * k : 0) + 12 }));
  /* The scale leaves the room each name needs to the reading side of its own stem. Where that leaves too little line, the two sides stand facing. */
  const a = headW + 14; const b = Math.min(w - 12, ...items.map((r) => a + ((w - 12 - r.width - a) * (last - first)) / Math.max(1, day(r.due) - first))); if (b - a < 300) return '';
  const X = scale(first, last, a, b); items.forEach((r) => { r.x = X.at(day(r.due)); }); const up = stairs(items.filter((r) => !r.side)); const down = stairs(items.filter((r) => r.side)); const deep = (s) => Math.max(0, ...s.map((r) => r.s + 1)) * step;
  const Y = (up.length ? deep(up) + reach : small()) + 4; const D = Y + small() + 8; const T = X.at(day(today));
  const put = (r, y, base) => { svg += vline(r.x, y + (r.side ? note() - 4 : 6), base, { line: missed(r, today) ? 'var(--late)' : 'var(--planned)', w: missed(r, today) ? 1.75 : 1.25 }); labels.push(label(r.x + 9, y, `<span class="t-note nb">${say(r)}</span>`, { w: r.width })); over += r.done ? milestone('done', r.x, base, 6.5) : promised(X, r, base); };
  up.forEach((r) => put(r, Y - reach - (r.s + 1) * step + 4, Y)); down.forEach((r) => put(r, D + reach - 6 + r.s * step, D));
  svg += hline(headW, w, Y, { line: 'var(--ink)', w: 1.5 }) + hline(headW, w, D, { line: 'var(--ink)', w: 1.5 }) + vline(T, Y - 8, D + 8, { line: 'var(--today)', w: 2, cap: 'round' });
  /* The months stand between the two lines, so they belong to neither. */
  const months = []; const word = widthOf(L('Today', 'اليوم'), { size: 13, weight: 600 }) + 10; svg += axis(X, first, last + 4, Y + 4, months, { edge: w }).replace(/<path d="M(-?[\d.]+) [\d.]+V[\d.]+"[^>]*>/g, (m, x) => (x > T - 40 * k && x < T + word ? '' : m)); labels.push(...months.filter((m) => { const at = Number(/start:([\d.]+)px/.exec(m)[1]); return at < T - 38 * k || at > T + word; }));
  labels.push(label(0, Y - note() - 6, `<b class="t-note b">${above.name}</b>`, { w: headW - 4 }), label(0, D + 6, `<b class="t-note b">${below.name}</b>`, { w: headW - 4 }), label(T + 6, Y + 4, `<span class="t-small todayw b">${L('Today', 'اليوم')}</span>`, { w: word }));
  let h = D + (down.length ? reach + deep(down) : note() + 6); if (n) { labels.push(whole(n, list, h, w)); h += 44 * k; }
  return frame({ w, h, svg, over, labels, step: X.per });
}
const whole = (n, list, y, w) => label(0, y, `<button class="act sm" data-do="list:${list}" data-key="list:${list}:all">${L(`All ${n}`, `عرضها كلها، وعددها ${n}`)}</button>`, { w });
/** In a column the marks stand on one line, not at their distance: a date given twice has its two outlines one above the other. */
const mark = (r, x, m) => (r.done ? milestone('done', x, m, 6.5) : r.open ? milestone('open', x, m - 5.75, 5) + milestone('open', x, m + 5.75, 5) : milestone('open', x, m, 6.5));

/** Down a phone: one line, both sides on it in the order of their dates, with the side said at the head of each. */
function standing(w, { above, below, today, all, n, list }) {
  const k = env.scale; const labels = []; let svg = ''; let over = ''; const x = 8; let y = 4; const at = 30; const room = w - at; let past = true; const ys = [];
  all.forEach((r) => {
    if (past && r.due >= today) { labels.push(label(at, y + 2, `<span class="t-small todayw b">${L('Today', 'اليوم')}</span>`, { w: 80 * k })); over += hline(0, 20, y + 2 + small() / 2, { line: 'var(--today)', w: 2.5, cap: 'round' }); y += small() + 16; past = false; }
    const words = `<span class="t-small" style="display:block"><span class="mute">${r.side ? below.name : above.name}</span> · ${when(r, today)}</span><span class="nm two" data-lines="4" style="display:block;font-size:1rem;line-height:1.375rem"><bdi lang="en">${r.name}</bdi></span>`; labels.push(label(at, y, words, { w: room }));
    const m = y + small() / 2; ys.push(m); over += mark(r, x, m); y += heightOf(words, room) + 16;
  });
  svg += vline(x, ys[0], ys.at(-1), { line: 'var(--planned)', w: 1.5 }); if (n) { labels.push(whole(n, list, y - 8, w)); y += 40 * k; } return frame({ w, h: y - 12, svg, over, labels });
}
/** Down a tablet: the line stands in the middle, theirs at its start and ours at its end, so each side reads as one column and the order of the dates still holds across both. */
function facing(w, { above, below, today, all, n, list }) {
  const k = env.scale; const labels = []; let svg = ''; let over = ''; const x = w / 2; const reach = 22; const room = x - reach - 12;
  labels.push(label(x - reach, 0, `<b class="t-note b">${above.name}</b>`, { w: room, a: 'end' }), label(x + reach, 0, `<b class="t-note b">${below.name}</b>`, { w: room })); let y = note() + 16; const top = y; let past = true; let last = y;
  all.forEach((r) => {
    if (past && r.due >= today) { labels.push(label(x + reach, y - 4, `<span class="t-small todayw b">${L('Today', 'اليوم')}</span>`, { w: 80 * k })); over += hline(x - 12, x + 12, y - 4 + small() / 2, { line: 'var(--today)', w: 2.5, cap: 'round' }); y += small() + 12; past = false; }
    const words = `<span class="nm two" data-lines="3" style="display:block;font-size:1rem;line-height:1.375rem"><bdi lang="en">${r.name}</bdi></span><span class="t-note" style="display:block">${when(r, today)}</span>`; const m = y + 11 * k; last = m; const at = r.side ? x + reach : x - reach; const red = missed(r, today);
    labels.push(label(at, y, words, { w: room, a: r.side ? 'start' : 'end' }));
    svg += hline(r.side ? x : x - reach + 4, r.side ? x + reach - 4 : x, m, { line: red ? 'var(--late)' : 'var(--planned)', w: red ? 1.75 : 1.25 }); over += mark(r, x, m); y += heightOf(words, room) + 14;
  });
  svg += vline(x, top - 4, last, { line: 'var(--ink)', w: 1.5 }); if (n) { labels.push(whole(n, list, y - 6, w)); y += 44 * k; } return frame({ w, h: y - 14, svg, over, labels });
}
