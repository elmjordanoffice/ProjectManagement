/**
 * The slip line: the calendar runs across, days behind the contract run down, so the contract is always straight and
 * one day late is always one step down; one day early is one step up. Solid has happened. The dotted line is the plan if the rest goes to plan; the
 * dashed line is the pace so far, red while it lands go-live past its date and ink when it doesn't. Thin strands tie each contract date to where it lands. A contract
 * date go-live waits for but which doesn't set its day has a lane of its own under them, on the same days, with the room it has. Trying a change bends both
 * lines. The pace the page's large date comes from stays behind as one grey trace, with that date at its end; two traces would leave a loose end nobody could name.
 */
import { forms, marks, most, type } from '../tokens.mjs';
import { L, day, between, date, lateWords, before, env, nameLines, set } from '../lib/env.mjs';
import { apartLines, linesOf, widthOf } from '../lib/measure.mjs';
import { frame, label, scale, path, vline, hline, curve, curveDown, group, heard, wordsAt } from './frame.mjs';
import { milestone, landing } from './marks.mjs';
import { axis, todayLine, small, note } from './bars.mjs';

const W = marks.line;
/** The pace so far: red once it lands go-live past the contract, ink on or before it. */
const PACE = (late) => ({ line: late > 0 ? 'var(--late)' : 'var(--ink)', w: W.pace, cap: 'butt', join: 'round', dash: '10 5' });
const PLAN = { line: 'var(--ink)', w: W.plan, cap: 'round', dash: '0.1 6' };
const OLD = { line: 'var(--planned)', w: 1.5, cap: 'round' };
const STRAND = { line: 'var(--control)', w: 1, op: 0.55 };
const LEADER = { line: 'var(--control)', w: 1, cap: 'round' };
/** Between two sets of dates, for the bend: `p` runs from 0 to 1. Only marks are drawn from it. A word never is: see `wordsAt`. */
export const blend = (A, B, p) => A.map((r, i) => r.map((d, k) => day(d) + (day(B[i][k]) - day(d)) * p));
/** A landing is red once it is past its date. Where both bases stand together, the plan's is ink, so the two are told apart. */
const paced = (x, y, late, r, tag) => landing(x, y, { r, tone: late > 0 ? 'var(--late)' : 'var(--ink)', tag });
const isoOf = (n) => new Date(Math.round(n) * 864e5).toISOString().slice(0, 10);
const has = (n) => n !== null && n !== undefined;
/** A date the contract holds twice is always said as two. */
export const dueOf = (m, brief = true) => (m.open ? L(`${date(m.due).split('\u00a0')[0]} or ${date(m.open, brief)}`, `${date(m.due).split('\u00a0')[0]} أو ${date(m.open, brief)}`) : date(m.due, brief));
export const lateOf = (m, at) => lateWords(Math.round(at) - day(m.due), m.open && Math.round(at) - day(m.open));
/**
 * The fixed phrases for go-live's dates, long and short. Dates that fall on one day are written once, with every basis they stand for. A project too young for a pace says
 * so where the forecast would be.
 */
const BASIS = {
  due: () => L('in the contract', 'في العقد'), plan: () => L('if the rest goes to plan', 'إذا سار باقي العمل وفق الخطة'), pace: () => L('at the pace so far', 'بالوتيرة الحالية'),
  'due plan': () => L('in the contract and if the rest goes to plan', 'في العقد، وإذا سار باقي العمل وفق الخطة'), 'due pace': () => L('in the contract and at the pace so far', 'في العقد وبالوتيرة الحالية'), 'plan pace': () => L('if the rest goes to plan and at the pace so far', 'إذا سار باقي العمل وفق الخطة وبالوتيرة الحالية'),
  'due plan pace': () => L('in the contract, if the rest goes to plan and at the pace so far', 'في العقد، وإذا سار باقي العمل وفق الخطة، وبالوتيرة الحالية'),
};
/** In a narrow place the plan's words take their short Arabic form. */
const brief = (words) => words.replace('إذا سار باقي العمل وفق الخطة', 'إن سار الباقي حسب الخطة').replace('، وإن', ' وإن');
const TOO_EARLY = () => L('Too early to forecast', 'من المبكر توقّع الموعد');
/** Go-live's dates, one entry a day, each with its bases, in the order of the calendar. */
const byDay = (due, [plan, pace]) => { const m = new Map([[due, ['due']]]); for (const [d, key] of [[plan, 'plan'], [pace, 'pace']]) if (has(d)) m.set(Math.round(d), [...(m.get(Math.round(d)) ?? []), key]); return [...m].sort((a, b) => a[0] - b[0]).map(([d, bases]) => ({ d, key: bases.join(' '), words: BASIS[bases.join(' ')]() })); };
const tone = (d, due) => (Math.round(d) > day(due) ? ' latew' : '');
const spokenAll = (due, [plan, pace] = []) => L(`Go-live: ${date(due)} in the contract${has(plan) ? `, ${date(isoOf(plan))} if the rest goes to plan` : ''}${has(pace) ? `, ${date(isoOf(pace))} at the pace so far.` : '. Too early to forecast.'}`, `التشغيل: ${date(due)} في العقد${has(plan) ? `، و${date(isoOf(plan))} إذا سار باقي العمل وفق الخطة` : ''}${has(pace) ? `، و${date(isoOf(pace))} بالوتيرة الحالية.` : '. من المبكر توقّع الموعد.'}`);
const and = () => L(', ', '، ');
/** With more than seven contract dates only the ones a person acts on are named: those missed, the next one, and the last. The rest keep their diamond and are named in the list. */
const spoken = (open, T) => (open.length <= most.flags ? open.map(() => true) : open.map((m, i) => day(m.due) < T || i === open.findIndex((x) => day(x.due) >= T) || i === open.length - 1));
/**
 * Where work is late already, both forecasts run together until the first landing: a day passes, a day is lost. So the line is
 * drawn once to there, and the pace so far leaves it at that diamond. The future is seen to part, not to lie on itself.
 */
