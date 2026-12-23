/** What a change of date does to the work behind it, and what a wait does to the date it holds. One axis for every row. */
import { forms } from '../tokens.mjs';
import { L, day, iso, date, days, daysOf, byDays, lateWords, env, nameLines } from '../lib/env.mjs';
import { linesOf, widthOf } from '../lib/measure.mjs';
import { frame, label, scale, path, vline, heard, wordsAt } from './frame.mjs';
import { bar, milestone, ticks } from './marks.mjs';
import { axis, todayLine, todayTicks, waited, small, note, few, moreRows } from './bars.mjs';

const TRACE = { line: 'var(--planned)', w: 1.5, dash: '1.5 3' };
/** Where a row stands: as things are now, or once the change is tried. A row the change doesn't reach stands where it stood. */
const placeOf = (r, tried) => (tried && r.tried ? r.tried : r.now);
/** How a row's landing stands to its date: a milestone against the contract, in red once it is late, and a task against the Schedule. The list under the drawing says the same words. */
export const standing = (r, tried) => { const [, lands] = placeOf(r, tried); const moved = day(lands) - day(r.to); return r.from === r.to ? `<span class="${moved > 0 ? 'latew' : 'mute'} nb">${lateWords(moved, r.other ? day(lands) - day(r.other) : undefined)}</span>` : `<span class="mute nb">${moved > 0 ? L(`${days(moved)} later`, `أبعد ${byDays(moved)}`) : L('not moved', 'لم يتغيّر')}</span>`; };
/** The date a row had before the change that is tried, in quiet ink beside the one it has now. */
export const wasBefore = (r, tried) => (tried && r.tried && r.tried[1] !== r.now[1] ? `<span class="mute nb">${L(`was ${date(r.now[1], true)}`, `كان ${date(r.now[1], true)}`)}</span>` : '');
/** A row's words: where it lands, with where it landed before on the same line (a line of its own on a phone, whose room is always kept), then how that stands to its date. */
const sayings = (r, phone, tried) => { const lands = `<b class="b nb">${date(placeOf(r, tried)[1], phone)}</b>`; const left = wasBefore(r, tried); return phone ? [lands, standing(r, tried), left].filter(Boolean) : [`<span class="nb">${lands}${left ? `${L(', ', '، ')}${left}` : ''}</span>`, standing(r, tried)]; };
/**
 * The cascade: each named task's old place (dotted) and new place (a forecast), in the order the slip reaches them.
 * `rows` [{name, from, to, now:[from, to], tried:[from, to] or null, other, drives}]; equal from and to is a milestone, and `other` its second date where the contract
 * holds two: both places are dotted. `tried` says whether the change is on. The place it moves a row from stays as eight dots with a grey line back to it, so the
 * change can be read once the movement is over. The layout is worked out once for both states, so trying a change moves two marks and a date, and never the drawing.
 */
