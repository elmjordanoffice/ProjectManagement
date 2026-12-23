/** Arrangements these pages share: the first part of a brief, a page's ways, dated rows, a fortnight to pick a day from. Everything in them is the kit's. */
import { env, L, phone, typed, date, shortDate, weekday, day, iso, isOff } from '../lib/env.mjs';
import { widthOf } from '../lib/measure.mjs';
import { attrs, icon } from '../lib/html.mjs';
import { lead, caret, act } from '../parts/controls.mjs';
import { face, stone, stones } from '../draw/marks.mjs';

const bare = (html) => String(html).replace(/<span class="sr">.*?<\/span>/g, '').replace(/<[^>]+>/g, '');
/**
 * The first part of a brief: who or where on the left, what the page has to say about itself at the end, the large thing, and one line under it only when the form is a
 * forecast. A phone says the same fact as a desktop: at the end of the first line, or in small words straight under the large ones where the two don't fit on one line.
 * `phoneEnd` is a shorter way to say it there. `lines` may be made of parts that aren't words (a stone), so it is html.
 */
export const opening = ({ name, end = '', phoneEnd = end, lines, under = '', body = '', pageNamed = true, warm }) => {
  const small = phone(); const both = small && phoneEnd && widthOf(bare(name), { size: 14, weight: 500 }) + widthOf(bare(phoneEnd), { size: 14 }) + ([...phoneEnd.matchAll(/<svg[^>]*? width="([\d.]+)"/g)].reduce((s, m) => s + Number(m[1]) + 10, 18)) > innerWidth - 40; const below = both ? phoneEnd : ''; const first = both ? '' : phoneEnd;
  const top = small ? (pageNamed ? `<p class="named t-note"><span class="m5">${name}</span>${first ? `<span class="mute">${first}</span>` : ''}</p>` : `<p class="named t-note"><span class="m5">${name}</span>${first ? `<span>${first}</span>` : ''}</p>`) : `<header class="mast"><span class="t-body b">${name}</span>${warm ? `<span class="t-body mute">${warm}</span>` : ''}${end ? `<span class="end t-note${pageNamed ? ' mute' : ''}">${end}</span>` : ''}</header>`;
  return `<section class="wrap"${small ? ' style="padding-top:12px"' : ''}><div class="in">${top}${lead(lines)}${below ? `<p class="t-note mute" style="margin-top:8px">${below}</p>` : ''}${under ? `<p class="t-body mute bal under" style="margin-top:8px;max-width:760px">${under}</p>` : ''}${body}</div></section>`;
};
/** A large thing that is a status: its stone stands before its word, on the word's own line, at the size Report gives it. */
export const seenLine = (state, words) => `<span style="display:flex;align-items:center;gap:.28em">${stone(state, phone() ? 1.7 : 2.7)}${words}</span>`;
export const draw = (name, top = 28, cls = '') => `<div data-draw="${name}"${cls ? ` class="${cls}"` : ''} style="margin-top:${phone() ? Math.min(top, 20) : top}px"></div>`;
export const acts = (html, top = 24) => `<div class="acts" style="margin-top:${top}px">${html}</div>`;
export const band = (body) => `<section class="wrap band" style="margin-top:${phone() ? 36 : 48}px"><div class="in">${body}</div></section>`;
export const sec = (body, tight) => `<section class="wrap sec${tight ? ' tight' : ''}"><div class="in">${body}</div></section>`;
/** Two columns where the content is wide enough, one under the other below. `left` of twelve. */
/** Two columns from 900 of content, one below. `halves` keeps two short lists beside each other on a tablet too. */
export const two = (a, b, left = 7, pad = 40, { halves } = {}) => (halves && !env.wide && !phone() ? `<div class="halves"><div>${a}</div><div>${b}</div></div>` : env.wide ? `<div class="cols"><div class="c${left}">${a}</div><div class="c${12 - left}" style="padding-inline-start:${pad}px">${b}</div></div>` : `<div class="pile">${a}${b}</div>`);
/** Text tabs. */
export const seg = (name, items, chosen, label) => `<div class="seg" role="group" aria-label="${label}">${items.map(([id, w]) => `<button aria-pressed="${id === chosen}" data-do="${name}:${id}" data-key="${name}:${id}"><span>${w}</span></button>`).join('')}</div>`;
/** A dated row that opens from its name. `at` is a day or words. The day is ink; `late` is the lateness in words, in red, before the note. `end` stands at the row's end. */
export const dated = ({ at, name, note = '', end = '', to = '#', late, face: who }) => `<li><div class="row by"><b class="when${/^\d{4}-/.test(at) ? ' nb' : ''}">${/^\d{4}-/.test(at) ? shortDate(at) : at}</b>${who ? face(who[0], who[2], 'small') : ''}<span class="grow">${to === null ? `<span class="nm two" data-lines="${env.scale > 1.3 ? 9 : 4}">${name}</span>` : `<a class="${/<bdi/.test(name) ? 'two' : 'whole'} stretch" data-lines="${env.scale > 1.3 ? 9 : 4}" href="${to}" style="font-weight:600"><span class="bal">${name}</span></a>`}${note || late ? `<span class="t-note mute" style="display:block">${late ? `<b class="b latew nb">${late}</b>${note ? ' · ' : ''}` : ''}${note}</span>` : ''}${end && phone() ? `<span class="acts" style="margin-top:4px">${end}</span>` : ''}</span>${end && !phone() ? `<span class="endat">${end}</span>` : ''}</div></li>`;
/** The day of something the contract dates twice, for a column of days. */
export const eitherDay = () => L('15 or <span class="nb">22 Jun</span>', '15 أو <span class="nb">22 يونيو</span>');
/** A row with a figure at its end. */
export const facts = (items) => `<ul class="rows">${items.map(([name, words, end, to = '#']) => `<li>${to === null ? '<div class="row">' : `<a class="row" href="${to}">`}<span class="grow"><span class="nm" style="font-weight:500">${name}</span>${words ? `<span class="t-note mute" style="display:block">${words}</span>` : ''}</span>${end ? `<span class="t-note" style="text-align:end;flex:none;max-width:52%">${end}</span>` : ''}${to === null ? '</div>' : `${caret()}</a>`}</li>`).join('')}</ul>`;

