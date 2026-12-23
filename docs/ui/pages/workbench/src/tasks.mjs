/** Tasks: the same work as the Schedule, by who does it and whether it can start. A workbench with four views: mine, the list, the board, and each person's weeks. */
import { env, L, phone, typed, shortDate, date, day, between, days, daysOf, percent, count, annex, line } from '../../../kit/lib/env.mjs';
import { icon } from '../../../kit/lib/html.mjs';
import { act, go, second, done as doneLine } from '../../../kit/parts/controls.mjs';
import { columns } from '../../../kit/tokens.mjs';
import { milestone, stones } from '../../../kit/draw/marks.mjs';
import { bench, words, tool, drop, menu, named, keepPlace } from '../../../kit/workbench/bench.mjs';
import { byRow, inPhase, work, lateNow, behind, dueSaid, realDays } from '../../../kit/workbench/gantt.mjs';
import { stateCell, lateLine, lateSaid, ownDue, landsLine } from '../../../kit/workbench/state.mjs';
import { givenDay, giving } from '../../../kit/workbench/given.mjs';
import { table, edges } from '../../../kit/workbench/table.mjs';
import { TASKS } from '../../../kit/workbench/schedule.mjs';
import { WAITS, ORDER } from '../../../kit/workbench/waiting.mjs';
import { WEEKS, LOAD, loadRow, peak, scaleWeeks } from '../../../kit/workbench/load.mjs';
import { faceOf, faces, person, nameOf } from '../../../kit/workbench/people.mjs';
import { column, under, cardMenu, share, who, nm, stoned } from '../../../kit/workbench/board.mjs';

const open = work.filter((t) => t.done < 100); const can = work.filter((t) => t.can); const going = work.filter((t) => t.done > 0 && t.done < 100); const over = work.filter((t) => t.done === 100); const waiting = open.filter((t) => !t.can && !t.done);
const MINE = (k) => work.filter((t) => t.people.includes(k)); const KEEP = { all: work, late: lateNow, can, behind };
const room = () => env.width - columns[env.size === 'desktop' && env.rail ? 'railed' : env.size].start - (phone() ? 20 : 24);
const shown = (s) => KEEP[s.show].filter((t) => !s.person || t.people.includes(s.person));
const FILTERS = () => [['all', L('All', 'الكل'), work.length], ['late', L('Late', 'متأخرة'), lateNow.length, 'latew'], ['behind', L('Should have started', 'كان مقررًا أن تبدأ'), behind.length], ['can', L('Can start', 'يمكن أن تبدأ'), can.length]];
const filters = (s) => words('show', FILTERS(), s.show, { label: L('Show', 'العرض') });
/** The people, in the Schedule's order: a tap leaves only that person's work. */
const roster = (s) => `<div class="roster" role="group" aria-label="${L('Whose work', 'عمل مَن')}">${ORDER.map((k) => `<button aria-pressed="${s.person === k}" data-do="person:${k}" data-key="person:${k}" title="${nameOf(k)}">${faceOf(k)}<span class="sr">${nameOf(k)}</span></button>`).join('')}</div>`;
const more = (s) => menu('filter', [...(phone() ? [...FILTERS().map(([k, name, n]) => ({ name: `${name} <span class="mute num">${n}</span>`, to: `show:${k}`, on: s.show === k })), null] : []), ...[[L('Party', 'الطرف')], [L('Phase', 'المرحلة')], [L('Due', 'الاستحقاق')], [L('Decides the end date', 'تحدد تاريخ النهاية')], null, [L('Group by phase', 'تجميع حسب المرحلة')], [L('Save this view', 'حفظ هذا العرض')]].map((i) => i && { name: i[0] })]) + menu('move', [[L('Not started', 'لم تبدأ')], [L('In progress', 'قيد التنفيذ')], [L('Done', 'مكتملة')]].map(([name]) => ({ name }))) + menu('more', [{ name: L('Paste rows from Excel', 'لصق صفوف من Excel'), icon: 'UploadSimple' }, { name: L('Export to Excel', 'تصدير إلى Excel'), icon: 'DownloadSimple' }, { name: L('Choose several', 'اختيار عدة مهام'), icon: 'ListChecks' }]);