const parts = (dates, dues, T, from, at) => { const pts = (i) => dates.map((r, j) => at(r[i], r[i] - day(dues[j]))); if (!has(dates[0][1])) return [[from, ...pts(0)], null]; return day(dues[0]) < T ? [[from, ...pts(0)], [pts(0)[0], ...pts(1)]] : [[from, ...pts(0)], [from, ...pts(1)]]; };
/**
 * How far every set of dates the page can show reaches: the last landing, the latest and the earliest against its date. The scale and the frame are worked out from this once,
 * so a change bends the line and never the drawing.
 */
const reachOf = (open, sets) => { const rows = sets.filter(Boolean).flatMap((D) => D.flatMap((r, i) => r.filter(has).map((d) => [d, d - day(open[i].due)]))); return { last: Math.max(day(open.at(-1).due), ...rows.map(([d]) => d)), late: Math.max(0, ...rows.map(([, n]) => n)), early: Math.max(0, ...rows.map(([, n]) => -n)) }; };
/** Moves labels apart that would lie on each other, each as little as it can: neighbours that meet share the shift between them. */
const spread = (want, pitch, least) => {
  const off = pitch.reduce((a, p) => [...a, a.at(-1) + p], [0]); const runs = [];
  want.forEach((y, i) => { runs.push([y - off[i], 1]); while (runs.length > 1 && runs.at(-2)[0] > runs.at(-1)[0]) { const [b, nb] = runs.pop(); const [a, na] = runs.pop(); runs.push([(a * na + b * nb) / (na + nb), na + nb]); } });
  return runs.flatMap(([z, n]) => Array(n).fill(Math.max(z, least))).map((z, i) => z + off[i]);
};

/**
 * `miles` [{name,due,done,open}]; `dates` [[plan,pace],…] as day numbers for the unfinished ones: where the marks stand now. No plan yet is `null`, and no pace yet is a `null`
 * in each pair. `was` are the old ones when a change is tried. While it bends, `from` and `to` are the two sets of dates at rest, the only ones words are taken from, and
 * `t` is the clock. `all` is every set the page can show. `beside` {name, due, lands, was, from, to}: the contract date with a lane of its own.
 */
