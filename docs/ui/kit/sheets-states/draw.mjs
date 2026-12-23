/** The drawings of the moments between pages, made of the kit's four marks: a face, a stone, a tick a day, a diamond. Lengths are true to their scale. */
import { L, env, date, shortDate, day, typed, days, daysOf, byDays, between, percent, weekday, isOff } from '../lib/env.mjs';
import { path, hline, vline, rect, dot, label, frame, scale } from '../draw/frame.mjs';
import { bar, ticks, milestone, stoneAt, landing } from '../draw/marks.mjs';
import { small, note, months, todayLine } from '../draw/bars.mjs';
import { LIKELY, IMPACT } from '../parts/rating.mjs';
import { widthOf } from '../lib/measure.mjs';
import { TODAY } from '../lib/project.mjs';

/** The days lost, one red tick each, spread evenly between the day something was due and the day the counting stops, so none of them lies on either line. */
const lost = (a, b, n, y) => { const p = (b - a) / (n + 1); return p >= 3.2 ? ticks(0, n, a + p - 1, y, { pitch: p, tone: 'var(--late)' }) : bar(a + 3, b - 3, y - 4, { tone: 'var(--late)', h: 8 }); };
const wideOf = (words, weight = 500, size = 13) => widthOf(words, { size, weight }) + 10;

/**
 * One task in time. What passed is solid; a red tick stands for every day past its date; what is planned is an outline. `due` is the agreed date and `to` the
 * planned one where they differ. A day given by its owner is a dashed landing, red with its own words when it is past the date. Each word stands under the mark it names: a date
 * at a bar's end ends where the bar ends.
 */
export function taskTime(w, { from, due, to, started, lands, today = TODAY }) {
  const late = day(today) > day(due); const end = Math.max(day(today), day(to ?? due), day(due), lands ? day(lands) : 0); const X = scale(Math.min(day(from), day(today)), end, 4, w - (lands ? 10 : 4)); const s = small(); const y = s + 26; const labels = []; let svg = ''; let over = '';
  const x1 = X.at(day(from)); const xd = X.at(day(due)); const xt = X.at(day(today)); const xe = X.at(day(to ?? due)); const put = (x, top, html, n, a) => labels.push(label(x, top, html, { w: n, a }));
  if (started) svg += bar(x1, Math.min(xd, xt), y - 4, { h: 8 }); else svg += bar(x1, xe, y - 4, { kind: 'plan', h: 10 });
  if (started && !late) svg += bar(xt, xe, y - 4, { kind: 'plan', h: 10 });
  if (late) svg += lost(xd, xt, between(due, today), y);
  over += vline(xd, y - 18, y + 6, { line: 'var(--ink)', w: 2, cap: 'round' }) + vline(xt, y - 22, y + 6, { line: 'var(--today)', w: 2.5, cap: 'round' });
  const tw = 60 * env.scale; put(Math.min(Math.max(xt, 0), w), 0, `<b class="t-small b todayw">${L('Today', 'اليوم')}</b>`, tw, xt > w - tw / 2 ? 'end' : xt < tw / 2 ? 'start' : 'mid');
  const st = started ? L(`Started ${shortDate(from)}`, `بدأت ${shortDate(from)}`) : L(`Planned from ${shortDate(from)}`, `مخططة من ${shortDate(from)}`); const sw = wideOf(st); const words = L(`Due ${shortDate(due)}`, `موعدها ${shortDate(due)}`); const wd = wideOf(words, 600); const dueHtml = `<b class="t-small b nb">${words}</b>`; const apart = to && to !== due; const foot = y + 11; let left = 0; let h = foot + s + 2;
  /* The start is said where it doesn't meet the date: the date stands under its tick, or begins at it. Where the plan goes past the date, the date stands over its tick instead. */
  if (apart) put(Math.min(Math.max(xd, wd / 2), w - wd / 2), 0, dueHtml, wd, 'mid');
  else { const mid = Math.min(Math.max(0, xd - wd / 2), w - wd); const at = sw + 8 <= mid ? mid : sw + 8 <= xd - 3 ? Math.min(xd - 3, w - wd) : mid; put(at, foot, dueHtml, wd, 'start'); left = at; }
  if (apart || sw + 8 <= left) put(0, foot, `<span class="t-small mute nb">${st}</span>`, sw, 'start');
  if (apart) { const n = between(due, to); const pw = `${L(`Planned ${shortDate(to)}`, `مخططة حتى ${shortDate(to)}`)}`; const more = L(`${days(n)} after`, `بعده ${byDays(n)}`); const all = wideOf(`${pw}, ${more}`, 600); const one = all + sw + 8 <= w; put(xe, foot + (one ? 0 : s + 2), `<span class="t-small nb">${pw}${L(', ', '، ')}<b class="b">${more}</b></span>`, all, 'end'); if (!one) h += s + 2; }
  if (lands) { const past = between(due, lands); const tone = past > 0 ? 'var(--late)' : 'var(--ink)'; const xl = X.at(day(lands)); over += path(`M${xt + 4} ${y - 4}H${xl - 11}`, { line: tone, w: 2.5, dash: '5 4' }) + landing(xl, y - 4, { r: 7.5, tone }); const say = `<b class="t-small b nb${past > 0 ? ' latew' : ''}">${shortDate(lands)}${past > 0 ? `${L(', ', '، ')}${late1(past)}` : ''}</b>`; const n = wideOf(`${shortDate(lands)}, ${late1(past)}`, 600); const one = left + wd + 8 + n <= w; put(w, foot + (one ? 0 : s + 2), say, n, 'end'); if (!one) h += s + 2; }
  return frame({ w, h, svg, over, labels, alt: late ? L(`Due ${date(due)}, ${days(between(due, today))} ago`, `الموعد ${date(due)}، قبل ${daysOf(between(due, today))}`) : undefined });
}
const late1 = (n) => L(`${days(n)} late`, `متأخرة ${daysOf(n)}`);

