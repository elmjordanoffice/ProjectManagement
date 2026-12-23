/**
 * The chain of faces: who has it, what is late, and what stands behind it.
 * Late work comes first, the one that holds the most before the rest (the app's own order, never a person's lateness); each late row's ticks are the days since its date and end at
 * today. The rows join at the thing they both hold up. Hollow stones are the commitments that wait.
 * On a good day it is the same drawing, resolved: finished work has its solid stone where the late ticks stood, the lines are solid, and ink ticks count the days it was early.
 */
import { forms, marks, most as limit } from '../tokens.mjs';
import { L, day, between, date, env, nameLines, set } from '../lib/env.mjs';
import { linesOf } from '../lib/measure.mjs';
import { frame, label, path, vline, hline } from './frame.mjs';
import { ticks, face, stoneAt, milestone } from './marks.mjs';
import { note } from './bars.mjs';

const P = marks.tick.pitch;
/** Hollow stones in rows of five, the way a person counts them; past twenty nobody counts, so the number stands alone. */
const waiting = (n, x, y, per = 5, dx = 21, dy = 17) => (n > limit.stones ? '' : Array.from({ length: n }, (_, i) => stoneAt('open', x + 8 + (i % per) * dx, y + 11 + Math.floor(i / per) * dy)).join(''));
const nm = () => set(16, 22);
/** A late task opens from its name: the name is the link and the whole row, its ticks included, is what is pressed. So it is read out once. `box` is the row's own box from the name's corner. */
const rowText = (r, link) => `${link ? `<a href="#" class="hold" data-holds="${link.holds}" style="${link.box}"><span class="nm two" style="${nm()}">${r.name}</span></a>` : `<span class="nm two" style="${nm()}">${r.name}</span>`}<span class="t-note mute" style="display:block">${r.note}</span>`;
const under = (r) => `<span class="t-note"><b class="b latew">${r.lateWords}</b><span class="mute">${L(', due', '، والموعد')} ${date(r.due)}</span></span>`;
const tallOf = (name, lines, w) => Math.min(nameLines(), linesOf(name, w, { size: 16, weight: 600 })) * 22 * env.scale + lines.reduce((a, l) => a + linesOf(l, w, { weight: 600 }) * note(), 0);
const step = (t) => `<span class="nm" style="display:block;${nm()}">${t.name}</span>${t.lines.map((l) => `<span class="t-note mute bal" style="display:block">${l}</span>`).join('')}`;
const more = (n) => L(`${n} more late tasks`, `${n % 100 >= 3 && n % 100 <= 10 ? `${n} مهام متأخرة` : `${n} مهمة متأخرة`} أخرى`);

/**
 * `late` [{id,who,name,plain,note,due,lateWords}] or, finished, [{id,who,name,plain,note,done}]; `then` [{id,who,name,lines,short,done}];
 * `wait` {n,words}; `aside` {n,words,long,from}; `early` {days, from, due} when the last step was finished before its date.
 */