export function slip(w, { miles, dates, was, from = dates, to = dates, t = 1, beside, start, today, all = [dates, from, to, was] }) {
  const k = env.scale; const open = miles.filter((m) => !m.done); const far = reachOf(open, all); if (w / k < forms.slip[0]) return upright(w, { miles, dates, was, from, to, t, today, far });
  const wide = w / k >= forms.slip[1]; const dues = open.map((m) => m.due); const T = day(today); const live = open.length - 1; const due = day(dues[live]); const said = spoken(open, T); const flags = open.map((m, i) => i).filter((i) => i < live && said[i]); const { arrived, show } = wordsAt(t); const told = arrived ? to : from; const s = small();
  const step = 25 * k; const per = wide ? 2.05 : 1.75; const flagsEnd = 10 * k + (flags.length - 1) * step + note() / 2; const top = 22 * k + (flags.length + 1) * step + (far.early ? far.early * per + 2 * s : 0); const Y = (n) => top + n * per;
  /* The widest of go-live's own words, and the room they need past its date. */
  const [nameSize, nameLh] = type.name[env.lang][env.size]; const lineH = nameLh * k; const inline = (e) => widthOf(date(isoOf(e.d)), { size: nameSize, weight: 600 }) + widthOf(` ${e.words}`, { weight: 400 }) + 10; const crowded = far.late * per < 3 * lineH;
  const needs = Math.max(...(crowded ? all.filter(Boolean).flatMap((D) => byDay(due, D[live])) : [{ d: due, words: BASIS.due() }]).map((e) => Math.min(inline(e), w * 0.46))) + (crowded ? 44 * k : 18); const right = (wide ? 160 : 122) * k; const span = far.last + 2 - day(start); const fits0 = (room, d) => 3 + ((w - room - 3) * span) / (d - day(start));
  /* No date's words pass the drawing's edge: the calendar is only as wide as the longest of them allows. */
  const x1 = Math.min(w - right, fits0(needs, due), ...flags.map((i) => fits0(18 + (env.rtl ? 5 : 1) + widthOf(dueOf(open[i], false), { weight: 600 }) + widthOf(` ${open[i].name}`, {}), day(open[i].due))));
  const X = scale(day(start), far.last + 2, 3, x1); const labels = []; const at = (d, n) => [X.at(d), Y(n)]; const now = at(T, Math.max(0, between(dues[0], today))); const c = X.at(due);

  /* Go-live's dates, set in one pass, so that none lies on another: each keeps to its own diamond's height while it can, and a thin line leads back to the diamond when it can't. */
  const endsOf = (D) => {
    const list = byDay(due, D ? D[live] : []).map((e) => { const x = X.at(e.d); const block = inline(e) > w - x - 15; const under = block ? linesOf(e.words, w - x - 15, { weight: 400 }) : 0; const early = !D && e.key === 'due' ? 1 : D && !has(D[live][1]) && e.key.includes('plan') ? 1 : 0; return { ...e, x, y: Y(e.d - due), block, early, down: lineH / 2 + (under + early) * note() }; });
    const cy = spread(list.map((e) => e.y), list.slice(1).map((e, i) => list[i].down + lineH / 2 + 4), flagsEnd + lineH / 2 + 2);
    return list.map((e, i) => { const y = cy[i]; const lx = Math.max(e.x + 15, ...list.filter((o) => o !== e && o.y + 8 > y - lineH / 2 + 4 && o.y - 8 < y + e.down - 4).map((o) => o.x + 16)); return { ...e, cy: y, lx, box: [lx - 4, y - lineH / 2, Math.min(w, lx + (e.block ? w : inline(e))), y + e.down] }; });
  };
  const ends = endsOf(told); const lowest = Math.max(...[to, from, was, ...all].filter((D, i, a) => a.indexOf(D) === i).flatMap((D) => endsOf(D).map((e) => e.box[3]))); const floor = Math.max(Y(far.late) + 11 + 2 * s, lowest);
  const lane = floor + 10 + 1.5 * s; const base = beside ? lane + 1.5 * s + 12 : floor + 12;
  let svg = axis(X, day(start), far.last + 2, base, labels); let over = '';
  /* What was promised: straight and whole from the first open date to go-live, with each date on its own flag. A date the contract holds twice has two diamonds and one flag. */
  svg += hline(X.at(Math.min(T, day(dues[0]))), c - 8, Y(0), { line: 'var(--ink)', w: W.contract });
  flags.forEach((i, row) => { const m = open[i]; const x = X.at(day(m.due)); const y = 10 * k + row * step; svg += vline(x, y - 6, Y(0) - 7, { line: 'var(--planned)', w: 1 }); labels.push(label(x + 8, y - note() / 2, `<span class="t-note nb"><b class="b" style="margin-inline-end:${env.rtl ? 5 : 1}px">${dueOf(m, false)}</b> <bdi class="mute" lang="en">${m.name}</bdi></span>`, { w: Math.min(420 * k, w - x - 8) })); });
  const name = (i) => heard(`${open[i].name}${and()}`); const onDue = (d, i) => Math.abs(d - day(dues[i])) < 0.5; const second = (m) => (m.open ? X.at(day(m.open)) : X.at(day(m.due)));
  /* The first missed date's own strand is the line itself: a day passes, a day is lost, until it lands. */
  const paceEnd = dates && has(dates[live][1]) ? dates[live][1] - due : null;
  if (dates) {
    dates.forEach((r, i) => { const to = has(r[1]) ? r[1] : r[0]; if ((i || day(dues[0]) >= T) && !onDue(to, i)) svg += path(`M${(X.at(day(dues[i])) + second(open[i])) / 2} ${Y(0) + (to < day(dues[i]) ? -1 : 1) * (open[i].open ? 3 : 7)}L${X.at(to)} ${Y(to - day(dues[i]))}`, STRAND); });
    const [plan, pace] = parts(dates, dues, T, now, at); if (pace) over += path(curve(pace), PACE(paceEnd)); over += path(curve(plan), PLAN);
  }
  over += path(`M${X.at(day(start))} ${Y(0)}H${X.at(Math.min(T, day(dues[0])))}L${now[0]} ${now[1]}`, { line: 'var(--ink)', w: W.past, cap: 'round', join: 'round' });
  over += miles.filter((m) => m.done).map((m) => milestone('done', X.at(day(m.due)), Y(0), 6)).join('') + open.map((m, i) => { const r = m.open && second(m) - X.at(day(m.due)) < 15 ? 5 : 6; return (m.open ? milestone('open', second(m), Y(0), r, `data-second="${i}"`) : '') + milestone('open', X.at(day(m.due)), Y(0), r, `data-post="${i}"`); }).join('');
  const tx = X.at(T); svg += todayLine(tx, Y(0) + 14, base - 4, labels, { at: Math.max(Y(far.late * 0.62), Y(0) + 14), a: tx < 60 * k ? 'start' : 'end', by: tx < 60 * k ? -7 : 7 });
  /* Where contract dates stand closer than their words, a landing's words give way to the ones before them; its name and date are in the list. */
  const taken = ends.map((e) => e.box); const free = (boxes) => boxes.every((p) => taken.every((q) => p[2] < q[0] || p[0] > q[2] || p[3] < q[1] || p[1] > q[3])); const fits = (boxes) => { const ok = free(boxes); if (ok) taken.push(...boxes); return ok; };
  if (dates) dates.forEach((r, i) => {
    const big = i === live ? 7.5 : 6.5; const tag = (d) => (t < 1 ? '' : `data-days="${Math.round(d - day(dues[i]))}" data-of="${i}"`);
    if (has(r[0]) && !onDue(r[0], i)) over += landing(X.at(r[0]), Y(r[0] - day(dues[i])), { r: 6.5, tag: tag(r[0]) });
    if (has(r[1]) && !onDue(r[1], i)) over += paced(X.at(r[1]), Y(r[1] - day(dues[i])), r[1] - day(dues[i]), big, tag(r[1]));
  });
  /* The trace keeps clear of every word: where the two lines of a landing that has moved would sit on it, they become one. */
  const old = was && to && was.some((r, i) => Math.abs(r[1] - to[i][1]) > 0.5) ? was : null; const trace = old && old.some((r, i) => Math.abs(r[1] - told[i][1]) > 0.5) && old.map((r, i) => at(r[1], r[1] - day(dues[i])));
  const onTrace = (x0, x1, y0, y1) => !!trace && [0, 0.25, 0.5, 0.75, 1].some((f) => { const x = x0 + (x1 - x0) * f; const j = trace.findIndex((q) => q[0] >= x); if (j < 1) return false; const [a, b] = [trace[j - 1], trace[j]]; const y = a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]); return y > y0 - 5 && y < y1 + 5; });
  if (told) told.forEach((r, i) => {
    const d = has(r[1]) ? r[1] : r[0]; const late = Math.round(d) - day(dues[i]);
    /* Under its mark while the line falls, over it where a change makes the line rise or where it lands early. */
    const x = X.at(d); const y = Y(late); const rises = late < 0 || (i > 0 && has(told[i - 1][1]) && y < Y(told[i - 1][1] - day(dues[i - 1])) - 4);
    /* Each line has its own patch of ground, no wider than its words, so a neighbour's words are never covered. */
    const words = [date(isoOf(d), true), lateOf(open[i], d)]; const [h0, h1] = words.map((v) => widthOf(v, { size: 13, weight: 600 }) / 2 + 4); const oneW = widthOf(words.join(' '), { size: 13, weight: 600 }) + 8; const cls = late > 0 ? 'latew' : 'mute';
    /* Words never stand on the Today line: a landing close to it says itself on the far side. */
    const half = Math.max(h0, h1); const cx = Math.abs(x - tx) < half + 4 ? tx + (x < tx ? -1 : 1) * (half + 6) : x;
    /* The words clear the plan's diamond too, where it stands in their way. */
    const py = has(r[0]) && Math.abs(X.at(r[0]) - cx) < half + 10 ? Y(r[0] - day(dues[i])) : y; const ty = rises ? (py < y && py > y - 19 - 2 * s ? py : y) - 11 - 2 * s : (py > y && py < y + 19 + 2 * s ? py : y) + 11;
    if (i < live && said[i]) {
      if (trace && Math.abs(old[i][1] - d) > 0.5 && onTrace(cx - half, cx + half, ty, ty + 2 * s)) { taken.push([cx - oneW / 2, ty, cx + oneW / 2, ty + s]); labels.push(label(cx, ty, `${name(i)}<span class="t-small nb"><b class="b">${words[0]}</b> <span class="${cls}">${words[1]}</span></span>`, { w: 220 * k, a: 'mid', lands: true })); }
      else if (fits([[cx - h0, ty + 1, cx + h0, ty + s - 1], [cx - h1, ty + s + 1, cx + h1, ty + 2 * s - 1]])) labels.push(label(cx, ty, `${name(i)}<b class="b nb t-small" style="display:block">${words[0]}</b>`, { w: 70 * k, a: 'mid', lands: true }), label(cx, ty + s, `<span class="t-small nb ${cls}" style="display:block">${words[1]}</span>`, { w: 150 * k, a: 'mid', lands: true }));
    }
    /* The plan's landings between today and go-live keep their dates to themselves: pointing at one, reaching it with the keyboard or pressing it says it. */
    if (i < live && arrived && show === 1 && has(r[0]) && has(r[1])) labels.push(`<button type="button" class="peek" style="inset-inline-start:${(X.at(r[0]) - 22).toFixed(1)}px;top:${(Y(r[0] - day(dues[i])) - 22).toFixed(1)}px" aria-label="${open[i].name}${and()}${date(isoOf(r[0]))} ${BASIS.plan()}"><span class="tip t-small" aria-hidden="true"><b class="b nb">${date(isoOf(r[0]))}</b> <span class="nb">${BASIS.plan()}</span></span></button>`);
  });
  svg += group(ends.filter((e) => Math.abs(e.cy - e.y) > 4 || e.lx - e.x > 18).map((e) => { const [dx, dy] = [e.lx - 7 - e.x, e.cy - e.y]; const l = Math.hypot(dx, dy); return path(`M${(e.x + (dx / l) * 10).toFixed(1)} ${(e.y + (dy / l) * 10).toFixed(1)}L${(e.lx - 7).toFixed(1)} ${e.cy.toFixed(1)}`, LEADER); }).join(''), { cls: 'lands' });
  ends.forEach((e) => labels.push(label(e.lx, e.cy - lineH / 2, `<span class="${e.block ? '' : 'nb'}">${name(live)}<b class="t-name nb${tone(e.d, dues[live])}">${date(isoOf(e.d))}</b> <span class="t-note mute"${e.block ? ' style="display:block"' : ''}>${e.words}</span>${e.early ? `<span class="t-note" style="display:block">${TOO_EARLY()}</span>` : ''}</span>`, { w: w - e.lx, lands: true, tag: 'data-end' })));
  /* The old line, and at its end the date it held, so the grey explains itself. */
  if (old) {
    const o = old[live][1]; const oy = Y(o - due); const ow = Math.max(widthOf(date(isoOf(o)), { weight: 600 }), widthOf(L('in the plan as it is', 'في الخطة كما هي'))) + 8; svg += group(path(curve(parts(old, dues, T, now, at)[1]), OLD), { id: 'was' }); over += milestone('was', X.at(o), oy, 6);
    /* A move of a few days leaves no room between the two dates; the dotted diamond says it alone. */
    if (Math.abs(o - to[live][1]) * per > 2 * note() + 8 && free([[X.at(o) + 11, oy - lineH / 2, X.at(o) + 15 + ow, oy - lineH / 2 + 2 * note()]])) labels.push(label(X.at(o) + 15, oy - lineH / 2, `<span class="t-note mute" style="display:block"><b class="b nb">${date(isoOf(o))}</b><span style="display:block">${L('in the plan as it is', 'في الخطة كما هي')}</span></span>`, { w: Math.min(ow, w - X.at(o) - 15), lands: true }));
  }
  if (beside) {
    const b0 = X.at(day(beside.due)); const x = X.at(beside.lands); const end = arrived ? beside.to : beside.from; const lx = X.at(Math.max(end, beside.was ?? 0)) + 15; const [gp] = told[live];
    over += path(`M${b0 + 9} ${lane}H${x - 9}`, { line: 'var(--late)', w: 1.75, dash: '5 4' }) + (beside.was && Math.abs(beside.was - beside.to) > 0.5 ? milestone('was', X.at(beside.was), lane, 5.5) : '') + milestone('open', b0, lane, 5.5, 'data-post="beside"') + landing(x, lane, { r: 6.5, tone: 'var(--late)', tag: t < 1 ? '' : `data-days="${Math.round(beside.lands - day(beside.due))}" data-of="beside"` });
    labels.push(label(lx, lane, `<span class="t-small" style="display:block"><bdi class="b" lang="en" style="display:block">${beside.name}</bdi>${besideSays(beside, end, gp).map((l) => `<span style="display:block">${l}</span>`).join('')}</span>`, { w: w - lx, mid: true, lands: true }));
  }
  return frame({ w, h: base + s, svg, over, labels, show, step: X.per, alt: spokenAll(dues[live], to?.[live]) });
}
/** What the production environment's lane says under its name: where it lands, and the room it leaves before go-live, both if the rest goes to plan. */
const besideSays = (b, end, live, own) => { const said = [`<b class="b nb">${date(isoOf(end), true)}</b> <span class="${Math.round(end) > day(b.due) ? 'latew' : 'mute'} nb">${lateWords(Math.round(end) - day(b.due))}</span>`]; const due = L(`due ${date(b.due, true)}`, `الموعد ${date(b.due, true)}`); const room = before(Math.round(live) - Math.round(end)); return own ? [...said, `<span class="mute">${due}</span>`, `<span class="mute">${room}</span>`] : [...said, `<span class="mute"><span class="nb">${due}</span> · <span class="nb">${room}</span></span>`]; };

