/** The drawings a paper holds and the kit hasn't: milestones on the day a report was written, one delivery from its due day to its acceptance, a fee in its shares, and the same work twice. */
import { env, L, date, day, days, daysOf, percent, keep, shortDate } from '../lib/env.mjs';
import { widthOf } from '../lib/measure.mjs';
import { milestone, bar, ticks } from '../draw/marks.mjs';
import { path, scale } from '../draw/frame.mjs';

/** How tall some words stand in a width, measured where they will stand: a sheet keeps its own language and line. */
const heightOf = (html, width) => { const box = document.createElement('div'); box.className = 'trk'; box.style.cssText = `position:absolute;visibility:hidden;left:0;top:0;width:${width}px`; box.innerHTML = html; (document.querySelector('.doc') ?? document.body).append(box); const h = box.offsetHeight; box.remove(); return h; };
const bareWords = (html) => html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
/** The drawing under, its labels over it; turned as a whole in Arabic. Its height is what its own words came to. */
const host = (w, tall, svg, labels, said) => `<div class="draw" style="height:${Math.ceil(tall)}px"><svg width="${w}" height="${Math.ceil(tall)}" viewBox="0 0 ${w} ${Math.ceil(tall)}" class="${env.rtl ? 'turned' : ''}" role="img" aria-label="${said.replace(/"/g, '&quot;')}">${svg}</svg>${labels.join('')}</div>`;
const lb = (s, y, w, html, cls = '') => `<div class="lb ${cls}" style="inset-inline-start:${s.toFixed(1)}px;top:${y.toFixed(1)}px;width:${w.toFixed(1)}px">${html}</div>`;
const name = (s) => (env.rtl ? `<bdi lang="en" class="line">${keep(s)}</bdi>` : keep(s));

/**
 * Milestones for a reader outside the project. The line is solid to the report's own day, which has its date and never the word "Today": the paper is read later. It runs from the
 * sheet's one margin to the other and ends at its last mark, so no part of it is without a name.
 * `items` [{ name, due, done, lands, lines: [words], after: [words] }], in the order of their dates; three or four of them. `due` is an outline, `done` the solid mark on the day it was
 * done, `lands` a forecast later than its date: four corners at the end of a dashed line, with its basis in `after`. One label a milestone, starting at its diamond.
 */