export function chain(w, { late: all, then, wait, aside, today, early }) {
  const k = env.scale; const late = all.slice(0, limit.late); const rest = all.length - late.length;
  if (w / k < forms.chain[0]) return tall(w, { late, rest, then, wait, aside, today, early });
  const wide = w / k >= forms.chain[1]; const F = 48; const x0 = !wide && late.length > 1 ? 12 : 0; const textAt = x0 + F + 14; const most = Math.max(0, ...late.filter((r) => !r.done).map((r) => between(r.due, today)));
  /* Past the width it needs, the words get the room first and the drawing stops growing. */
  const W = Math.min(w, 1240); const spare = wide ? W - 1064 : 0; const now = wide ? 508 + Math.max(0, spare) * 0.36 : w - 6; const textW = now - (most ? most * P + 24 : 190) - textAt; const rowH = (wide ? 116 : 98) * k;
  const lane = (i) => 26 + i * rowH; const last = lane(late.length - 1);
  let svg = ''; const labels = []; const g = (id, inner) => `<g data-lane="${id}">${inner}</g>`; const wire = { line: 'var(--planned)', w: 1.5 }; const solid = { line: 'var(--ink)', w: 2.25 }; const wireOf = (r) => (r?.done ? solid : wire);
  /* What each late task holds: everything in the main line, and the ones that wait on it alone. */
  const holds = (r) => [r.id, 'main', 'wait', ...then.map((t) => t.id), aside?.from === r.id && 'aside'].filter(Boolean).join(' ');
  late.forEach((r, i) => {
    const y = lane(i); labels.push(`<div class="lb who" data-lane="${r.id}" style="top:${y - 24}px;inset-inline-start:${x0}px">${face(r.who[0], r.who[2])}</div>`, label(textAt, y - 24, rowText(r, r.done ? null : { holds: holds(r), box: `--s:${-textAt - 8}px;--w:${now + 8}px;--h:${(env.rtl ? 78 : 74) * k}px` }), { w: textW, lane: r.id }));
    if (r.done) { svg += g(r.id, stoneAt('done', now - 10, y + 7, 1.35)); labels.push(label(now - 30, y - note() / 2, `<span class="t-note mute nb">${r.done}</span>`, { w: 180, a: 'end', lane: r.id })); return; }
    const n = between(r.due, today); svg += g(r.id, ticks(day(r.due), n, now - n * P, y + 11, { tone: 'var(--late)' }));
    labels.push(label(now - 4, y + 18, under(r), { w: 230 * k, a: 'end', lane: r.id }));
  });
  if (rest) { const y = last + rowH * 0.92; svg += Array.from({ length: Math.min(rest, limit.stones) }, (_, i) => stoneAt('late', now - 8 - i * 14, y + 8)).join(''); labels.push(label(textAt, y - note() / 2, `<span class="t-note b">${more(rest)}</span>`, { w: 220 * k })); if (wide) svg += path(`M${now + 14} ${y}H${now + 32}q10 0 10 -10V${last + 10}q0 -10 10 -10`, wire); }
  if (most) { svg += vline(now + 1, lane(0) - 16, last + 16, { line: 'var(--today)', w: 2, cap: 'round' }); labels.push(label(now + 1, lane(0) - 42, `<span class="t-small todayw b">${L('Today', 'اليوم')}</span>`, { w: 60 * k, a: wide ? 'mid' : 'end' })); }
  /* On the steps' own two baselines. */
  const waits = `<span class="nm" style="display:block;${nm()}">${wait.words[0]}</span><span class="mute t-note" style="display:block">${wait.words[1]}</span>`;
  /* The days it was early: solid ticks from the day it was done to the diamond of its date. */
  const ahead = (a, b, y) => { const gap = Math.min(12, (b - a) / (early.days + 1)); const x0 = a + (b - a - early.days * gap) / 2; svg += g('early', ticks(day(early.from), early.days, x0, y + 11, { pitch: gap }) + milestone('open', x0 + early.days * gap + 5, y, 6.5)); labels.push(label((a + b) / 2, y - 26 - note(), `<span class="t-note nb"><b class="b">${early.words}</b></span>`, { w: 130 * k, a: 'mid' })); };
  if (wide) {
    const x1 = now + 92; const gap = Math.max(0, spare) * 0.32; const xs = [x1, x1 + 184 + gap]; const end = xs[1] + 176 + gap; const y = last; const stepW = [168 + gap, 166 + gap];
    if (aside) {
      const y0 = lane(late.findIndex((r) => r.id === aside.from));
      svg += g('aside', hline(now + 14, end - 10, y0, wire) + waiting(aside.n, end, y0 - 6));
      /* The words end on the page's own edge, under the stones they count. */
      labels.push(label(W, y0 + 14, `<span class="t-note"><b class="b">${aside.words[0]}</b> <span class="mute">${aside.words[1]}</span></span>`, { w: 420, a: 'end', lane: 'aside' }));
    }
    late.slice(0, -1).forEach((r, i) => { svg += g(r.id, path(`M${now + 14} ${lane(i)}H${now + 32}q10 0 10 10V${y - 10}q0 10 10 10`, wireOf(r))); });
    svg += g('main', hline(now + 14, xs[0] - 10, y, wireOf(late.at(-1))));
    then.forEach((t, i) => {
      const a = xs[i] + F + 10; const next = i + 1 < then.length ? xs[i + 1] - 10 : end - 14;
      if (early && i + 1 === then.length) ahead(a, next, y); else svg += g(t.id, hline(a, next, y, wireOf(t)));
      labels.push(`<div class="lb" data-lane="${t.id}" style="top:${y - F / 2}px;inset-inline-start:${xs[i]}px">${face(t.who[0], t.who[2])}</div>`, label(xs[i], y + 34, step(t), { w: stepW[i], lane: t.id }));
    });
    svg += g('wait', waiting(wait.n, end, y - 27)); labels.push(label(end, wait.n > limit.stones ? y - 14 : y + 34, waits, { w: 120 * k, lane: 'wait' }));
    const lines = then.map((t, i) => tallOf(t.name, t.lines, stepW[i])); return frame({ w, h: Math.max(y + 38 + Math.max(...lines), rest ? last + rowH + 20 : 0), svg, labels, alt: null });
  }
  /* Tablet: the late rows across the page, then what they hold up on a second line. The faces stand 12 in, so the line that passes them runs down the column's own edge. */
  const y = last + (rest ? rowH * 0.92 : 0) + 96 * k; const xs = [x0, w * 0.36]; const end = w * 0.72; const stepW = w * 0.31;
  svg += g('main', path(`M${x0 + F / 2} ${last + 34}V${y - F / 2 - 8}`, wireOf(late.at(-1)))) + late.slice(0, -1).map((r, i) => g(r.id, outer(lane(i), last + 50, x0 + F / 2, wireOf(r), x0))).join('');
  then.forEach((t, i) => {
    const a = xs[i] + F + 10; const next = i + 1 < then.length ? xs[i + 1] - 10 : end - 12; if (early && i + 1 === then.length) ahead(a, next, y); else svg += g(t.id, hline(a, next, y, wireOf(t)));
    labels.push(`<div class="lb" data-lane="${t.id}" style="top:${y - F / 2}px;inset-inline-start:${xs[i]}px">${face(t.who[0], t.who[2])}</div>`, label(xs[i], y + 34, step(t), { w: stepW, lane: t.id }));
  });
  svg += g('wait', waiting(wait.n, end, y - 27)); labels.push(label(end, y + 34, waits, { w: w - end, lane: 'wait' })); const two = y + 34 + (env.rtl ? 28 + 23 : 24 + 20) * k + 12;
  if (aside) { svg += g('aside', waiting(aside.n, end, two)); labels.push(label(end + aside.n * 21 + 4, two, `<span class="t-note mute">${aside.words[1]}</span>`, { w: w - end - aside.n * 21 - 4, lane: 'aside' })); }
  const lines = then.map((t) => tallOf(t.name, t.lines, stepW)); const side = aside ? two - y - 34 + linesOf(aside.words[1], w - end - aside.n * 21 - 4) * note() : 0;
  return frame({ w, h: y + 38 + Math.max(...lines, side), svg, labels });
}