/**
 * Standing up, for a phone: time runs down, one milestone a row, the contract is the straight edge, and lateness runs across at
 * one scale. A contract date already missed stands above Today, where it is, and its strand runs down to the row it lands in.
 */
const standingUp = (w, { late, early }) => { const k = env.scale; const textW = w / k >= 480 ? 300 * k : Math.min(212 * k, w * 0.64); const tx = w - textW; const px = (tx - 24 - 9) / Math.max(45, late + early); const x0 = 9 + early * px; return { x0, textW, tx, px, X: (n) => x0 + n * px }; };
function upright(w, { miles, dates, was, from, to, t: clock, today, far }) {
  const k = env.scale; const T = day(today); const open = miles.filter((m) => !m.done); const dues = open.map((m) => m.due); const live = open.length - 1; const { x0, textW, tx, px, X } = standingUp(w, far); const s = small(); const labels = []; const { arrived, show } = wordsAt(clock);
  const missed = open.map((m, i) => i).filter((i) => day(dues[i]) < T); const top = 10 * k; const ym = (i) => top + (missed.indexOf(i) + 1) * (s + 14); const t = (missed.length ? ym(missed.at(-1)) : top) + s + 8;
  const nameSet = set(14, 19);
  /* What each row says, a line each, and so how tall it is. The height is the settled one, so nothing jumps while the words are away. Go-live's own dates are red once they are late, as everywhere. */
  const row = (told) => open.map((m, i) => {
    const [a, b] = told?.[i] ?? []; const last = i === live; const entries = last ? byDay(day(m.due), [a, b]) : []; const own = (d, red = tone(d, m.due)) => `<b class="b nb${red}">${date(isoOf(d), true)}</b>`; const late = (d) => `<span class="${Math.round(d) > day(m.due) ? 'latew' : 'mute'} nb">${lateOf(m, d)}</span>`; const inContract = `<b class="b nb">${dueOf(m)}</b> <span class="mute">${BASIS.due()}</span>`;
    if (last) { const rest = entries.filter((e) => e.key !== 'pace' && e.key !== 'due').flatMap((e) => apartLines(`${own(e.d)} <span class="mute">${brief(e.words)}</span>`, textW, { size: 13, weight: 600, whole: true })); const alone = entries.some((e) => e.key === 'due'); return [entries.some((e) => e.key === 'pace') && `${own(b)} ${late(b)}`, ...rest, alone && (has(b) || has(a) ? `<span class="mute">${L(`due ${dueOf(m)}`, `الموعد ${dueOf(m)}`)}</span>` : inContract), !has(b) && `<span class="mute">${TOO_EARLY()}</span>`].filter(Boolean); }
    if (has(b)) return [`${own(b, '')} ${late(b)}`, !missed.includes(i) && `<span class="mute">${L(`due ${dueOf(m)}`, `الموعد ${dueOf(m)}`)}</span>`].filter(Boolean);
    return [has(a) && `${own(a, '')} <span class="mute">${brief(BASIS.plan())}</span>`, !missed.includes(i) && inContract].filter(Boolean);
  });
  const settled = row(to); const said = arrived ? settled : row(from); const lines = (x) => x.reduce((a, l) => a + linesOf(l, textW, { size: 13, weight: 600 }) * s, 0);
  const tallOf = (i) => Math.min(nameLines(), linesOf(open[i].name, textW, { weight: 600 })) * 19 * k + lines(settled[i]);
  const tops = []; const foot = open.reduce((at, m, i) => { tops.push(at); return at + tallOf(i) + (env.rtl ? 15 : 17); }, t + s + 14); const y = (i) => tops[i]; let h = y(live) - 12 * k + tallOf(live);
  const pts = (D, j) => D.map((r, i) => [X(r[j] - day(dues[i])), y(i)]); const start = [X(Math.max(0, between(dues[0], today))), t]; const P = (D) => (!has(D[0][1]) ? [[start, ...pts(D, 0)]] : missed.length ? [[start, ...pts(D, 0)], [pts(D, 0)[0], ...pts(D, 1)]] : [[start, ...pts(D, 0)], [start, ...pts(D, 1)]]).map(curveDown);
  let svg = vline(x0, top, y(live), { line: 'var(--ink)', w: W.contract }); let over = ''; if (was && was.some((r, i) => Math.abs(r[1] - to[i][1]) > 0.5)) { svg += path(P(was)[1], OLD); over += milestone('was', X(was[live][1] - day(dues[live])), y(live), 5.5); }
  /* A date the contract holds twice: the second stands behind the first, as many days along as it is later. */
  const second = (m) => (m.open ? X(day(m.open) - day(m.due)) : x0);
  if (dates) {
    dates.forEach((r, i) => { const x = X((has(r[1]) ? r[1] : r[0]) - day(dues[i])); if (Math.abs(x - x0) > 8) svg += missed.includes(i) ? path(`M${x0 + 4} ${ym(i) + 5}L${x} ${y(i)}`, STRAND) : hline((x < x0 ? x0 : second(open[i])) + (x < x0 ? -7 : 7), x, y(i), STRAND); });
    const [plan, pace] = P(dates); if (pace) svg += path(pace, PACE(dates[live][1] - day(dues[live]))); svg += path(plan, PLAN);
  }
  svg += path(`M${x0} ${top - 4}V${missed.length ? ym(missed[0]) : t}L${start[0]} ${t}`, { line: 'var(--ink)', w: W.past, cap: 'round', join: 'round' });
  over += (miles[0].done ? milestone('done', x0, top, 6) : '') + hline(start[0] + 6, tx - 8, t, { line: 'var(--today)', w: 2, cap: 'round' });
  /* The first line is only the contract's edge, so with large text the words may start nearer to it. */
  if (miles[0].done) { const firstW = widthOf(`${date(miles[0].due, true)} ${miles[0].name}`, { weight: 600 }) + 14; const fx = Math.max(x0 + 15, Math.min(tx, w - firstW)); labels.push(label(fx, top - note() / 2, `<span class="t-note two" data-lines="1"><b class="b">${date(miles[0].due, true)}</b> <bdi lang="en" class="mute">${miles[0].name}</bdi></span>`, { w: w - fx })); }
  missed.forEach((i) => { over += milestone('open', x0, ym(i), 5.5, `data-post="${i}"`); labels.push(label(x0 + 15, ym(i) - s / 2, `<span class="t-small nb">${heard(`${open[i].name}${and()}`)}<b class="b">${dueOf(open[i])}</b> <span class="mute">${BASIS.due()}</span></span>`, { w: w - x0 - 15 })); });
  labels.push(label(tx, t - note() / 2, `<span class="t-note todayw b">${L('Today', 'اليوم')}</span>`, { w: textW }));
  const words = (name, list, at) => label(tx, at - 12 * k, `<bdi lang="en" class="b two" style="${nameSet}">${name}</bdi><span class="t-small lands" style="display:block">${list.map((l) => `<span class="bal" style="display:block">${l}</span>`).join('')}</span>`, { w: textW });
  open.forEach((m, i) => {
    const [a, b] = (dates?.[i] ?? []).map((d) => (has(d) ? d - day(dues[i]) : d)); const tag = (n) => (clock < 1 ? '' : `data-days="${Math.round(n)}" data-of="${i}"`); const off = (n) => has(n) && Math.abs(n) >= 0.5;
    /* Two landings nearer than their marks are wide are drawn a size smaller, so each is seen whole. */
    const near = has(a) && has(b) && Math.abs(b - a) * px < 16; const two = m.open && second(m) - x0 < 14;
    over += (missed.includes(i) ? '' : (m.open ? milestone('open', second(m), y(i), two ? 5 : 5.5, `data-second="${i}"`) : '') + milestone('open', x0, y(i), two ? 5 : 5.5, `data-post="${i}"`)) + (off(a) ? landing(X(a), y(i), { r: near ? 5 : 6, w: 1.75, tag: tag(a) }) : '') + (off(b) ? paced(X(b), y(i), b, near ? 5 : i === live ? 7 : 6, tag(b)) : '');
    labels.push(words(m.name, said[i], y(i)));
  });
  return frame({ w, h, svg, over, labels, show, step: px, alt: spokenAll(dues[live], to?.[live]) });
}