/* ---- the list: phases, each with its own state ---- */
const CLOSES = { 1: 4, 5: 10, 11: 17, 19: 24, 25: 31 };
/** A phase's tasks as the kit's own stones on one foot: done lies flat, late stands, should have started sits up, an outline is to come. */
const order = (t) => (t.done === 100 ? 0 : t.late ? 1 : t.behind ? 2 : 3);
const pieces = (p) => { const all = [...inPhase(p)].sort((a, b) => order(a) - order(b)); const n = (k) => all.filter((t) => order(t) === k).length; return stones(all.map((t) => ['done', 'late', 'risk', 'open'][order(t)]), { k: 0.72, gap: 4, still: true, alt: L(`${n(0)} of ${all.length} done, ${n(1)} late${n(2) ? `, ${n(2)} should have started` : ''}`, `اكتمل ${n(0)} من ${all.length}، والمتأخر ${n(1)}${n(2) ? `، وكان مقررًا أن يبدأ ${n(2)}` : ''}`) }); };
/** The date a folded phase closes on. An open phase shows it as its last row, so it isn't said twice. A promised date is an outline, met or missed. */
const closing = (p) => { const t = byRow[CLOSES[p.n]]; if (!t) return ''; return `<span class="t-note mute ends"><svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">${milestone(t.done === 100 ? 'done' : 'open', 7, 7, 5)}</svg><span>${typed(t.name)}${t.done === 100 ? '' : `<span class="mute"> · ${L(`due ${dueSaid(t)}`, `الاستحقاق ${dueSaid(t)}`)}</span>`}</span></span>`; };
const heads = (t) => WAITS[t.n]?.filter((n) => byRow[n].done < 100) ?? [];
const waitsFor = (t) => { const b = heads(t); if (!b.length || t.done === 100) return ''; const k = [...new Set(b.flatMap((n) => byRow[n].people))]; return `<span class="wf">${faceOf(k[0])}<span class="two t-small">${typed(byRow[b[0]].name)}</span></span>`; };
/** The day a row is due, and under it where the plan has it when that is after it. */
/** A phase that is over says the days it really took, as the Schedule does. */
const spanOf = (p) => { const [a, b] = realDays(p); return L(`${shortDate(a)} to ${shortDate(b)}`, `من ${shortDate(a)} إلى ${shortDate(b)}`); };
const dueCell = (t) => `${shortDate(t.on)}${ownDue(t) && env.size === 'desktop' ? `<small class="t-small nb mute">${L(`planned ${shortDate(t.to)}`, `المخطط ${shortDate(t.to)}`)}</small>` : ''}`;
const tickOf = (t) => `<button class="dtick" role="checkbox" aria-checked="${t.done === 100}" aria-label="${L(`Done: ${t.name}`, `مكتملة: ${t.name}`)}" data-do="tick:${t.n}" data-key="tick:${t.n}">${icon('CheckBold', { size: 12 })}</button>`;
const asList = (s) => {
  const rows = shown(s); const mid = env.size === 'tablet'; const filtered = s.show !== 'all' || s.person;
  const groups = TASKS.filter((t) => t.kind === 'phase' && inPhase(t).some((c) => rows.includes(c))).map((p) => { const shut = !filtered && s.folded.includes(p.n); return {
    head: `<button class="g-fold" data-do="fold:${p.n}" data-key="fold:${p.n}" aria-expanded="${!shut}">${icon(shut ? 'CaretRightBold' : 'CaretDownBold', { size: 12, flip: shut })}<b class="t-body b">${typed(p.name)}</b></button>${pieces(p)}<span class="t-note mute nb">${spanOf(p)}</span>${mid || !shut ? '' : closing(p)}${tool(`addto:${p.n}`, 'PlusBold', L(`Add a task to ${p.name}`, `إضافة مهمة إلى ${p.name}`))}`,
    rows: shut ? [] : inPhase(p).filter((t) => rows.includes(t)).map((t) => ({ ...t, id: t.n, plain: t.name })) }; });
  const cols = [{ key: 'tk', name: `<span class="sr">${L('Done', 'مكتملة')}</span>`, w: 40, pin: true, tick0: true, plain: true, html: tickOf }, { key: 'name', name: L('Task', 'المهمة'), w: mid ? 194 : 250, pin: true, main: true, grow: true, html: (t) => `<button class="rn two" data-do="open:${t.n}" data-key="open:${t.n}">${typed(t.name)}</button>` },
    { key: 'state', name: L('State', 'الحالة'), w: mid ? 232 : 252, html: (t) => stateCell(t) }, { key: 'on', name: L('Due', 'الاستحقاق'), w: mid ? 90 : 130, end: true, html: dueCell }, { key: 'who', name: L('Person', 'المسؤول'), w: 188, html: (t) => (mid ? faces(t.people) : person(t.people)) }, ...(mid ? [] : [{ key: 'wait', name: L('Waits for', 'بانتظار'), w: 230, html: waitsFor }])].map((c) => (mid && c.key === 'who' ? { ...c, w: 96 } : c));
  return table({ label: L('Every task, by phase', 'كل المهام حسب المرحلة'), cols, groups, room: room(), sort: null });
};

