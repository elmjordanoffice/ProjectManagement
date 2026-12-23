/** Planning Sprint 5: the backlog on one side, and what the sprint can hold on the other, filling as items are added. */
import { env, L, phone, typed, shortDate } from '../../../kit/lib/env.mjs';
import { icon } from '../../../kit/lib/html.mjs';
import { bench, panel, tool, menu, named, keepPlace } from '../../../kit/workbench/bench.mjs';
import { NEXT, BACKLOG, COLUMNS } from '../../../kit/workbench/sprint.mjs';
import { container, lying } from '../../../kit/workbench/container.mjs';
import { run } from '../../../kit/workbench/bricks.mjs';
import { points } from '../../../kit/workbench/points.mjs';
import { nm } from '../../../kit/workbench/board.mjs';
import { faceOf, firstOf } from '../../../kit/workbench/people.mjs';

const ITEMS = BACKLOG.map((b, id) => ({ ...b, id })); const KEPT = COLUMNS.filter((c) => c.id !== 'done').flatMap((c) => c.items).map((i) => ({ ...i, kept: true })).sort((a, b) => b.points - a.points); const nine = KEPT.reduce((a, i) => a + i.points, 0);
const RELEASES = () => [[1, L('Release 1', 'الإصدار 1'), L(`due ${shortDate('2027-04-29')}`, `الاستحقاق ${shortDate('2027-04-29')}`)], [2, L('Release 2', 'الإصدار 2'), ''], [null, L('No release yet', 'بلا إصدار بعد'), '']];
const chosen = (s) => s.took.map((id) => ITEMS[id]); const total = (s) => nine + chosen(s).reduce((a, i) => a + (i.points ?? 0), 0);
const roomSaid = (s) => { const left = NEXT.average - total(s); return left > 0 ? L(`${points(left)} of room`, `متسع لـ${points(left)}`) : left === 0 ? L('Full, at the average', 'ممتلئة عند المتوسط') : total(s) > NEXT.best ? L('More than any of the last three sprints finished', 'أكثر مما أنجزته أي من الدورات الثلاث الأخيرة') : L(`${points(-left)} over the average`, `أعلى من المتوسط بـ${points(-left)}`); };
/** What has been chosen, apart from what may come back by itself. Nothing chosen says 0, never the nine points that only might return. */
const sum = (s) => { const n = total(s) - nine; return `<span class="nb">${L(`<b class="b num">${n}</b> chosen`, `المختار <b class="b num">${n}</b>`)}</span><span class="mute">, </span><span class="mute">${L(`${nine} may come back from Sprint 4`, `وقد تعود ${nine} من الدورة 4`)}</span>`.replace('<span class="mute">, </span>', L('<span class="mute">, </span>', '<span class="mute">، </span>')); };
const DASHED = () => L('Dashed: goes back in if Sprint 4 doesn’t finish it', 'المتقطّع: يعود إن لم يكتمل في الدورة 4');
const row = (i, s) => { const on = s.took.includes(i.id); return `<li class="blr${on ? ' in' : ''}"><span class="ptq num${i.points ? (on ? ' on' : '') : ' none'}" role="img" aria-label="${i.points ? points(i.points) : L('No estimate', 'بلا تقدير')}">${i.points ?? '–'}</span><button class="grow" data-do="open:${i.id}" data-key="open:${i.id}"><span class="t-note m5 two" ${env.size !== 'desktop' ? '' : 'data-lines="1"'}>${nm(i.name)}</span></button>${env.size !== 'desktop' || !i.epic ? '' : `<span class="t-note mute nb">${typed(i.epic)}</span>`}<button class="sq tl add" data-do="take:${i.id}" data-key="take:${i.id}" aria-pressed="${on}" aria-label="${on ? L(`Take out ${i.name}`, `إخراج ${i.name}`) : L(`Add ${i.name} to Sprint 5`, `إضافة ${i.name} إلى الدورة 5`)}">${icon(on ? 'CheckBold' : 'PlusBold', { size: 18 })}</button></li>`; };
const list = (s) => RELEASES().map(([r, name, due]) => { const l = ITEMS.filter((i) => i.release === r); const shut = s.folded.includes(r); const n = l.reduce((a, i) => a + (i.points ?? 0), 0); return `<section><h2 class="rel"><button class="g-fold" data-do="fold:${r}" data-key="fold:${r}" aria-expanded="${!shut}">${icon(shut ? 'CaretRightBold' : 'CaretDownBold', { size: 12, flip: shut })}<b class="t-body b">${name}</b></button><span class="t-note mute" style="font-weight:400">${n ? points(n) : L('1 item', 'بند واحد')}${due ? `${env.rtl ? '، ' : ', '}${due}` : ''}</span></h2>${shut ? '' : `<ul>${l.map((i) => row(i, s)).join('')}</ul>`}</section>`; }).join('');
const people = (s) => { const by = {}; for (const i of [...KEPT, ...chosen(s)]) for (const k of i.by ?? []) (by[k] ??= []).push(i); const no = chosen(s).filter((i) => !i.by?.length); return `<ul class="who5">${Object.entries(by).map(([k, l]) => `<li>${faceOf(k)}<span class="t-note m5">${typed(firstOf(k))}</span>${l.map((i) => run(i.points, false, { w: 9, h: 10 })).join('')}</li>`).join('')}${no.length ? `<li>${faceOf('nobody')}<span class="t-note mute">${L('Nobody yet', 'بلا مسؤول')}</span>${no.map((i) => run(i.points, false, { w: 9, h: 10 })).join('')}</li>` : ''}</ul>`; };
const goal = (s) => `<button class="goalb" data-do="goal" data-key="goal"><span class="t-body ${s.goal ? 'm5' : 'mute'}">${s.goal ?? L('What is Sprint 5 for?', 'ما هدف الدورة 5؟')}</span></button>`;
const inside = (s) => () => panel({ title: L('In Sprint 5', 'في الدورة 5'), body: `<ul>${[...KEPT, ...chosen(s)].map((i) => `<li class="blr"><span class="ptq${i.kept ? ' dash' : ''}">${i.points ?? '–'}</span><span class="grow" style="display:flex;flex-direction:column;justify-content:center;padding:8px 0"><span class="t-note m5 two">${nm(i.name)}</span>${i.kept ? `<span class="t-small mute">${L('If Sprint 4 doesn’t finish it', 'إن لم يكتمل في الدورة 4')}</span>` : ''}</span>${i.kept ? '' : `<button class="sq tl" data-do="take:${i.id}" data-key="out:${i.id}" aria-label="${L(`Take out ${i.name}`, `إخراج ${i.name}`)}">${icon('XBold', { size: 16 })}</button>`}</li>`).join('')}</ul><h3 class="t-body b" style="margin-top:22px">${L('Who does what', 'من يعمل على ماذا')}</h3>${people(s)}` });