export const track = (w, o) => (w / env.scale < 480 ? trackDown(w, o) : trackAcross(w, o));
const said = (items, at) => `${L('On', 'في')} ${date(at)}. ${items.map((i) => `${bareWords(i.name)}: ${[...i.lines, ...(i.after ?? [])].map(bareWords).join(', ')}`).join('. ')}`;
const words = (it, parts = { name: true, lines: true, after: true }) => `<p class="t-note">${parts.name ? `<b class="b">${name(it.name)}</b>` : ''}${[...(parts.lines ? it.lines : []), ...(parts.after ? it.after ?? [] : [])].map((l) => `<span class="ln">${keep(l)}</span>`).join('')}</p>`;
const trackAcross = (w, { from, to, day: at, items }) => {
  const k = env.scale; const r = 8; const X = scale(day(from), day(to), 0, w - r - 0.5); const x = (d) => X.at(day(d)); const y = 40 * k; const now = x(at); const gap = 24;
  const first = items.map((it) => (it.done && x(it.done) - x(it.due) < r * 2 + 2 ? x(it.done) : x(it.due)) - r); const last = items.length - 1;
  /* A label starts at its diamond. The last one, when its diamond stands at the margin, ends there with it. */
  const edge = first[last] > w - 120 * k; const lw = edge ? 150 * k : w - first[last]; const cell = items.map((_, i) => (i === last ? [w - lw, lw] : [first[i], (i + 1 === last && edge ? w - lw : first[i + 1]) - first[i] - gap]));
  const tall = y + 18 + Math.max(...items.map((it, i) => heightOf(words(it), cell[i][1])));
  const svg = `${bar(0, now, y, { h: 6 })}${path(`M${now.toFixed(1)} ${y}H${(w - r).toFixed(1)}`, { line: 'var(--planned)', w: 1.5 })}${items.filter((i) => i.lands).map((i) => path(`M${(x(i.due) + r + 4).toFixed(1)} ${y}H${(x(i.lands) - r - 3).toFixed(1)}`, { line: 'var(--paper-here)', w: 4 }) + path(`M${(x(i.due) + r + 4).toFixed(1)} ${y}H${(x(i.lands) - r - 3).toFixed(1)}`, { line: 'var(--late)', w: 2.5, dash: '5 4' })).join('')}${path(`M${now.toFixed(1)} ${(y - 22 * k).toFixed(1)}V${y + 9}`, { line: 'var(--ink)', w: 2 })}${items.map((it) => `${it.done && x(it.done) - x(it.due) < r * 2 + 2 ? '' : milestone('open', x(it.due), y, r)}${it.done ? milestone('done', x(it.done), y, r) : ''}${it.lands ? milestone('late', x(it.lands), y, r) : ''}`).join('')}`;
  return host(w, tall, svg, [`<span class="lb t-small b nb" style="inset-inline-start:${(now + 8).toFixed(1)}px;top:${(y - 26 * k).toFixed(1)}px">${date(at)}</span>`, ...items.map((it, i) => lb(cell[i][0], y + 16, cell[i][1], words(it), `trk${i === last && edge ? ' at-end' : ''}`))], said(items, at));
};
/** On a phone time runs down, a day is as long as a day, and the report's own day stands at the start of the line, where no milestone's words are. */
const trackDown = (w, { from, day: at, items }) => {
  const k = env.scale; const r = 8; const col = Math.ceil(widthOf(date(at), { size: 13, weight: 600 })) + 12; const x = col + r + 1; const s0 = x + 22; const room = w - s0; const lh = (env.rtl ? 23 : 20) * k;
  const rows = items.flatMap((it) => (it.lands ? [[it.due, words(it, { name: true, lines: true }), it], [it.lands, words(it, { after: true }), it]] : [[it.done ?? it.due, words(it), it]])).map(([d, html, it]) => ({ d, html, it, h: heightOf(html, room) }));
  /* A day is never shorter than the words beside it need. */
  let per = 1.9 * k; for (let i = 1; i < rows.length; i++) per = Math.max(per, (rows[i - 1].h + 10) / (day(rows[i].d) - day(rows[i - 1].d)));
  const Y = (d) => 4 + (day(d) - day(from)) * per; const now = Y(at); const end = Y(rows.at(-1).d); const lands = items.filter((i) => i.lands);
  const svg = `${path(`M${x} 7V${now.toFixed(1)}`, { line: 'var(--ink)', w: 6, cap: 'round' })}${path(`M${x} ${now.toFixed(1)}V${end.toFixed(1)}`, { line: 'var(--planned)', w: 1.5 })}${lands.map((i) => path(`M${x} ${(Y(i.due) + r + 4).toFixed(1)}V${(Y(i.lands) - r - 3).toFixed(1)}`, { line: 'var(--paper-here)', w: 4 }) + path(`M${x} ${(Y(i.due) + r + 4).toFixed(1)}V${(Y(i.lands) - r - 3).toFixed(1)}`, { line: 'var(--late)', w: 2.5, dash: '5 4' })).join('')}${path(`M${col - 4} ${now.toFixed(1)}H${x + 11}`, { line: 'var(--ink)', w: 2 })}${rows.map(({ d, it }) => milestone(it.done ? 'done' : it.lands === d ? 'late' : 'open', x, Y(d), r)).join('')}`;
  return host(w, end + rows.at(-1).h, svg, [`<span class="lb t-small b nb" style="inset-inline-start:0;top:${(now - (env.rtl ? 10.5 : 9) * k).toFixed(1)}px">${date(at)}</span>`, ...rows.map((q) => lb(s0, Y(q.d) - lh / 2, room, q.html, 'trk'))], said(items, at));
};

/**
 * One delivery, from the day it was due to the day it was accepted. A day is a tick, always 10 apart (closer only where a screen can't hold them), so two days late is two ticks and a
 * month is a month, in this pack and in the next one. Past forty-five days nobody counts ticks: it is a bar on the project's own months. Red ends on the day it went live; the days
 * after it are the client's own review, in ink. Under the drawing the three days stand in a row, each with its mark, so no label depends on how close they fell.
 * `due`, `live`, `accepted` { on, words, note }; `from` the project's first day, for the long case.
 */