/** The days left for an answer, one tick each, from today to the day it is due. The day is said once, under its own mark. */
export function left(w, { until, today = TODAY }) {
  const n = between(today, until); const s = small(); const y = s + 34; const X = scale(day(today), day(until), 2, w - 10); let svg = ''; const labels = []; for (let i = 1; i < n; i++) svg += vline(X.at(day(today) + i), y - (isOff(day(today) + i) ? 8 : 14), y, { line: 'var(--ink)', w: 2 });
  const over = vline(2, y - 28, y + 2, { line: 'var(--today)', w: 2.5, cap: 'round' }) + vline(w - 10, y - 12, y, { line: 'var(--planned)', w: 1.5 }) + milestone('open', w - 10, y - 20, 8);
  labels.push(label(0, 0, `<b class="t-small b todayw">${L('Today', 'اليوم')}</b>`, { w: 70 * env.scale }), label(w, y + 8, `<b class="t-note b nb">${weekday(until)} ${date(until)}</b>`, { w: 190 * env.scale, a: 'end' }));
  return frame({ w, h: y + 10 + note(), svg: hline(2, w - 10, y, { line: 'var(--hair)', w: 1 }) + svg, over, labels, alt: L(`${days(n)} left, until ${weekday(until)} ${date(until)}`, `بقي ${daysOf(n)} حتى ${weekday(until)} ${date(until)}`) });
}

/** Two lengths of the same work, a tick a planned working day, one under the other: the first plan and the plan now. All of them are planned, so all are short; the ones that were added are in ink and named. */
export function lengths(w, { a, b, aWords, bWords, more }) {
  const room = widthOf(more, { size: 13, weight: 600 }) + 14; const p = Math.min(10, (w - room - 4) / b); const s = note(); const labels = []; let svg = ''; let y = s + 20;
  labels.push(label(0, 0, `<span class="t-note"><b class="b num">${a}</b> ${aWords}</span>`, { w })); svg += ticks(0, a, 1, y, { pitch: p, kind: 'plan' });
  y += 16; labels.push(label(0, y, `<span class="t-note"><b class="b num">${b}</b> ${bWords}</span>`, { w })); y += s + 20; svg += ticks(0, a, 1, y, { pitch: p, kind: 'plan' }) + ticks(0, b - a, 1 + a * p, y, { pitch: p, kind: 'day' });
  labels.push(label(1 + b * p + 4, y - 7, `<b class="t-small b nb">${more}</b>`, { w: room, mid: true })); return frame({ w, h: y + 4, svg, labels });
}

/**
 * When the first sign of each thing came, against the day it was due: the band is the two weeks before that day, an amber stone is the sign with its own words over the days, and red
 * ticks are the days between. A milestone that was missed is still a promise, so it stays an outline and the red ticks after it say how long ago. A row where nothing came says nothing:
 * one line under the drawing says it once for all of them. Nothing is counted across the rows, so the picture is of the work and never of a person.
 */