/** On a phone, the contract date with a lane of its own: a row under the page's action, on the same days a step as the line above it. */
export function besideRow(w, { miles, to, from = to, all = [to], beside, t = 1 }) {
  const k = env.scale; const open = miles.filter((m) => !m.done); const { x0, textW, tx, px, X } = standingUp(w, reachOf(open, all)); const { arrived, show } = wordsAt(t); const s = small(); const due = day(beside.due); const x = X(beside.lands - due); const y = 12 * k;
  const says = (at, D) => besideSays(beside, at, D.at(-1)[0], true); const list = arrived ? says(beside.to, to) : says(beside.from, from);
  const over = path(`M${x0 + 8} ${y}H${x - 8}`, { line: 'var(--late)', w: 1.75, dash: '5 4' }) + (beside.was && Math.abs(beside.was - beside.to) > 0.5 ? milestone('was', X(beside.was - due), y, 5) : '') + milestone('open', x0, y, 5.5, 'data-post="beside"') + landing(x, y, { r: 6, w: 1.75, tone: 'var(--late)', tag: t < 1 ? '' : `data-days="${Math.round(beside.lands - due)}" data-of="beside"` });
  const words = label(tx, 0, `<bdi lang="en" class="b two" style="${set(14, 19)}">${beside.name}</bdi><span class="t-small lands" style="display:block">${list.map((l) => `<span class="bal" style="display:block">${l}</span>`).join('')}</span>`, { w: textW }); const moves = beside.was && beside.was !== beside.to;
  return frame({ w, h: Math.min(nameLines(), linesOf(beside.name, textW, { weight: 600 })) * 19 * k + says(beside.to, to).reduce((a, l) => a + linesOf(l, textW, { size: 13, weight: 600 }) * s, 0), over, labels: [words], show, step: px, alt: L(`${beside.name}: go-live waits for it, and it has room before go-live.${moves ? ' It moves too.' : ''}`, `${beside.name}: ينتظره التشغيل، ويسبقه بمدة كافية.${moves ? ' ويتحرّك هو أيضًا.' : ''}`) });
}