export const delivery = (w, { due, live, accepted, from }) => {
  const k = env.scale; const r = 8; const late = Math.max(0, day(live.on) - day(due.on)); const wait = accepted ? day(accepted.on) - day(live.on) : 0; const long = late + wait > 45; const lh = (env.rtl ? 23 : 20) * k; const y = lh + 30;
  const count = late ? L(`${days(late)} late`, `متأخر ${daysOf(late)}`) : L('On its day', 'في موعده'); let svg; let start = 0;
  if (long) {
    const last = accepted ?? live; const X = scale(day(from), day(last.on), 0, w - r - 0.5); const x = (d) => X.at(day(d)); start = Math.min(x(due.on) + r + 4, w - widthOf(count, { weight: 600 }) - 4);
    svg = `${bar(0, x(due.on), y - 11, { h: 6 })}${bar(x(due.on), x(live.on), y - 11, { h: 6, tone: 'var(--late)' })}${accepted ? bar(x(live.on), x(accepted.on), y - 11, { h: 6 }) : ''}${path(`M${x(live.on).toFixed(1)} ${y - 21}V${y - 1}`, { line: 'var(--ink)', w: 2.5 })}${milestone('open', x(due.on), y - 11, r)}${accepted ? milestone('done', x(accepted.on), y - 11, r) : ''}`;
  } else {
    const n = late + wait; const pitch = Math.min(10, (w - r * 4 - 10) / Math.max(n, 1)); const x0 = r * 2 + 9; const x1 = x0 + late * pitch; const x2 = x1 + wait * pitch; start = x0 - 2;
    svg = `${milestone('open', r + 0.5, y - 11, r)}${late ? ticks(0, late - 1, x0, y, { pitch, tone: 'var(--late)' }) : ''}${path(`M${(x1 - pitch + 1.25).toFixed(1)} ${y + 5}V${y - 27}`, { line: 'var(--ink)', w: 2.5 })}${wait ? ticks(0, wait - 1, x1, y, { pitch }) : ''}${accepted ? milestone('done', x2 - pitch + r + 1, y - 11, r) : ''}`;
  }
  const three = [['open', due], ['live', live], accepted && ['done', accepted]].filter(Boolean); const sign = (s) => `<svg class="sgn" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">${s === 'live' ? path('M8 1V15', { line: 'var(--ink)', w: 2.5 }) : milestone(s, 8, 8, 7)}</svg>`;
  return `${host(w, y + 8, svg, [`<span class="lb t-note b nb${late ? ' latew' : ''}" style="inset-inline-start:${start.toFixed(1)}px;top:0">${count}</span>`], three.map(([, p]) => `${bareWords(p.words)} ${date(p.on)}`).join(', ') + `, ${count}`)}<ul class="three3">${three.map(([s, p]) => `<li class="t-note">${sign(s)}<span><b class="b">${p.words}</b><span class="ln nb">${date(p.on)}</span>${p.note ? `<span class="ln">${p.note}</span>` : ''}</span></li>`).join('')}</ul>`;
};

/**
 * A fee in its shares: one bar, cut by a hair where each share falls due, solid for what has fallen due and an outline for what has not. Where the fee itself is not confirmed the bar
 * still holds, because a share needs no sum. `items` [{ share, words, met }]. On a phone each share is a row with its own length at the row's end.
 */
export const shares = (w, items) => {
  const k = env.scale; const total = items.reduce((a, i) => a + i.share, 0); const h = 10; const gap = 4; const most = Math.max(...items.map((i) => i.share));
  const piece = (x, ww, met) => (met ? `<rect x="${x.toFixed(2)}" y="0" width="${ww.toFixed(2)}" height="${h}" rx="3" fill="var(--ink)"/>` : `<rect x="${(x + 0.75).toFixed(2)}" y=".75" width="${(ww - 1.5).toFixed(2)}" height="${h - 1.5}" rx="2.5" fill="none" stroke="var(--planned)" stroke-width="1.5"/>`);
  if (w / k < 520) { /* From half again the text size the length has a line of its own, so the words keep theirs whole. */ const wide = k >= 1.5; const full = wide ? w - 1 : Math.min(112 * k, w * 0.3); return `<ol class="shlist${wide ? ' under' : ''}">${items.map((i) => `<li><span class="b num">${percent(i.share)}</span><span class="grow">${i.words}</span><svg width="${full}" height="${h}" viewBox="0 0 ${full} ${h}" class="${env.rtl ? 'turned' : ''}" aria-hidden="true">${piece(0, (full * i.share) / most, i.met)}</svg></li>`).join('')}</ol>`; }
  let x = 0; const cells = items.map((i) => { const ww = ((w + gap) * i.share) / total - gap; const c = { ...i, x, ww }; x += ww + gap; return c; }); const top = h + 10;
  const said1 = (c) => `<p class="t-note"><b class="b num" style="display:block">${percent(c.share)}</b>${c.words}</p>`; const last = cells.length - 1; const room = cells.map((c, i) => (i === last ? Math.max(c.ww, 96 * k) : Math.min(c.ww, i + 1 === last ? w - Math.max(cells[last].ww, 96 * k) - c.x : c.ww) - 6));
  return `<div data-shares>${host(w, top + Math.max(...cells.map((c, i) => heightOf(said1(c), room[i]))), cells.map((c) => piece(c.x, c.ww, c.met)).join(''), cells.map((c, i) => (i === last ? lb(w - room[i], top, room[i], said1(c), c.ww < 96 * k ? 'at-end' : '') : lb(c.x, top, room[i], said1(c)))), cells.map((c) => `${c.share}% ${bareWords(c.words)}`).join(', '))}</div>`;
};
export { shortDate };