/* ---- the board ---- */
const card = (t, o = {}) => `<article class="tc" data-id="${t.n}">${cardMenu(t.n, t.name)}<button class="tc-n t-body m5 two" data-do="open:${t.n}" data-key="open:${t.n}">${nm(t.name)}</button>${o.body ?? ''}<div class="tc-f">${who(t.people)}<span class="t-note nb">${o.end ?? ''}</span></div></article>`;
const moving = (t) => card(t, { body: `<div class="tc-p" data-draw="share" data-n="${t.n}"></div><p class="t-note tc-l"><span>${L(`${percent(t.done)} done`, `اكتمل ${percent(t.done)}`)}</span>${lateLine(t)}</p>`, end: `<a class="act sm" href="commitments.html${location.hash}">${L(`${t.behindIt} wait behind it`, `ينتظرها ${count(t.behindIt, [], ['التزام واحد', 'التزامان', 'التزامات', 'التزامًا', 'التزام'])}`)}</a>` });
const queue = (list, s) => { const late = list.filter((t) => t.late).sort((a, b) => b.late - a.late); const rest = list.filter((t) => !t.late); const show = s.stack ? [...late, ...rest] : late.length ? late : rest.slice(0, 3); const left = list.length - show.length; return `<div class="stackc${left ? ' deep' : ''}"><p class="t-note"><b class="b">${L('Behind the solution design', 'بانتظار تصميم الحل')}</b></p><ul>${show.map((t) => `<li><button class="stk" data-do="open:${t.n}" data-key="open:${t.n}">${faceOf(t.people[0])}<span class="grow t-note"><span class="two m5">${nm(t.name)}</span>${t.late ? `<span class="t-small" style="display:block">${lateLine(t)}</span>` : ''}</span>${t.late ? '' : `<span class="t-note nb mute">${L(`due ${shortDate(t.on)}`, `الاستحقاق ${shortDate(t.on)}`)}</span>`}</button></li>`).join('')}</ul>${left || s.stack ? `<button class="act sm" data-do="stack" data-key="stack" aria-expanded="${!!s.stack}">${s.stack ? L('Show fewer', 'إظهار أقل') : L(`${left} more`, `${left} أخرى`)}${icon('CaretDownBold', { size: 12, cls: s.stack ? 'up' : '' })}</button>` : ''}</div>`; };
const COLS = () => ({ todo: L('Not started', 'لم تبدأ'), doing: L('In progress', 'قيد التنفيذ'), done: L('Done', 'مكتملة') });
const board = (s) => {
  const rows = shown(s); const pick = (l) => l.filter((t) => rows.includes(t)); const c = pick(can); const w = pick(waiting); const g = pick(going); const d = pick(over);
  const body = { todo: `${w.length ? under(L('Waiting', 'بانتظار غيرها'), w.length) + queue(w, s) : ''}${c.length ? under(L('Can start', 'يمكن أن تبدأ'), c.length) + c.map((t) => card(t, { end: `<span class="mute">${L(`Due ${shortDate(t.on)}`, `الاستحقاق ${shortDate(t.on)}`)}</span>` })).join('') : ''}`, doing: g.map(moving).join(''), done: !d.length ? '' : !s.olddone && !phone() ? act(L(`Show ${d.length}`, `إظهار ${d.length}`), 'olddone', { sm: true }) : `<ul class="dn">${d.map((t) => `<li><button class="stk" data-do="open:${t.n}" data-key="open:${t.n}">${stoned('done')}<span class="grow t-note"><span class="two">${nm(t.name)}</span></span><span class="t-note mute nb">${shortDate(t.ended)}</span></button></li>`).join('')}</ul>` };
  const n = { todo: c.length + w.length, doing: g.length, done: d.length }; const names = COLS();
  if (phone()) return body[s.col] || `<p class="mute" style="padding:16px 0">${L('Nothing here', 'لا شيء هنا')}</p>`;
  return `<div class="board three${s.olddone ? '' : ' slim3'}">${Object.keys(names).map((k) => column(k, names[k], n[k], body[k], { thin: k === 'done' && !s.olddone })).join('')}</div>`;
};