export function signs(w, { rows, from, to, today = TODAY }) {
  const k = env.scale; const wide = w / k > 700; const nameW = wide ? Math.min(340 * k, w * 0.34) : 0; const x0 = nameW + (wide ? 28 : 2); const X = scale(day(from), day(to), x0, w - (wide ? 6 : 4)); const s = small(); const n = note(); const top = s + 16; const labels = []; let svg = ''; let over = ''; const xt = X.at(day(today));
  const line = (env.rtl ? 28 : 24) * k; const two = (r) => !wide && widthOf(r.name, { size: 16, weight: 500 }) > w - 4; const high = (r) => (wide ? (r.sign ? 96 * k : 60 * k) : 12 + line * (two(r) ? 2 : 1) + (r.sign ? n + 10 : 4) + 38); const tops = []; let y1 = top; for (const r of rows) { tops.push(y1); y1 += high(r); } const base = y1;
  const mids = rows.map((r, i) => (wide ? tops[i] + (r.sign ? 60 * k : 30 * k) : tops[i] + high(r) - 22));
  for (const [d, m] of months(day(from), day(to))) { const x = X.at(d); const mw = widthOf(m, { size: 13 }) + 12; const clear = Math.abs(x - xt) > mw / 2 + 26 * k; if (!clear) continue; rows.forEach((r, i) => { svg += wide ? vline(x, tops[i], tops[i] + high(r), { line: 'var(--hair)', w: 1 }) : vline(x, mids[i] - 13, mids[i] + 13, { line: 'var(--control)', w: 1 }); }); labels.push(label(x, 0, `<span class="t-small mute">${m}</span>`, { w: mw, a: 'mid' })); }
  rows.forEach((r, i) => {
    const y = mids[i]; const xd = X.at(day(r.due)); const a = Math.max(x0, X.at(day(r.due) - 14)); const nm = `<span class="t-body m5" data-lines="2">${typed(r.name)}</span>`;
    if (i) svg += hline(0, w, tops[i], { line: 'var(--hair)', w: 1 });
    labels.push(wide ? label(0, y, nm, { w: nameW, mid: true }) : label(0, tops[i] + 10, nm, { w }));
    svg += rect(a, y - 9, xd - a, 18, 5, { fill: 'var(--fill)' });
    if (r.milestone) { if (!r.kept && day(today) > day(r.due)) svg += lost(xd + 7, xt, between(r.due, today), y + 9).replace(/V(-?\d+(?:\.\d+)?)/g, (_, v) => `V${Number(v) + 4}`); over += milestone(r.kept ? 'done' : 'open', xd, y, 7); } else over += vline(xd, y - 11, y + 11, { line: 'var(--ink)', w: 2.5, cap: 'round' });
    if (!r.sign) return; const xs = X.at(day(r.sign)) + 9; const past = between(r.due, r.sign); if (past > 0) svg += lost(xd, xs - 6, past, y + 9).replace(/V(-?\d+(?:\.\d+)?)/g, (_, v) => `V${Number(v) + 4}`); over += stoneAt('risk', xs, y + 7, 1.1);
    const plain = r.words.replace(/<[^>]+>/g, ''); const ww = widthOf(plain, { size: 14, weight: 600 }) + 10; labels.push(wide ? label(Math.min(xs + 9, w), y - 15 * k - n, `<span class="t-note nb">${r.words}</span>`, { w: ww, a: 'end' }) : label(0, tops[i] + 10 + line * (two(r) ? 2 : 1) + 2, `<span class="t-note">${r.words}</span>`, { w }));
  });
  if (wide) svg += todayLine(xt, top - 6, base, labels, { a: xt > w - 40 ? 'end' : 'mid', at: 0 }); else { labels.push(label(xt, 0, `<span class="t-small todayw b">${L('Today', 'اليوم')}</span>`, { w: 60 * k, a: xt > w - 30 * k ? 'end' : 'mid' })); mids.forEach((y) => { over += vline(xt, y - 14, y + 14, { line: 'var(--today)', w: 2.5, cap: 'round' }); }); }
  return frame({ w, h: base + 4, svg, over, labels });
}