export function cascade(w, { rows: all, tried = false, today, from, to, p = 1, t = 1, list = 'reach' }) {
  const k = env.scale; const phone = w / k < forms.cascade[0]; const [rows, rest] = few(all, phone); const labels = []; const lh = note(); const nameW = phone ? 0 : Math.min(240 * k, w * 0.36); const { arrived, show } = wordsAt(t);
  const both = [false, true].map((on) => rows.map((r) => sayings(r, phone, on))); const says = both[tried && arrived ? 1 : 0]; const endW = Math.ceil(Math.max(...both.flat(2).map((x) => widthOf(x, { weight: 600 })))) + 4; const top = small() + 10;
  /* With large text the dates no longer fit beside the names, so they stand under the bar instead. */
  const under = phone && (w - endW - 12) / k < 130; const side = under ? w : w - endW - 12;
  const X = scale(day(from), day(to), nameW + (phone ? 1 : 14), under ? w - 10 : w - endW - (phone ? 12 : 18));
  /* A phone's row is its name, then its bar; the date stands beside both, past the end of the axis. */
  const most = (f) => Math.max(...both.map(f)); const nameLinesOf = (r) => Math.min(nameLines(), linesOf(r.name, (phone ? side : nameW) - 2, { weight: phone ? 500 : 400 }));
  const rowH = (r, i) => (under ? nameLinesOf(r) * lh + 28 + most((b) => linesOf(b[i].join(' '), w, { weight: 600 })) * lh + 18 : phone ? Math.max(nameLinesOf(r) * lh + 24, most((b) => b[i].length) * lh) + 10 : Math.max(50, 2 * 19 * k + 6, nameLinesOf(r) * lh + 20)); const tops = []; const more = rest ? 44 : 0; const foot = rows.reduce((a, r, i) => { tops.push(a); return a + rowH(r, i); }, top); const base = foot + more - (phone && !more ? 8 : 0); const mid = (i) => (phone ? tops[i] + nameLinesOf(rows[i]) * lh + 14 : tops[i] + rowH(rows[i], i) / 2);
  let over = ''; const now = X.at(day(today)); const svg = axis(X, day(from), day(to), base, labels, { lines: phone ? undefined : top, edge: X.at(day(to)) + 6 });
  rows.forEach((r, i) => {
    const y = mid(i); const x = (a) => X.at(a); const a1 = day(r.from); const b1 = day(r.to); const [a0, b0] = r.now.map(day); const [aE, bE] = placeOf(r, tried).map(day); const a2 = a0 + (aE - a0) * p; const b2 = b0 + (bE - b0) * p; const one = r.from === r.to; const moved = Math.round(b2 - b1); const left = b0 - b2 > 1;
    if (left) { const end = one ? x(b0) : x(b0 + 1); over += path(`M${one ? x(b2) + 7 : x(b2 + 1) + 2} ${y}H${end - (one ? 7 : 0)}`, { line: 'var(--planned)', w: 1.25 }) + (one ? milestone('was', end, y, 6, `data-left="${i}"`) : vline(end, y - 5, y + 5, { line: 'var(--planned)', w: 1.25 })); }
    /* Where the contract holds two dates both places are drawn, small enough to be told apart. Once the landing is back before the later one, that one is a promise still ahead, and an outline. */
    const pair = r.other ? x(day(r.other)) : 0; const small2 = r.other ? Math.min(5, (pair - x(a1)) / 2 + 0.2) : 6;
    over += one ? (moved > 2 ? path(`M${(r.other ? pair : x(a1)) + small2 + 2} ${y}H${x(b2) - 9}`, TRACE) : '') + (r.other ? milestone(b2 > day(r.other) ? 'was' : 'open', pair, y, small2, 'data-second') : '') + (moved ? milestone('was', x(a1), y, small2) : '') : path(`M${x(a1)} ${y}H${Math.min(x(b1 + 1), x(a2) - 3)}`, TRACE);
    over += `<g data-row="${i}">${one ? milestone(moved > 0 ? 'late' : 'forecast', x(b2), y, 7) : bar(x(a2), x(b2 + 1), y, { kind: 'forecast', h: 11 })}</g>`;
    const said = says[i].map((l) => `<span style="display:block">${l}</span>`).join(''); const name = `<bdi lang="en" class="t-note two">${r.name}</bdi>`;
    if (under) labels.push(label(0, tops[i], name, { w }), label(0, y + 14, `<span class="t-note" style="display:block">${says[i].join(' ')}</span>`, { w, lands: true }));
    else if (phone) labels.push(label(0, tops[i], name, { w: side }), label(w - endW, tops[i], `<span class="t-note" style="display:block">${said}</span>`, { w: endW, lands: true }));
    else labels.push(label(0, y, name, { w: nameW, mid: true, tag: `data-row="${i}"` }), label(w - endW, y, `<span class="t-note" style="display:block;line-height:${19 * k}px">${said}</span>`, { w: endW, mid: true, lands: true }));
  });
  if (rest) labels.push(label(0, foot + more / 2, moreRows(rest, list), { w: nameW || w, mid: true }));
  const line = phone ? todayTicks(now, top - 2, base, labels) : todayLine(now, top - 4, base - 4, labels);
  return frame({ w, h: base + small(), svg: svg + line, over, labels, show, step: X.per });
}