/**
 * The same thing twice, on one scale of days. Last time is solid, against the promise it was given; this time is the room there is, an outline, and after it, dashed, how long it would
 * be if it went as it did before. Both start at the same edge, so the difference is a length.
 * `was` { name, project, days, promise, words, said }, `now` { name, project, days, words, again, who }: `again` says where the dashed part ends, `who` is the face that owns it.
 */
export const twice = (w, { was, now }) => {
  const k = env.scale; const small = w / k < 560; const lead0 = small ? 0 : 184 * k; const X = scale(0, was.days, lead0 + 1, w - 1); const at = (d) => X.at(d); const lh = (env.rtl ? 23 : 20) * k; const h = 14;
  const who = (r) => `<p class="t-note"><b class="b">${r.name}</b><span class="mute" style="display:block">${name(r.project)}</span></p>`; const wide = small ? w : lead0 - 24; const wasH = heightOf(who(was), wide); const nowH = heightOf(who(now), wide);
  /* Every height comes from the words that stand there. On a narrow page the name has its own line, then the bar's own words, the bar, and what is under it. */
  const mark = (html, room) => heightOf(`<p class="t-note">${html}</p>`, room); const promiseAt = small ? 0 : at(was.promise); const promiseRoom = w - promiseAt; const nowRoom = small ? w : w - lead0; const againH = now.again ? mark(now.again, small ? w : w - at(now.days) - 40) : 0;
  const a0 = 0; const y1 = small ? a0 + wasH + 6 + lh + 14 : lh + 18; const end1 = y1 + h / 2 + 10 + mark(was.said, promiseRoom); const b0 = Math.max(end1, small ? 0 : y1 - lh + wasH) + 26; const nowWords = `${now.who ? `<span class="who1">${now.who}</span>` : ''}${now.words}`; const nw = mark(nowWords, nowRoom); const y2 = small ? b0 + nowH + 6 + nw + 14 : b0 + nw + 14; const tall = Math.max(y2 + h / 2 + 10 + againH, small ? 0 : y2 - lh + nowH);
  const mk = (x, y) => path(`M${x.toFixed(1)} ${y - 16}V${y + 16}`, { line: 'var(--paper-here)', w: 7 }) + path(`M${x.toFixed(1)} ${y - 16}V${y + 16}`, { line: 'var(--ink)', w: 2.5 });
  const svg = `${bar(at(0), at(was.days), y1, { h })}${mk(at(was.promise), y1)}${bar(at(0), at(now.days), y2, { h, kind: 'plan', tone: 'var(--control)' })}${now.again ? `<g>${path(`M${(at(now.days) + 4).toFixed(1)} ${y2 - h / 2 + 0.75}H${(w - h / 2).toFixed(1)}a${h / 2 - 0.75} ${h / 2 - 0.75} 0 0 1 0 ${h - 1.5}H${(at(now.days) + 4).toFixed(1)}`, { line: 'var(--late)', w: 1.75, dash: '5 4' })}</g>` : ''}${mk(at(now.days), y2)}`;
  return host(w, tall, svg, [
    lb(0, small ? a0 : y1 - lh, wide, who(was)), lb(small ? 0 : lead0, y1 - h / 2 - 8 - lh, small ? w : w - lead0, `<p class="t-note b">${was.words}</p>`), lb(promiseAt, y1 + h / 2 + 10, promiseRoom, `<p class="t-note mute">${was.said}</p>`),
    lb(0, small ? b0 : y2 - lh, wide, who(now)), lb(small ? 0 : lead0, y2 - h / 2 - 8 - nw, nowRoom, `<p class="t-note">${nowWords}</p>`), now.again ? lb(small ? 0 : at(now.days) + 40, y2 + h / 2 + 10, small ? w : w - at(now.days) - 40, `<p class="t-note">${now.again}</p>`, small ? '' : 'at-end') : '',
  ], `${was.name}: ${bareWords(was.words)}. ${bareWords(was.said)}. ${now.name}: ${bareWords(now.words)}. ${bareWords(now.again ?? '')}`);
};