/** What a decision was meant to do, in days: when it was made, the day it aimed at, and today. What was only planned is a thin line and an outline; the red ticks are the days since that day passed. */
export function since(w, { made, aim, aimWords, today = TODAY }) {
  const X = scale(day(made), day(today), 8, w - 3); const n = note(); const y = n + 26; const labels = []; let svg = ''; let over = ''; const xm = 8; const xa = X.at(day(aim)); const xt = X.at(day(today));
  svg += path(`M${xm + 9} ${y - 4}H${xa - 10}`, { line: 'var(--planned)', w: 1.5 }) + lost(xa + 6, xt, between(aim, today), y);
  over += milestone('done', xm, y - 4, 7) + milestone('open', xa, y - 4, 7.5) + vline(xt, y - 24, y + 6, { line: 'var(--today)', w: 2.5, cap: 'round' });
  const aw = Math.max(widthOf(aimWords, { size: 14 }), 60) + 12; const tight = xa - aw / 2 < 96 * env.scale; const at = tight ? Math.max(92 * env.scale, xa - 24) : xa; const ax = tight ? 'start' : 'mid';
  labels.push(label(0, y + 14, `<b class="t-note b">${shortDate(made)}</b><br><span class="t-note mute">${L('Decided', 'يوم القرار')}</span>`, { w: 84 * env.scale }), label(at, y + 14, `<b class="t-note b">${shortDate(aim)}</b><br><span class="t-note mute">${aimWords}</span>`, { w: Math.min(aw, tight ? w - at : aw), a: ax }), label(w, 0, `<b class="t-note b todayw">${L('Today', 'اليوم')}</b>`, { w: 90, a: 'end' }));
  return frame({ w, h: y + 16 + 2 * n + (w < 420 ? n : 0), svg, over, labels, alt: L(`Decided ${date(made)}. ${days(between(aim, today))} have passed since ${date(aim)}`, `تقرّر في ${date(made)}، ومضى ${daysOf(between(aim, today))} على ${date(aim)}`) });
}

/**
 * A project in one line. Several stand on one calendar (`cal`), so today is at the same place in each and the lines can be compared: what has passed, the contract's date, where it is
 * heading. A landing past the contract is red; one before it is ink.
 */
export function projectLine(w, { start, due, likely, cal, today = TODAY }) {
  const X = scale(day(cal[0]), day(cal[1]), 1, w - 8); const c = X.at(day(due)); const l = X.at(day(likely)); const xt = X.at(day(today)); const over = l > c; const y = 11;
  const g = path(`M${xt} ${y}H${over ? c - 6 : l - 7}`, { line: 'var(--planned)', w: 1.5 }) + (over ? path(`M${c + 8} ${y}H${l - 8}`, { line: 'var(--late)', w: 2.5, dash: '5 4' }) : path(`M${l + 7} ${y}H${c - 7}`, { line: 'var(--planned)', w: 1.5 })) + bar(X.at(day(start)), xt, y, { h: 5 }) + landing(l, y, { r: 5.5, w: 1.75, tone: over ? 'var(--late)' : 'var(--ink)' }) + milestone('open', c, y, 5.5) + vline(xt, 1, 21, { line: 'var(--today)', w: 2.5, cap: 'round' });
  return wrap(w, g);
}
export const calAt = (w, cal, d = TODAY) => scale(day(cal[0]), day(cal[1]), 1, w - 8).at(day(d));
const wrap = (w, g) => `<svg width="${w}" height="22" viewBox="0 0 ${w} 22" class="${env.rtl ? 'turned' : ''}" aria-hidden="true">${g}</svg>`;

/** Weeks of work behind the project against the weeks it takes before the app measures a pace: a filled week has passed, an empty one is still to come. */
export function weeks(w, { heard, need, next }) {
  const n = note(); const gap = 8; const each = (w - gap * (need - 1)) / need; const labels = []; let svg = ''; const y = 6;
  for (let i = 0; i < need; i++) { const x = i * (each + gap); svg += i < heard ? rect(x, y, each, 14, 7, { fill: 'var(--ink)' }) : rect(x + 0.75, y + 0.75, each - 1.5, 12.5, 6.25, { line: 'var(--ink)', w: 1.5 }); }
  labels.push(label(0, y + 24, `<span class="t-note"><b class="b">${L(`${heard} weeks`, `${heard} أسابيع`)}</b> <span class="mute">${L('of work', 'من العمل')}</span></span>`, { w: w * 0.5 }));
  labels.push(label(w, y + 24, `<span class="t-note mute">${next}</span>`, { w: w * 0.5 - 6, a: 'end' }));
  return frame({ w, h: y + 26 + n, svg, labels, alt: L(`${heard} of ${need} weeks of work`, `${heard} من ${need} أسابيع من العمل`) });
}