/**
 * The wait: what happens to a promised date if an answer comes in time, and if it takes as long as last time. The date the
 * work is due is one post through both rows, named for the work that lands on it; red is only the part past it, and it is as long as the number of days it says.
 * A row that starts later than its answer says what it waits for, so the blank is never unexplained, and what the answer in time saves stands between the two landings.
 * `rows` [{words, idle:[from,to,words]?, wait:[from,to,words]?, work:[from,to,words], lands}], `due`, `dueWords`, `dueFrom` (where that date comes from), `what` (the work's name), `saves`.
 */
export function wait(w, { rows, due, dueWords, dueFrom, what, today, from, to, saves }) {
  const k = env.scale; const phone = w / k < forms.wait[0]; const s = small(); const n = note(); const labels = []; const X = scale(day(from), day(to), 1, w - 4); const at = (d) => X.at(day(d)); const px = at(iso(day(due) + 1)); const now = at(today); const answered = at((rows[0].idle ?? rows[0].wait)[0]);
  /* Today and the date due share the first line; where large text leaves no room for both, the date takes the next one. */
  const dueW = Math.min(Math.max(widthOf(dueWords, { weight: 600 }), widthOf(dueFrom, { size: 13 })) + 12, w - now - 10); const dueLines = linesOf(dueWords, dueW, { weight: 600 }) + linesOf(dueFrom, dueW, { size: 13 });
  const drop = Math.min(px, w - dueW / 2) - dueW / 2 < now + widthOf(L('Today', 'اليوم'), { size: 13, weight: 600 }) + 10 ? n + 4 : 0; const post = drop + dueLines * n + 11; const top = post + 21; const dueAt = Math.max(now + 10 + dueW / 2, Math.min(px, w - dueW / 2));
  /* Centred on its post; with large text, where the two lines wrap, both start at one edge. */
  labels.push(label(dueAt, drop, `<span${k >= 1.25 ? ' style="text-align:start"' : ''}><span class="t-note b" style="display:block">${dueWords}</span><span class="t-small mute" style="display:block;line-height:${n}px">${dueFrom}</span></span>`, { w: dueW, a: 'mid' }));
  let over = ''; let y = top; const lands = [];
  rows.forEach((r, i) => {
    const land = at(iso(day(r.lands) + 1)); const late = day(r.lands) - day(due); const headH = linesOf(r.words, w - 8 - answered, { weight: 600 }) * n * (phone && r.chip ? 2 : 1); /* Where a source's words reach under the bracket of what the answer saves, the row stands lower, so neither covers the other. */
    const half0 = saves && i ? widthOf(saves, { size: 13, weight: 600 }) / 2 : 0; const meets = half0 && phone && r.chip && answered + widthOf(r.chip.replace(/<[^>]+>/g, ''), { size: 13 }) > Math.min((lands[0][0] + land) / 2, w - half0) - half0 - 8;
    const bar0 = y + headH + 15 + (meets ? s * 0.8 : 0); const under = bar0 + 11;
    labels.push(label(answered, y, `<span class="t-note" style="display:flex;flex-wrap:wrap;gap:0 12px;align-items:center"><b class="b">${r.words}</b> ${r.chip ?? ''}</span>`, { w: phone ? (i && k < 1.6 ? land - 30 * k : w) - answered : land - answered - 28 }));
    const starts = at(r.work[0]); const texts = [];
    if (r.idle) { over += path(`M${at(r.idle[0])} ${bar0}H${starts - 5}`, { line: 'var(--planned)', w: 1.5, dash: '1.5 4', cap: 'round' }); texts.push([at(r.idle[0]), starts - at(r.idle[0]) - 8, r.idle[2], 'start']); }
    if (r.wait) { over += waited(at(r.wait[0]), at(r.wait[1]) - 3, bar0); texts.push([(at(r.wait[0]) + at(r.wait[1])) / 2, at(r.wait[1]) - at(r.wait[0]) - 8, r.wait[2], 'mid']); }
    const answer = at((r.idle ?? r.wait)[0]); over += vline(answer, bar0 - 11, bar0 + 11, { line: 'var(--ink)', w: 2, cap: 'round' });
    over += bar(starts, px, bar0, { kind: 'forecast', h: 12 }) + bar(px + 1, land, bar0, { kind: 'forecast', tone: 'var(--late)', h: 12 }) + milestone('late', land, bar0, 7, `data-days="${late}" data-of="due"`);
    /* The work's own length is written under the whole of it, and the landing under its diamond; where the two would meet the landing takes the next line. */
    const work = [(starts + land) / 2, widthOf(r.work[2], { size: 13 }) + 8, r.work[2], 'mid']; texts.push(work); const landW = Math.max(widthOf(date(r.lands), { weight: 600 }), widthOf(L(`${days(late)} late`, `متأخرة ${daysOf(late)}`))) + 8; const lx = Math.min(land, w - landW / 2); const meet = lx - landW / 2 < work[0] + work[1] / 2 + 10; const ly = under + (meet ? s : 0);
    texts.forEach(([x, tw, words, a]) => labels.push(label(x, under, `<span class="t-small mute bal" style="display:block">${words}</span>`, { w: tw, a })));
    labels.push(label(lx, ly, `<span class="t-note" style="display:block">${heard(`${what}${L(', ', '، ')}`)}<b class="b nb">${date(r.lands)}</b><span class="latew nb" style="display:block">${L(`${days(late)} late`, `متأخرة ${daysOf(late)}`)}</span></span>`, { w: landW, a: 'mid' }));
    lands.push([land, bar0]); const below = Math.max(ly - under + 2 * n, ...texts.map(([, tw, words]) => linesOf(words, tw, { size: 13 }) * s)); y = under + below + (phone ? 20 : 18);
  });
  /* What an answer in time saves: a bracket from the first landing to the last. */
  if (saves) { const [[a], [b, yb]] = [lands[0], lands.at(-1)]; const by = yb - 24; const mid = (a + b) / 2; const half = widthOf(saves, { size: 13, weight: 600 }) / 2; over += path(`M${a} ${by + 6}V${by}H${b}V${by + 6}`, { line: 'var(--ink)', w: 1.25 }); labels.push(label(Math.min(mid, w - half), by - s - 6, `<b class="b t-small nb">${saves}</b>`, { w: half * 2 + 8, a: 'mid' })); }
  const base = y - 6; const svg = axis(X, day(from), day(to), base, labels) + todayLine(now, n + 4, base - 4, labels, { at: 0, a: 'start' });
  /* The post starts at its date; where a row's own words reach it, it waits until they are past. */
  const clear = answered + Math.min(widthOf(rows[0].words, { weight: 600 }), w) < px - 6;
  over = rows.map((_, i) => vline(px, i || !clear ? lands[i][1] - 16 : post + 6, lands[i][1] + 10, { line: 'var(--ink)', w: 2, cap: 'round' })).join('') + (clear ? '' : vline(px, post + 6, top - 3, { line: 'var(--ink)', w: 2, cap: 'round' })) + milestone('open', px, post, 5.5, 'data-post="due"') + over;
  return frame({ w, h: base + s, svg, over, labels, step: X.per });
}