export default {
  title: ['Sprint 5', 'الدورة 5'],
  frame: { project: 'wadi', space: 'run', sub: 'sprint' }, bare: true,
  state: (o) => ({ took: o.state === 'chosen' || o.state === 'inside' ? [3, 4] : o.state === 'over' ? [1, 0] : [], folded: [2], inside: o.state === 'inside' }),
  render(s) {
    const small = phone(); const back = tool('back', 'CaretLeftBold', L('Back to Sprint 4', 'العودة إلى الدورة 4'), { flip: true }); const starts = L('Starts once Sprint 4 closes, from 11 March', 'تبدأ بعد إغلاق الدورة 4، اعتبارًا من 11 مارس');
    const dates = L(`${shortDate(NEXT.from)} to ${shortDate(NEXT.to)}`, `من ${shortDate(NEXT.from)} إلى ${shortDate(NEXT.to)}`);
    return bench(this.frame, {
      cls: 'tall0',
      line: { before: back, name: L('Plan Sprint 5', 'تخطيط الدورة 5'), count: dates, end: `${small ? '' : `<span class="t-note mute nb">${starts}</span>`}${tool('more', 'DotsThreeBold', L('More', 'المزيد'), { menu: 'more' })}` },
      body: small ? `<div class="hold"><button data-do="inside" data-key="inside" style="display:block;width:100%" aria-haspopup="dialog"><span data-draw="lying" style="display:block"></span><span class="t-note" style="display:flex;justify-content:space-between;margin-top:8px"><b class="b">${roomSaid(s)}</b><span class="mute nb">${L(`${total(s) - nine} chosen`, `المختار ${total(s) - nine}`)}</span></span><span class="t-small mute" style="display:block;margin-top:4px">${DASHED()}</span></button></div>${goal(s)}${list(s)}<p class="t-note mute" style="padding:20px 0">${starts}</p>`
        : `<div class="plan2"><div>${list(s)}</div><aside class="hold" aria-label="${L('Sprint 5', 'الدورة 5')}">${goal(s)}<div class="t-note tally" aria-live="polite"><p>${sum(s)}</p>${NEXT.average - total(s) > 1 ? '' : `<p><b class="b">${roomSaid(s)}</b></p>`}</div><div data-draw="box"></div><p class="t-small mute" style="margin-top:8px">${DASHED()}</p>${people(s)}</aside></div>`,
      menus: menu('more', [{ name: L('Add an item to the backlog', 'إضافة بند إلى قائمة العمل'), icon: 'PlusBold' }, { name: L('Change the dates', 'تغيير الموعدين'), icon: 'CalendarDots' }, { name: L('Import from Jira', 'الاستيراد من Jira'), icon: 'UploadSimple' }]),
    });
  },
  draw: { box: (w, s) => container({ w, step: env.size === 'tablet' ? 40 : 26, items: [...KEPT, ...chosen(s)], average: NEXT.average, best: NEXT.best, past: NEXT.past }), lying: (w, s) => lying({ w, items: [...KEPT, ...chosen(s)], average: NEXT.average, best: NEXT.best }) },
  after(s) { named(L('Plan Sprint 5', 'تخطيط الدورة 5'), 'wadi'); if (!phone()) keepPlace(s); },
  opens: (s) => (s.inside ? inside(s) : null),
  on: { take: (id, a) => { const t = a.state.took; const n = +id; a.state.took = t.includes(n) ? t.filter((x) => x !== n) : [...t, n]; if (a.state.panel) a.state.panel = inside(a.state); a.render(); a.tell(roomSaid(a.state)); }, fold: (v, a) => { const r = v === 'null' ? null : +v; const f = a.state.folded; a.state.folded = f.includes(r) ? f.filter((x) => x !== r) : [...f, r]; a.render(); }, inside: (_, a, el) => a.open(inside(a.state), el), back: () => { location.href = `sprint.html${location.hash.replace(/,?state=[^,]*/, '')}`; } },
};