/** The four ways to run the work, each drawn as it runs. */
export function way(kind, w = 132, h = 44) {
  const ink = 'var(--ink)'; const mute = 'var(--planned)'; let g = '';
  if (kind === 'steps') g = bar(2, w * 0.36, 8, { h: 8 }) + bar(w * 0.3, w * 0.66, 22, { kind: 'plan', h: 10 }) + bar(w * 0.6, w * 0.9, 36, { kind: 'plan', h: 10 }) + milestone('open', w - 7, 36, 5.5);
  if (kind === 'sprints') { const n = 5; const e = (w - 4) / n; const y = h / 2 + (e / 2 - 4) / 2 - 1; for (let i = 0; i < n; i++) g += path(`M${2 + i * e + 3} ${y}a${e / 2 - 4} ${e / 2 - 4} 0 1 1 ${e - 6} 0`, { line: i ? mute : ink, w: 2, cap: 'round' }) + dot(2 + i * e + e - 3, y + 3, 2.4, { fill: i ? mute : ink }); }
  if (kind === 'mixed') { g = bar(2, w - 22, 10, { kind: 'plan', h: 10 }) + milestone('open', w - 7, 10, 5.5); const n = 4; const e = (w - 26) / n; for (let i = 0; i < n; i++) g += path(`M${3 + i * e + 2} 37a${e / 2 - 3} ${e / 2 - 3} 0 1 1 ${e - 5} 0`, { line: i ? mute : ink, w: 2, cap: 'round' }); }
  if (kind === 'flow') for (let c = 0; c < 4; c++) { g += vline(2 + (c * (w - 4)) / 3, 4, 40, { line: 'var(--hair)', w: 1.5 }); if (c < 3) for (let r = 0; r < [3, 2, 1][c]; r++) g += rect(8 + (c * (w - 4)) / 3, 6 + r * 12, (w - 4) / 3 - 12, 8, 3, c === 2 ? { fill: ink } : { line: mute, w: 1.5 }); }
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" class="${env.rtl ? 'turned' : ''}" aria-hidden="true">${g}</svg>`;
}

/** An example of what Almodeer keeps in view, for someone who hasn't signed in: a promise, today, and where it is heading. Its dates belong to no project, and it is labelled as an example. */
export function example(w) {
  const k = env.scale; const n = note(); const tight = w < 480 * k; const t1 = (env.rtl ? 40 : 34) * k; const y = t1 + n + 44; const X = scale(0, 100, 7, w - 14); const labels = []; const t = X.at(34); const c = X.at(tight ? 62 : 68); const f = X.at(100); const r = tight ? 11 : 13;
  const svg = path(`M${t} ${y}H${c - r - 3}`, { line: 'var(--planned)', w: 2.5 }) + path(`M${c + r + 4} ${y}H${f - r - 3}`, { line: 'var(--late)', w: 4, dash: '9 7' }) + bar(1, t, y, { h: 12 });
  const over = vline(t, y - 44, y + 44, { line: 'var(--today)', w: 3, cap: 'round' }) + milestone('open', c, y, r) + landing(f, y, { r, w: 2.75, tone: 'var(--late)' });
  const big = (d, tone = '') => `<b class="t-title nb ${tone}">${d}</b>`; labels.push(label(t, y + 50, `<b class="t-body b todayw">${L('Today', 'اليوم')}</b>`, { w: 80 * k, a: 'mid' }), label(c, y - r - 20 - n - t1, `${big(L('12 May', '12 مايو'))}<br><span class="t-note mute">${L('in the contract', 'في العقد')}</span>`, { w: 190 * k, a: 'mid' }), label(w, y + r + 16, `${big(L('3 June', '3 يونيو'), 'latew')}<span class="t-note mute bal" style="display:block">${L('if the rest goes to plan, 22 days late', 'إذا سار باقي العمل وفق الخطة، متأخرة 22 يومًا')}</span>`, { w: (tight ? 150 : 250) * k, a: 'end' }));
  return frame({ w, h: y + r + 20 + t1 + n * (tight ? 3 : 2), svg, over, labels, alt: L('An example: the contract’s date, today, and where the project is heading', 'مثال: الموعد في العقد، واليوم، والموعد الذي يتجه إليه المشروع') });
}