/**
 * The day ruler: a date is given by moving the days under one mark, by pressing a day, by the two buttons beside the date, or with
 * the arrow keys. `value` is the day in hand or null; `notes` are dates the app holds, standing taller with their words.
 */
/** A day's width on the ruler: 12, and wider once the reader's text is past 1.25. */
export const rulerPitch = () => 12 * Math.max(1, env.scale * 0.8);
/** Where the ruler rests when no date is given: today at its start, at any text size. */
export const rulerRest = (w, today) => day(today) + Math.floor((w / 2 - 2) / rulerPitch());
export function ruler(w, { value, centre, today, notes = [] }) {
  const k = env.scale; const pitch = rulerPitch(); const s = small(); const y = s + 8 + 34; const mid = w / 2; const c = centre ? day(centre) : rulerRest(w, today); const labels = []; let svg = ''; const n = Math.ceil(mid / pitch) + 1; const first = Math.max(day(today), Math.ceil(c - mid / pitch)); const firstX = mid + (first - c) * pitch; let next = Infinity;
  for (let i = -n; i <= n; i++) {
    const d = c + i; const x = mid + i * pitch; if (x < 1 || x > w - 1 || d < day(today)) continue; const isToday = d === day(today); const at = iso(d); const note = notes.find((m) => m.date === at);
    svg += isToday ? vline(x, y - 34, y, { line: 'var(--today)', w: 2.5, cap: 'round' }) : ticks(d, 1, x - 1, y, { kind: note ? 'past' : 'plan', off: true, tone: 'var(--ink)' });
    if (at.endsWith('-01')) { const name = date(at, true).split('\u00a0')[1]; const nw = widthOf(name, { size: 13 }) + 8; next = Math.min(next, x); if (x + nw <= w) labels.push(label(x, y + 9 + s, `<span class="t-small mute nb">${name}</span>`, { w: nw })); }
    if (!isToday && new Date(d * 864e5).getUTCDay() === 0 && x < w - 9 * k && x > 11 * k) labels.push(label(x, y + 7, `<span class="t-small mute num">${Number(at.slice(8))}</span>`, { w: 22 * k, a: 'mid' }));
    if (note) { const nw = widthOf(`${date(at, true)} ${note.words}`, { size: 13, weight: 600 }) + 10; labels.push(label(Math.max(0, Math.min(x, w - nw)), 0, `<span class="t-small nb"><b class="b">${date(at, true)}</b> <span class="mute">${note.words}</span></span>`, { w: Math.min(nw, w) })); }
    if (isToday) labels.push(label(x, 0, `<span class="t-small todayw b">${L('Today', 'اليوم')}</span>`, { w: 60 * k, a: 'start' }));
  }
  /* The month in view is always named at the start, so a day's number is never read without its month. */
  if (next - firstX > 60 * k) labels.push(label(Math.max(0, firstX), y + 9 + s, `<span class="t-small mute nb">${date(iso(first), true).split('\u00a0')[1]}</span>`, { w: 60 * k }));
  if (value) svg += vline(mid, y - 34, y + 2, { line: 'var(--ink)', w: 4, cap: 'round' });
  return frame({ w, h: y + 9 + 2 * s, svg, labels });
}