/* ---- my own ---- */
/** The app's own answer for the date (`whatIf.compare`): the client's review can't end before it, so the ruler opens on it. */
const EARLIEST = '2027-04-04'; const GIVE = { limits: () => ['2027-03-10', '2027-08-31'], notes: () => [{ date: EARLIEST, words: L('Earliest', 'أقرب موعد') }] };
const chainOf = (rows, end) => `<ul class="chain">${rows.map((n) => { const t = byRow[n]; return `<li><button class="stk" data-do="open:${n}" data-key="open:${n}">${faceOf(t.people[0])}<span class="grow t-note"><span class="two m5">${nm(t.name)}</span>${t.late ? `<span style="display:block">${lateLine(t)}</span>` : ''}</span>${t.late ? '' : `<span class="t-note mute nb">${end(t)}</span>`}</button></li>`; }).join('')}</ul>`;
const mineView = (s) => {
  const mine = MINE('layla'); const now = byRow[10]; const later = mine.filter((t) => t !== now && t.done < 100); const dn = mine.filter((t) => t.done === 100); const off = between(EARLIEST, s.land); const w = Math.min(phone() ? env.width - 40 : 480, 480);
  const under0 = off < 0 ? L('Before the client’s review can finish', 'قبل أن تنتهي مراجعة العميل') : off ? L(`${days(off)} after the earliest day`, `بعد أقرب موعد بـ${daysOf(off)}`) : L('The earliest, if the rest goes to plan', 'أقرب موعد، إن سار الباقي حسب الخطة');
  return `<div class="mine"><section class="now"><h2 class="t-title">${nm(now.name)}</h2><p class="t-body"><b class="b latew">${lateSaid(now.late, true)}</b><span class="mute"> · ${L(`due ${shortDate(now.on)}, ${annex('M2')}`, `الاستحقاق ${shortDate(now.on)}، ${annex('M2')}`)}</span></p>
    ${s.told ? `<div class="answered">${doneLine(L(`You expect it on ${date(s.land)}`, `المتوقَّع لديك ${date(s.land)}`), 'unland', 'land')}</div>` : `<h3 class="t-body b" id="land">${L('When will it land?', 'متى يُنجز؟')}</h3><div class="landing0" style="max-width:${w}px">${givenDay(s, 'land', { notes: GIVE.notes(), label: L('The day you expect it', 'اليوم المتوقع'), under: under0, w })}<div class="sayit">${go(L(`Say ${date(s.land)}`, `تحديد ${date(s.land)}`), 'tell')}</div></div>`}
    <h3 class="t-note mute">${L('What it waits for', 'ما ينتظره')}</h3>${chainOf([7, 8, 9], () => '')}</section>
    <section><h2 class="t-name">${L('Later', 'لاحقًا')}</h2>${later.map((t) => `<article class="lt"><h3 class="t-body b"><button data-do="open:${t.n}" data-key="open:${t.n}">${nm(t.name)}</button></h3><p class="t-note">${landsLine(t)}</p>${chainOf(heads(t), (x) => L(`to ${shortDate(x.to)}`, `حتى ${shortDate(x.to)}`))}</article>`).join('')}
    <div style="margin-top:20px">${act(L(`${dn.length} done`, dn.length === 2 ? 'مهمتان مكتملتان' : `${dn.length} مكتملة`), 'donelist', { icon: icon('CaretDownBold', { size: 12 }), open: !!s.donelist })}${s.donelist ? `<ul class="rows">${dn.map((t) => `<li><button class="stk" data-do="open:${t.n}">${stoned('done')}<span class="grow t-note"><span class="two">${nm(t.name)}</span></span><span class="t-note mute">${shortDate(t.ended)}</span></button></li>`).join('')}</ul>` : ''}</div></section></div>`;
};
const given = giving({ ...GIVE, set: (a, key, v) => { a.state[key] = v; a.render(); } });