/** What an invitation is about, on the project's own line: when it began, today, the day in the contract, and over it the task that waits for the person, with the days it is late. */
export function guest(w, { start, due, task, today = TODAY }) {
  const k = env.scale; const s = small(); const n = note(); const X = scale(day(start), day(due), 7, w - 10); const xt = X.at(day(today)); const a = X.at(day(task.from)); const d = X.at(day(task.due)); const rows = Math.ceil((widthOf(task.name, { size: 16, weight: 600 }) + 6) / w); const lateSaid = `${late1(between(task.due, today))}${L(', due ', '، والموعد ')}${shortDate(task.due)}`.replace(/<[^>]+>/g, ''); const two = widthOf(lateSaid, { size: 14, weight: 600 }) > w - xt - 12; const y1 = n * 2 + (rows - 1) * 24 * k + 26 + (two ? n / 2 : 0); const y2 = y1 + 62 + (two ? n / 2 : 0); const labels = [];
  const svg = bar(a, d, y1, { h: 8 }) + bar(d + 3, xt - 3, y1, { tone: 'var(--late)', h: 8 }) + path(`M${xt} ${y2}H${w - 20}`, { line: 'var(--planned)', w: 1.75 }) + bar(7, xt, y2, { h: 8 }); const over = vline(d, y1 - 12, y1 + 12, { line: 'var(--ink)', w: 2.25, cap: 'round' }) + vline(xt, y1 - 16, y2 + 16, { line: 'var(--today)', w: 2.5, cap: 'round' }) + milestone('open', w - 10, y2, 9);
  labels.push(label(0, 0, `<span class="t-note mute">${L('Your task', 'مهمتك')}</span><br><b class="t-body b">${typed(task.name)}</b>`, { w }), label(xt + 12, y1, `<span class="t-note${two ? '' : ' nb'}"><b class="b latew nb">${late1(between(task.due, today))}</b>${L(', due ', '، والموعد ')}<span class="nb">${shortDate(task.due)}</span></span>`, { w: w - xt - 12, mid: true }), label(xt, y2 + 20, `<b class="t-small b todayw">${L('Today', 'اليوم')}</b>`, { w: 60 * k, a: 'mid' }), ...(xt - widthOf(L('Today', 'اليوم'), { size: 13, weight: 600 }) / 2 - 6 > widthOf(shortDate(start), { size: 13 }) ? [label(0, y2 + 20, `<span class="t-small mute">${shortDate(start)}</span>`, { w: 80 * k })] : []), label(w, y2 + 20, `<b class="t-note b nb">${date(due)}</b><br><span class="t-note mute nb">${L('Go-live in the contract', 'التشغيل في العقد')}</span>`, { w: 200 * k, a: 'end' }));
  return frame({ w, h: y2 + 24 + 2 * n, svg, over, labels, alt: L(`${task.name} was due ${date(task.due)}. Go-live is due ${date(due)} in the contract`, `كان موعد ${task.name} ${date(task.due)}، وموعد التشغيل في العقد ${date(due)}`) });
}

/**
 * What a change to the calendar would move, milestone by milestone, all set against their own dates: the tick they share is each one's day in the contract, the place it has now is eight
 * dots so many days after it, and four corners are where it would land, red past the contract and ink before it. On a phone the same rows are figures alone. `heads` names the three dates.
 */
export function moving(w, { rows, heads }) {
  const k = env.scale; const s = small(); const n = note(); const tone = (r, d) => (day(d) > day(r.due.at(-1)) ? 'latew' : ''); const dueSaid = (r) => (r.due[1] ? L(`${Number(r.due[0].slice(8))} or ${shortDate(r.due[1])}`, `${Number(r.due[0].slice(8))} أو ${shortDate(r.due[1])}`) : shortDate(r.due[0]));
  if (w < 560 * k) return `<table class="mv"><thead><tr>${heads.map((h) => `<th scope="col" class="t-small mute">${h}</th>`).join('')}</tr></thead>${rows.map((r) => `<tbody><tr><th scope="rowgroup" colspan="3" class="t-body m5">${typed(r.name)}</th></tr><tr class="t-note"><td class="mute">${dueSaid(r)}</td><td class="mute">${shortDate(r.was)}</td><td><b class="b ${tone(r, r.now)}">${shortDate(r.now)}</b></td></tr></tbody>`).join('')}</table>`;
  const dateW = 82 * k; const nameW = Math.min(218 * k, w * 0.36); const x0 = nameW + 14; const x1 = w - 2 * dateW - 98 * k; const past = (r, d) => day(d) - day(r.due[0]); const all = rows.flatMap((r) => [...r.due, r.was, r.now].map((d) => past(r, d))); const X = scale(Math.min(0, ...all), Math.max(...all), x0 + 10, x1 - 10); const top = 2 * s + 8; const rowH = 52 * k; const labels = []; let svg = ''; let over = '';
  [[w - 2 * dateW - 6, 'end', heads[0], 66 * k], [w - dateW - 6, 'end', heads[1], 70 * k], [w, 'end', heads[2], dateW - 4]].forEach(([x, a, words, ww]) => labels.push(label(x, 2, `<span class="t-small mute">${words}</span>`, { w: ww, a })));
  labels.push(label(X.at(0), 2, `<span class="t-small mute nb">${L('Due', 'الموعد')}</span>`, { w: 80 * k, a: X.at(0) - x0 < 34 * k ? 'start' : 'mid' }));
  rows.forEach((r, i) => { const y = top + i * rowH + rowH / 2; const a = X.at(past(r, r.was)); const b = X.at(past(r, r.now)); const red = tone(r, r.now); const cell = (x, html, ww) => labels.push(label(x, y, html, { w: ww, a: 'end', mid: true })); svg += hline(0, w, y - rowH / 2, { line: 'var(--hair)', w: 1 });
    labels.push(label(0, y, `<span class="t-note m5" data-lines="2" style="display:block;line-height:${n - 1}px">${typed(r.name)}</span>`, { w: nameW, mid: true })); for (const d of r.due) over += vline(X.at(past(r, d)), y - 11, y + 11, { line: 'var(--ink)', w: 2, cap: 'round' });
    over += milestone('was', a, y, 6) + (Math.abs(b - a) > 17 ? path(`M${a + Math.sign(b - a) * 9} ${y}H${b - Math.sign(b - a) * 9}`, { line: 'var(--planned)', w: 1.5, dash: '1.5 3' }) : '') + landing(b, y, { r: 6.5, tone: red ? 'var(--late)' : 'var(--ink)' });
    cell(w - 2 * dateW - 6, `<span class="t-note mute nb">${dueSaid(r)}</span>`, 96 * k); cell(w - dateW - 6, `<span class="t-note mute nb">${shortDate(r.was)}</span>`, 70 * k); cell(w, `<b class="t-note b nb ${red}">${shortDate(r.now)}</b>`, dateW - 4); });
  return frame({ w, h: top + rows.length * rowH + 2, svg, over, labels });
}