/**
 * How far a landing stands from a date the contract holds: one red tick a day, countable, over a dashed line because it is a forecast. The ticks stand clear above the
 * diamonds at the ends, so a mark never runs into a mark. One row for each date where the contract holds two; one row with two landings where something tried moves it,
 * its extra days after its first landing and the difference in words. `rows` [{what, from, words, lands:[[iso, words]], later, live}]; `what` is heard and not seen, and `live` is
 * go-live, whose late dates are red. A landing shared by every row is named once, under the last.
 */
export function apart(w, { rows }) {
  const k = env.scale; const s = small(); const n = note(); const labels = []; let over = ''; const first = Math.min(...rows.map((r) => day(r.from))); const last = Math.max(...rows.flatMap((r) => r.lands.map(([d]) => day(d))));
  const pitch = Math.min(24, (w - 16) / (last - first)); const at = (d) => 7 + (day(d) - first) * pitch; let y = 0; const lateBy = (d) => `<span class="latew nb">${lateWords(d)}</span>`; const plain = (h) => h.replace(/<[^>]+>/g, '');
  rows.forEach((r, i) => {
    const two = r.lands[1]; const [d1, w1] = r.lands[0]; const n1 = day(d1) - day(r.from); const x0 = at(r.from); const x1 = at(d1); const what = r.what ? heard(`${r.what}${L(', ', '، ')}`) : ''; const own = (d) => `<b class="b nb${r.live ? ' latew' : ''}">${date(d)}</b>`; const tag = (d) => `data-days="${day(d) - day(r.from)}" data-of="${i}"`;
    /* The words over the line come first: how many lines they take says where the line stands. */
    const fromW = Math.max(widthOf(date(r.from), { weight: 600 }), widthOf(plain(r.words), { size: 13 })) + 14; const farW = w - fromW - 10; const far = two && [`${own(two[0])} ${lateBy(day(two[0]) - day(r.from))}`, `${r.later}${L(', ', '، ')}${two[1]}`]; const over1 = two ? Math.max(n + s, linesOf(far[0], farW, { weight: 600 }) * n + linesOf(far[1], farW, { size: 13 }) * s) : n;
    const b = y + over1 + 35; const lower = b + 13; const run = (a, d, count) => path(`M${a} ${b}H${at(d)}`, { line: 'var(--late)', w: 1.5, dash: '4 3' }) + ticks(day(d), count, a + pitch / 2, b - 12, { pitch, tone: 'var(--late)', kind: 'day' });
    over += run(x0, d1, n1) + (two ? run(x1, two[0], day(two[0]) - day(d1)) : '') + milestone('open', x0, b, 6, `data-post="${i}"`) + milestone('late', x1, b, 7, tag(d1)) + (two ? milestone('late', at(two[0]), b, 7, tag(two[0])) : '');
    if (two) {
      const under = [`${own(d1)} ${lateBy(n1)}`, w1]; const underW = Math.min(x1 + 7, Math.max(widthOf(under[0], { weight: 600 }), widthOf(w1, { size: 13 })) + 8);
      labels.push(label(x0 - 7, y, `<span class="t-note" style="display:block">${what}<b class="b nb">${date(r.from)}</b><span class="t-small mute" style="display:block">${r.words}</span></span>`, { w: fromW }), label(at(two[0]) + 7, y, `<span class="t-note" style="display:block">${far[0]}<span class="t-small mute" style="display:block">${far[1]}</span></span>`, { w: Math.min(farW, at(two[0]) + 7), a: 'end' }), label(x1 + 7, lower, `<span class="t-note" style="display:block">${under[0]}<span class="t-small mute" style="display:block">${w1}</span></span>`, { w: underW, a: 'end' }));
      y = lower + linesOf(under[0], underW, { weight: 600 }) * n + linesOf(w1, underW, { size: 13 }) * s;
    } else {
      const end = i === rows.length - 1; labels.push(label(x0 - 7, y, `<span class="t-note nb">${what}<b class="b">${date(r.from)}</b> ${r.words}</span>`, { w: Math.min(260 * k, w - x0 + 7) }), label(x0 - 7, lower, `<span class="t-note b">${lateBy(n1)}</span>`, { w: 120 * k }));
      if (end) labels.push(label(x1 + 7, lower, `<span class="t-note" style="display:block">${own(d1)}</span>`, { w: 100 * k, a: 'end' }), label(x1 + 7, lower + n, `<span class="t-small mute nb" style="display:block">${w1}</span>`, { w: 170 * k, a: 'end' }));
      y = lower + n + (end ? s : 18);
    }
  });
  return frame({ w, h: y, svg: '', over, labels, step: pitch });
}