/* ---- each person's weeks ---- */
/** What could give, or can't: the latest day a task can start without moving go-live, from the plan (`lateStart`). A record's name keeps a line of its own in Arabic. */
const NOTE = () => ({ sami: L(`Build secure messaging can start as late as ${date(byRow[15].latest)}`, `${line('Build secure messaging')}آخر موعد لبدئها ${date(byRow[15].latest)}`), tariq: L('Build appointment booking and Build test results both decide the end date', `${line('Build appointment booking')}${line('Build test results')}كلتاهما تحدد تاريخ النهاية`) });
/** Work that is late has no days ahead of it, so the weeks can't count it. Everyone who has some is told so, the busiest as well as the idle. A milestone has no days, so it warns of nothing. */
const uncounted = (k) => lateNow.filter((t) => t.kind === 'task' && t.people.includes(k));
const notCounted = (k, own) => (uncounted(k).length ? `<span class="t-small nc"><span class="mute">${L('Not counted:', 'غير محسوبة:')}</span> ${uncounted(k).map((t) => (env.rtl || (own && !phone()) ? line(t.name) : typed(t.name))).join(', ')}</span>` : '');
const whoRow = (k, more) => `<div class="load-n">${faceOf(k)}<span><button class="t-note b" data-do="theirs:${k}" data-key="theirs:${k}" title="${L('Show their tasks', 'إظهار المهام')}">${typed(nameOf(k))}</button>${more}</span></div>`;
const loadView = (s) => {
  const small = env.size !== 'desktop'; const busy = ORDER.filter((k) => LOAD[k]); const idle = ORDER.filter((k) => !LOAD[k] && (uncounted(k).length || k !== 'layla')); const calm = phone() ? busy.filter((k) => Math.max(...LOAD[k]) <= 5) : []; const wide = !phone(); const w = small ? room() : room() - 312; const at = scaleWeeks(wide);
  const strip = (k) => `<div data-draw="load" data-k="${k}"></div>`; const note = (k) => (NOTE()[k] ? `<span class="t-small mute lnote">${NOTE()[k]}</span>` : '');
  const row = (k) => `<div class="load-r">${whoRow(k, `${phone() && peak(k) ? `<span class="t-small" style="display:block">${peak(k)}</span>` : ''}${phone() ? '' : note(k)}${phone() ? '' : notCounted(k)}`)}${strip(k)}${phone() && (note(k) || notCounted(k)) ? `<div class="under0">${note(k)}${notCounted(k)}</div>` : ''}</div>`;
  return `<div class="load"><div class="load-h"><p class="t-small mute load-k">${L('The line is five days a week', 'الخط خمسة أيام في الأسبوع')}</p><div class="load-w">${at.map((x, i) => `<span class="t-small nb ${i ? 'mute' : 'b todayw'}" style="width:${(w / 8).toFixed(2)}px">${x}</span>`).join('')}</div></div>
    ${busy.filter((k) => !calm.includes(k)).map(row).join('')}
    ${calm.length ? `<div class="calm"><button class="calm-h" data-do="calm" data-key="calm" aria-expanded="${!!s.calm}">${faces(calm)}<span class="t-note grow">${L(`${calm.length} people are within the line`, `${count(calm.length, [], ['شخص واحد', 'شخصان', 'أشخاص', 'شخصًا', 'شخص'])} ضمن الخط`)}</span>${icon('CaretDownBold', { size: 12, cls: s.calm ? 'up' : '' })}</button>${s.calm ? calm.map(row).join('') : ''}</div>` : ''}
    <section class="load-i"><h2 class="t-note mute">${L('No planned work in these weeks', 'لا عمل مخطط في هذه الأسابيع')}</h2><ul>${idle.map((k) => `<li>${whoRow(k, notCounted(k, true))}</li>`).join('')}</ul><p class="t-small mute">${L('Late work isn’t counted until it has new dates.', 'لا تُحسب المهام المتأخرة إلى أن تُحدد لها مواعيد جديدة.')}</p></section></div>`;
};