/** A date line for a project that is being set up: its two ends and how long lies between them. An end nobody has said yet is a short line, the mark for "no data". */
export function span(w, { from, to, words }) {
  const y = 12; const n = note(); const labels = []; const svg = path(`M${from ? 16 : 24} ${y}H${w - (to ? 18 : 26)}`, { line: 'var(--hair)', w: 2 }) + (from && to ? path(`M16 ${y}H${w - 18}`, { line: 'var(--planned)', w: 2 }) : ''); const none = (x) => path(`M${x} ${y}h14`, { line: 'var(--planned)', w: 3, cap: 'round' }); const over = (from ? milestone('open', 8, y, 7) : none(2)) + (to ? milestone('open', w - 9, y, 7) : none(w - 16));
  const end = (d, name) => (d ? `<b class="t-body b">${date(d)}</b><br><span class="t-note mute">${name}</span>` : `<span class="t-note mute">${name}</span>`); labels.push(label(0, y + 14, end(from, L('Start', 'البداية')), { w: w * 0.4 }), label(w, y + 14, end(to, L('Contract date', 'موعد العقد')), { w: w * 0.45, a: 'end' }));
  if (words) labels.push(label(w / 2, y, `<span class="t-note mute nb" style="padding-inline:6px">${words}</span>`, { w: widthOf(words, { size: 14 }) + 24, a: 'mid', mid: true }));
  return frame({ w, h: y + 14 + (from || to ? 24 * env.scale + n : n), svg, over, labels });
}
export { percent, hline };
/** A milestone's mark in a line of words. */
export const gem = (state, k = 1) => { const S = 18 * k * env.scale; return `<svg class="gem" width="${S}" height="${S}" viewBox="0 0 18 18" aria-hidden="true">${milestone(state, 9, 9, 7)}</svg>`; };

/**
 * Likelihood and impact for something not rated yet: the kit's square, empty until a place is pressed, with its two sides named and their ends said, so it can be read before the first
 * press. `w` is the room it has; the places are never under 44. The stepped line is where a risk starts to need attention, and says so beyond it until a stone stands there.
 */