/**
 * The slip line's last step on its own: go-live's date in the contract and its two landings, lying flat. On a phone it stays under the
 * page's bar while a person goes through the changes, so what a change does is seen where it is pressed. `dates` [plan, pace] as days. The first and the last date
 * of the calendar stand over their ends, the one between them under its own diamond, and dates that fall on one day are written once.
 */
export function landings(w, { due, dates, was, from = dates, to = dates, t = 1, all = [dates, from, to, was] }) {
  const { arrived, show } = wordsAt(t); const D = day(due); const s = small(); const sets = all.filter(Boolean); const X = scale(Math.min(D, ...sets.flat()), Math.max(D, ...sets.flat()) + 3, 7, w - 8); const c = X.at(D); const [a, b] = dates.map((d) => X.at(d)); const labels = []; let svg = '';
  const text = (e) => `${date(isoOf(e.d), true)} ${brief(e.words)}`; const one = (e) => widthOf(text(e), { size: 13, weight: 600 }) + 12; const wraps = (e) => linesOf(text(e), w, { size: 13, weight: 600 });
  /* With large text the ends stand one over the other. The height is the tallest any set needs, so the row under a person's finger never moves. */
  const plan = (told) => { const list = byDay(D, told); const first = list[0]; const last = list.length > 1 ? list.at(-1) : null; const low = list.length > 2 || (last && one(first) + one(last) > w && first.key !== 'due') ? list.at(-2) : null; const head = low === first ? null : first; return { head, last, low, two: !!head && !!last && one(head) + one(last) > w }; };
  const now = plan(arrived ? to : from); const each = sets.map(plan); const rows = each.some((p) => p.two) ? 2 : 1; const y = rows * s + 11;
  if (was && was.some((d, i) => Math.abs(d - to[i]) > 0.5)) svg += path(`M${b} ${y}H${X.at(was[1])}`, OLD) + was.map((d) => milestone('was', X.at(d), y, 5)).join('');
  svg += path(`M${c} ${y}H${b}`, { ...PACE(dates[1] - D), w: 3 }) + milestone('open', c, y, 6) + (Math.abs(dates[0] - D) < 0.5 ? '' : landing(a, y, { r: 5.5 })) + (Math.abs(dates[1] - D) < 0.5 ? '' : paced(b, y, dates[1] - D, 6.5));
  const words = (e, part) => `<span class="t-small${part ? '' : ' nb'}"><b class="b nb${tone(e.d, due)}">${date(isoOf(e.d), true)}</b> <span class="mute">${brief(e.words)}</span></span>`;
  if (now.head) labels.push(label(0, 0, words(now.head), { w: Math.min(w, one(now.head)), lands: true }));
  if (now.low) { const lw = Math.min(w, one(now.low)); labels.push(label(Math.min(Math.max(0, X.at(now.low.d) - 6), w - lw), y + 10, words(now.low, wraps(now.low) > 1), { w: lw, lands: true })); }
  if (now.last) labels.push(label(w, now.two || (now.head && rows > 1) ? s : 0, words(now.last), { w: Math.min(w, one(now.last)), a: 'end', lands: true }));
  return frame({ w, h: y + 10 + s * Math.max(1, ...each.map((p) => (p.low ? wraps(p.low) : 1))), svg, labels, show });
}