/**
 * A fortnight to pick one day from: weeks of seven, Sunday first, each day a button of 44 or more. A day off can still be picked, and stands back. What is before today isn't
 * offered. The weekdays keep one size and grow shorter as letters grow: whole names, then their short form, then a letter; the reader always hears the day's whole name.
 * `row` is the first week alone, from today, for a phone where the answer has to be sent from the first screen; its last cell opens the rest. In the app each week is a row of seven cells.
 */
const WEEKDAYS = () => (env.lang === 'ar' ? [['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'], ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'], ['ح', 'ن', 'ث', 'ر', 'خ', 'ج', 'س']] : [['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], ['S', 'M', 'T', 'W', 'T', 'F', 'S']]);
export const fortnight = (name, { today, chosen, weeks = 3, label, row = false }) => {
  const from = day(today); const start = row ? from : from - new Date(`${today}T00:00Z`).getUTCDay(); const cells = Array.from({ length: row ? 7 : weeks * 7 }, (_, i) => iso(start + i)); const cell = (Math.min(420, innerWidth - (phone() ? 40 : 80)) - 12) / 7; const [full, short, one] = WEEKDAYS(); const big = 13 * Math.min(env.scale, 1.3);
  const [names, cap] = [[full, big], [short, big], [short, 15], [one, big]].find(([set, size]) => size <= big && set.every((d) => widthOf(d, { size }) / env.scale + 3 <= cell)) ?? [one, big]; const dow = (i) => names[row ? new Date(`${cells[i]}T00:00Z`).getUTCDay() : i];
  return `<div class="fort${row ? ' one' : ''}" role="radiogroup" aria-label="${label}">${[0, 1, 2, 3, 4, 5, 6].map((i) => `<span class="mute hdr" style="font-size:${cap}px" aria-hidden="true">${dow(i)}</span>`).join('')}${cells.map((d, i) => {
    if (d < today) return '<span></span>'; const n = Number(d.slice(8)); const first = n === 1 || (row && !i);
    return `<button role="radio" class="dayb${isOff(day(d)) ? ' off7' : ''}${d === today ? ' now' : ''}" aria-checked="${chosen === d}" tabindex="${chosen === d || ((!chosen || !cells.includes(chosen)) && d === today) ? 0 : -1}" data-do="${name}:${d}" data-key="${name}:${d}" aria-label="${weekday(d)} ${date(d)}"><span class="num">${n}</span>${n === 1 && first && d !== today ? `<small style="font-size:${cap}px">${date(d, true).split('\u00a0')[1]}</small>` : ''}</button>`;
  }).join('')}</div>`;
};
/** One line of a person or a party with its stone, for lists of projects. */
export const stateWord = (state, words) => `<span class="st2 t-note">${stones([state])}<span${state === 'risk' ? ' class="riskw m5"' : state === 'late' ? ' class="latew m5"' : ''}>${words}</span></span>`;
/** A plain row that opens something: words, and its caret. */
export const wayRow = (words, note = '', to = '#') => `<li><a class="row" href="${to}"><span class="grow"><span class="nm" style="font-weight:500">${words}</span>${note ? `<span class="t-note mute" style="display:block">${note}</span>` : ''}</span>${caret()}</a></li>`;