/* ---- phone list ---- */
const phoneList = (s) => TASKS.filter((t) => t.kind === 'phase' && inPhase(t).some((c) => shown(s).includes(c))).map((p) => { const filtered = s.show !== 'all' || s.person; const shut = !filtered && s.folded.includes(p.n); const all = inPhase(p); const n = all.filter((t) => t.done === 100).length; return `<section class="ph0"><h2><button class="p-head" data-do="fold:${p.n}" data-key="fold:${p.n}" aria-expanded="${!shut}"><span class="l1">${icon(shut ? 'CaretRightBold' : 'CaretDownBold', { size: 12, flip: shut })}<b class="t-body b">${typed(p.name)}</b><span class="t-note mute" style="margin-inline-start:auto;font-weight:400">${n === all.length ? L('Done', 'مكتملة') : n ? L(`${n} of ${all.length} done`, `اكتمل ${n} من ${all.length}`) : ''}</span></span><span class="pcs">${pieces(p)}</span></button></h2>${shut ? '' : `<ul class="rows">${all.filter((t) => shown(s).includes(t)).map((t) => `<li class="l-row">${tickOf(t)}<button class="grow l-b" data-do="open:${t.n}" data-key="open:${t.n}"><span class="nm two">${nm(t.name)}</span><span class="t-note" style="display:block">${t.done === 100 ? `<span class="mute">${L(`Done ${shortDate(t.ended)}`, `اكتملت ${shortDate(t.ended)}`)}</span>` : t.late ? lateLine(t) : `${t.behind ? L(`Should have started ${shortDate(t.from)}`, `كان بدؤها مقررًا في ${shortDate(t.from)}`) : `<span class="mute">${L(`Due ${shortDate(t.on)}`, `الاستحقاق ${shortDate(t.on)}`)}${t.can ? L(', can start', '، يمكن أن تبدأ') : ''}</span>`}${ownDue(t) ? `<span class="mute" style="display:block">${L(`Due ${shortDate(t.on)}, planned to ${shortDate(t.to)}`, `الاستحقاق ${shortDate(t.on)}، والمخطط حتى ${shortDate(t.to)}`)}</span>` : ''}`}</span></button>${faces(t.people.slice(0, 1))}</li>`).join('')}</ul>`}</section>`; }).join('');