export function place({ l, i, w, most = 60, act = 'rrate', high, said }) {
  const s = small(); const up = L('Likelihood', 'الاحتمال'); const ends = [LIKELY.at(-1), LIKELY[0], IMPACT[0], IMPACT.at(-1)].map((x) => (Array.isArray(x) ? L(...x) : x)); const side = Math.max(widthOf(up, { size: 13, weight: 600 }), widthOf(ends[0], { size: 13 }), widthOf(ends[1], { size: 13 })) + 16; const fits = (w - side) / 5 >= 44; const top = L(`${ends[0]} at the top`, `${ends[0]} في الأعلى`); const two = widthOf(`${up} `, { size: 13, weight: 600 }) + widthOf(top, { size: 13 }) > w; const g = fits ? side : 0; const t = fits ? 0 : (two ? 2 : 1) * s + 8; const C = Math.min(most, Math.floor((w - g) / 5)); const S = 5 * C; const X = (n) => g + (n - 0.5) * C; const Y = (n) => t + S - (n - 0.5) * C; const labels = []; const words = (x, y, html, ww, a, mid) => labels.push(label(x, y, `<span class="t-small nb">${html}</span>`, { w: ww, a, mid }));
  let svg = path(`M${g + 2 * C} ${t + 1}V${t + 2 * C}H${g + 3 * C}V${t + 3 * C}H${g + S - 1}`, { line: 'var(--control)', w: 1.5, dash: '3 3' }) + path(`M${g + 1} ${t}V${t + S - 1}H${g + S}`, { line: 'var(--planned)', w: 1.5 });
  if (fits) { words(g - 8, Y(5), `<span class="mute">${ends[0]}</span>`, side, 'end', true); words(g - 8, Y(3), `<b class="b">${up}</b>`, side, 'end', true); words(g - 8, Y(1), `<span class="mute">${ends[1]}</span>`, side, 'end', true); } else words(0, 0, `<b class="b">${up}</b>${two ? '<br>' : ' '}<span class="mute">${top}</span>`, w, 'start');
  words(g, t + S + 6, `<span class="mute">${ends[2]}</span>`, S / 2, 'start'); words(g + S / 2, t + S + 6, `<b class="b">${L('Impact', 'الأثر')}</b>`, 80 * env.scale, 'mid'); words(g + S, t + S + 6, `<span class="mute">${ends[3]}</span>`, S / 2, 'end');
  const hot = L('Needs attention', 'بحاجة إلى انتباه'); const hw = widthOf(hot, { size: 13 }) + 12; if (!l && hw < 3 * C) words(g + 3.5 * C, t + C, `<span class="mute">${hot}</span>`, hw, 'mid', true);
  for (let a = 1; a <= 5; a++) for (let b = 1; b <= 5; b++) { svg += a === l && b === i ? stoneAt(high ? 'risk' : 'open', X(b), Y(a) + 9, 1.35) : dot(X(b), Y(a), 2.25, { fill: 'var(--planned)' }); if (act) labels.push(`<button class="lb hot" style="inset-inline-start:${X(b) - C / 2}px;top:${Y(a) - C / 2}px;width:${C}px;height:${C}px;border-radius:12px" data-do="${act}:${a}.${b}" tabindex="-1" aria-hidden="true"></button>`); }
  return frame({ w: g + S, h: t + S + s + 8, svg, labels, alt: said });
}

/**
 * A milestone against its own date, from the day the project began: what has passed is solid, its date is an outline, and the day it was reached is solid. The days between the two are
 * red ticks. Before it comes, today stands on the line and the rest of it is planned.
 */
export function reach(w, { start, due, on, words, today }) {
  const k = env.scale; const end = on && day(on) > day(due) ? on : due; const X = scale(day(start), day(end), 3, w - 12); const y = note() * 2 + 26; const xd = X.at(day(due)); const xe = X.at(day(end)); const labels = []; let svg = ''; let over = ''; const n = on ? between(due, on) : 0;
  if (on) { svg += bar(3, xd - 11, y, { h: 8 }) + (n > 0 ? lost(xd + 6, xe - 6, n, y + 4) : ''); over += (n > 0 ? milestone('open', xd, y, 8) : '') + milestone('done', xe, y, 8.5); } else { const xt = X.at(day(today)); svg += bar(3, xt, y, { h: 8 }) + path(`M${xt + 3} ${y}H${xd - 12}`, { line: 'var(--planned)', w: 1.75 }); over += vline(xt, y - 16, y + 12, { line: 'var(--today)', w: 2.5, cap: 'round' }) + milestone('open', xd, y, 8.5); labels.push(label(xt, y + 18, `<b class="t-small b todayw">${L('Today', 'اليوم')}</b>`, { w: 60 * k, a: 'mid' })); }
  if (on && n > 0) { const two = 2 * 88 * k; labels.push(label(Math.min(xd, w - two + 40 * k), y + 16, `<b class="t-note b nb">${shortDate(due)}</b><br><span class="t-note mute nb">${words[0]}</span>`, { w: 88 * k, a: 'end' }), label(w, y + 16, `<b class="t-note b nb">${shortDate(on)}</b><br><span class="t-note mute nb">${words[1]}</span>`, { w: 88 * k, a: 'end' })); }
  else labels.push(label(w, 0, `<b class="t-body b">${date(due)}</b><br><span class="t-note mute">${words[0]}</span>`, { w: w * 0.7, a: 'end' }));
  labels.push(label(0, y + 16, `<b class="t-note b nb">${shortDate(start)}</b><br><span class="t-note mute nb">${L('Start', 'البداية')}</span>`, { w: 80 * k }));
  const up = on ? note() * 2 + 8 : 0; const f = frame({ w, h: y + 18 + 2 * note(), svg, over, labels, alt: on ? L(`Due ${date(due)}, held ${date(on)}`, `كان موعده ${date(due)}، وعُقد في ${date(on)}`) : L(`Due ${date(due)}, in ${days(between(today, due))}`, `موعده ${date(due)}، بعد ${daysOf(between(today, due))}`) }); return up ? `<div style="margin-top:${-up}px">${f}</div>` : f;
}