/**
 * Two late tasks stand one above the other but neither waits on the other. The first one's line leaves on the outer side,
 * passes the ones below it and joins theirs before the thing they both hold up. It needs 11 points outside the faces (`x0`): on a phone the card's own margin holds them.
 */
const outer = (from, to, x, o, x0 = 0) => path(`M${x0 - 3} ${from}q-8 0 -8 8V${to - 8}q0 8 8 8H${x}`, o);

/** A phone's chain stands up: late work, then the line down to what waits. */
function tall(w, { late, rest, then, wait, aside, today, early }) {
  const k = env.scale; const F = 40; const at = F + 12; const room = w - at; const wire = { line: 'var(--planned)', w: 1.5 }; const solid = { line: 'var(--ink)', w: 2.25 }; const gap = env.rtl ? 14 : 15; const mids = [];
  const most = Math.max(1, ...late.filter((r) => !r.done).map((r) => between(r.due, today))); const words = 92 * k; const beside = (room - words) / most >= 3; const pitch = Math.min(6, (beside ? room - words : room) / most); let y = 0; let svg = ''; const labels = [];
  const face40 = (who, top) => `<div class="lb" style="top:${top}px;inset-inline-start:0"><span class="face f-${who[2]}" style="--s:${F}px" aria-hidden="true">${who[0]}</span></div>`;
  const text = (r, lines) => `<span class="nm two" style="${nm()}">${r.name}</span>${lines.map((l) => `<span class="t-note mute" style="display:block">${l}</span>`).join('')}`;
  late.forEach((r) => {
    const h = tallOf(r.name, [r.note, r.done].filter(Boolean), room); labels.push(face40(r.who, y), label(at, y - 1, text(r, [r.note, r.done && `${r.done}`].filter(Boolean)), { w: room })); mids.push(y + F);
    if (r.done) { y += Math.max(F, h) + gap; return; }
    const n = between(r.due, today); svg += ticks(day(r.due), n, at, y + h + 26, { pitch, tone: 'var(--late)' });
    labels.push(label(beside ? at + n * pitch + 8 : at, beside ? y + h + 15 - note() / 2 : y + h + 30, `<b class="b latew t-note nb">${r.lateWords}</b>`, { w: beside ? 120 * k : room })); y += h + 26 + (beside ? 0 : note() + 4) + gap;
  });
  if (rest) { labels.push(label(at, y - 4, `<span class="t-note b">${L('and ', 'و')}${more(rest)}</span>`, { w: room })); y += note() + gap - 4; }
  const tops = then.map((t) => { const top = y; labels.push(face40(t.who, top), label(at, top - 1, text(t, [t.short]), { w: room })); y += Math.max(F, tallOf(t.name, [t.short], room)) + gap; return top; });
  let from = [tops.at(-1) + F + 2, y + 2];
  if (early) { const p = Math.min(10, (room - 130 * k) / (early.days + 1)); svg += ticks(day(early.from), early.days, at, y + 17, { pitch: p }) + milestone('open', at + early.days * p + 7, y + 7, 6.5); labels.push(label(at + early.days * p + 22, y + 7 - note() / 2, `<b class="b t-note nb">${early.words}</b>`, { w: 130 * k })); y += 34; from[1] = y + 2; }
  /* On one row a stone needs 18 points; where fifteen can't have them they stand in two rows. */
  const num = wait.n > limit.stones; const rowOf = (w - 4) / wait.n < 18 ? Math.ceil(wait.n / 2) : wait.n; const lines = num ? 0 : Math.ceil(wait.n / rowOf); svg += waiting(wait.n, 2, y + 4, rowOf, Math.min(20.6, (w - 4) / rowOf)); y += lines * 17 + 7;
  const last = `<b class="b">${wait.words[0]}</b> <span class="mute">${wait.words[1]}${aside ? L(`, and ${aside.long}`, `، و${aside.long}`) : ''}</span>`; labels.push(label(0, y, `<span class="t-note" style="display:block">${last}</span>`, { w })); y += linesOf(last, w, { weight: 600 }) * note();
  const join = tops[0] - 12; late.slice(0, -1).forEach((r, i) => { svg += outer(mids[i] - F / 2, join, F / 2, r.done ? solid : wire); });
  const stops = [[null, mids.at(-1) + 4, late.at(-1)], ...tops.map((t, i) => [t - 4, t + F + 2, then[i]])]; for (let i = 0; i + 1 < stops.length; i++) svg += vline(F / 2, stops[i][1], stops[i + 1][0], stops[i][2].done ? solid : wire);
  svg += vline(F / 2, ...from, wire); return frame({ w, h: y, svg, labels });
}