export default {
  title: ['Tasks', 'المهام'],
  frame: { space: 'run', sub: 'tasks' }, bare: true,
  state: (o) => ({ view: { list: 'list', late: 'list', mine: 'mine', load: 'load', told: 'mine' }[o.state] ?? 'board', show: o.state === 'late' ? 'late' : 'all', folded: [1, 19, 25, 32], col: { todo: 'todo', done: 'done' }[o.state] ?? 'doing', land: '2027-04-04', told: o.state === 'told', olddone: o.state === 'olddone', stack: o.state === 'stack' }),
  render(s) {
    const small = phone(); const views = words('view', [['mine', L('Mine', 'مهامي')], ['list', L('List', 'القائمة')], ['board', L('Board', 'اللوحة')], ['load', L('Workload', 'عبء العمل')]], s.view, { label: L('How to see it', 'طريقة العرض') }); const n = { todo: can.length + waiting.length, doing: going.length, done: over.length };
    const filterable = s.view === 'list' || s.view === 'board';
    return bench(this.frame, {
      line: { name: L('Tasks', 'المهام'), count: s.view === 'mine' ? L('1 late, 2 later', 'مهمة متأخرة، ومهمتان لاحقًا') : count(work.length, ['task', 'tasks'], ['', '', 'مهام', 'مهمة', 'مهمة']), views, end: small ? `${tool('more', 'DotsThreeBold', L('More', 'المزيد'), { menu: 'more' })}${tool('add', 'PlusBold', L('Add a task', 'إضافة مهمة'))}` : `${tool('more', 'DotsThreeBold', L('More', 'المزيد'), { menu: 'more' })}${(s.view === 'mine' && !s.told ? second : go)(L('Add a task', 'إضافة مهمة'), 'add')}` },
      row: s.view === 'load' && !small ? `<span class="weeks">${tool('earlier', 'CaretLeftBold', L('Earlier weeks', 'أسابيع أبكر'), { flip: true })}<span class="t-note m5">${L(`${shortDate(WEEKS[0])} to ${shortDate('2027-05-01')}`, `من ${shortDate(WEEKS[0])} إلى ${shortDate('2027-05-01')}`)}</span>${tool('later', 'CaretRightBold', L('Later weeks', 'أسابيع لاحقة'), { flip: true })}</span>` : !filterable ? '' : small ? (s.view === 'board' ? words('col', Object.entries(COLS()).map(([k, name]) => [k, name, n[k]]), s.col, { label: L('Column', 'العمود') }) : `${drop('filter', FILTERS().find(([k]) => k === s.show)[1], { icon: 'FunnelSimple' })}${s.person ? `<button class="chip" data-do="person:${s.person}" data-key="person">${typed(nameOf(s.person))}${icon('XBold')}</button>` : ''}`) : `${filters(s)}<span class="at-end">${env.size === 'tablet' ? '' : roster(s)}${drop('filter', L('Filter', 'تصفية'), { icon: 'FunnelSimple' })}</span>`,
      body: s.view === 'mine' ? mineView(s) : s.view === 'load' ? loadView(s) : s.view === 'board' ? board(s) : small ? phoneList(s) : asList(s), menus: more(s),
    });
  },
  draw: { share: (w, s, d) => share(byRow[d.n].done / 100, Math.round(w), L(`${byRow[d.n].done}% done`, `اكتمل ${percent(byRow[d.n].done)}`)), load: (w, s, d) => loadRow(w, d.k, phone() ? { said: false, unit: 6 } : {}) },
  after(s) { named(L('Tasks', 'المهام')); if (!phone()) { keepPlace(s); edges(); } },
  listen: given.listen,
  on: { ...given.on, tell: (_, a) => { a.state.told = true; a.render(); a.land('land'); }, theirs: (k, a) => { a.state.view = 'list'; a.state.person = k; a.state.place = null; a.render(); a.tell(L(`${shown(a.state).length} shown`, `المعروض ${shown(a.state).length}`)); }, calm: (_, a) => { a.state.calm = !a.state.calm; a.render(); }, olddone: (_, a) => { a.state.olddone = !a.state.olddone; a.render(); }, view: (v, a) => { a.state.view = v; a.state.place = null; a.render(); }, show: (v, a) => { a.state.show = v; a.render(); a.tell(L(`${shown(a.state).length} shown`, `المعروض ${shown(a.state).length}`)); }, col: (v, a) => { a.state.col = v; a.render(); }, person: (k, a) => { a.state.person = a.state.person === k ? null : k; a.render(); a.tell(L(`${shown(a.state).length} shown`, `المعروض ${shown(a.state).length}`)); }, stack: (_, a) => { a.state.stack = !a.state.stack; a.render(); }, donelist: (_, a) => { a.state.donelist = !a.state.donelist; a.render(); }, unland: (_, a) => { a.state.told = false; a.render(); },
    fold: (n, a) => { const f = a.state.folded; a.state.folded = f.includes(+n) ? f.filter((x) => x !== +n) : [...f, +n]; a.render(); } },
};