/**
 * One list across several projects: when, what and for which project, and the one thing to do about it at the row's end. The project stands as its own name over the
 * matter, never as a colour. The day is ink; what is late says so in words and in red, under it. `proof` is a small drawing of the matter. On a phone the action stands under
 * the words.
 */
export const across = (items) => `<ol class="across">${items.map(({ when, late, project, name, note = '', end = '', proof = '' }) => `<li><span class="w"><b class="b nb">${when}</b>${late ? `<b class="t-note b latew nb">${late}</b>` : ''}${phone() ? `<span class="t-small mute">${project}</span>` : ''}</span><div class="m">${phone() ? '' : `<span class="t-small mute">${project}</span>`}<h2 class="nm two" data-lines="3">${name}</h2>${note ? `<p class="t-note mute">${note}</p>` : ''}${proof}</div><div class="acts">${end}</div></li>`).join('')}</ol>`;
/**
 * A small table: a row a thing, a column a fact, no lines but the hairlines. `num` are columns of figures: tabular, units under units on the column's right edge in both
 * languages, under a head on the same edge; their unit is in the head, never beside each figure. On a phone each row stands as its name and its facts, two by two.
 */
export const grid = (cols, rows, o = {}) => { const cls = (i) => (o.num?.includes(i) ? ' class="fig"' : o.end?.includes(i) ? ' class="e"' : ''); return phone() && !o.keep ? `<div class="pile" style="gap:22px">${rows.map(([name, ...cells]) => `<section><h3 class="nm">${name}</h3><dl class="facts2">${cols.slice(1).map((c, i) => `<div><dt class="t-small mute">${c}</dt><dd class="t-note">${cells[i]}</dd></div>`).join('')}</dl></section>`).join('')}</div>`
  : `<table class="tab"${o.label ? ` aria-label="${o.label}"` : ''}><thead><tr>${cols.map((c, i) => `<th scope="col"${cls(i)}>${c}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, i) => (i ? `<td${cls(i)}>${c}</td>` : `<th scope="row">${c}</th>`)).join('')}</tr>`).join('')}</tbody></table>`; };
/** What a repeated button is about, for whoever hears it and doesn't see its row: after the word that is seen, so a voice can still ask for that word. */
export const about = (words) => `<span class="sr">${L(' ', ' ')}${words}</span>`;
/** A sum a person can check by hand. It breaks only after a sign, so with large letters each figure keeps its sign and none leaves the screen. */
export const worked = (parts, result) => `<bdi dir="ltr" class="calc num">${parts.map((p) => `<span>${p}</span>`).join(' ')} <span>= <b class="b">${result}</b></span></bdi>`;
/** The words of a list that is a rule or a way, one after the other. They are nobody's state, so they have numbers and no stones. Where one is `now`, its line is the heavy one. */
export const steps = (items, now = -1) => `<ol class="way4${items.length === 3 ? ' n3' : ''}">${items.map(([name, words], i) => `<li${i === now ? ' class="now" aria-current="step"' : ''}><span class="n4 num" aria-hidden="true">${i + 1}</span><span><b class="t-body b" style="display:block">${name}</b>${words ? `<span class="t-note mute">${words}</span>` : ''}</span></li>`).join('')}</ol>`;
/** Someone, with their face, what they are here, and what can be done with them at the end of the row. */
export const person = (who, words, end = '', size = 'small') => `<div class="who">${face(who[0], who[2], size)}<span class="grow" style="min-width:0"><span class="nm" style="display:block">${typed(who[1])}</span>${words ? `<span class="t-note mute" style="display:block">${words}</span>` : ''}</span>${end}</div>`;
