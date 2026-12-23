/**
 * Giving a date: the owner of a late task says when it will land. One question on the panel: the day, given on the kit's ruler, and straight under it what that day
 * does to the ones who wait, worked out by the Schedule's own rules. Deputy offers the sentence it can make from the owner's comments; nothing goes in until the owner takes it.
 * Once saved, the panel is the task again, with its folded parts, its comments and its menu, and the day stands in its drawing: red, because it is past the date it was due.
 * state: (none) no day yet · day, 17 March in hand · typed, a day being typed, with the days and what follows already at it · wrong, a day that has passed · why, Deputy's sentence taken · saving · saved
 */
import { L, date, shortDate, typed, late, between, percent } from '../../../kit/lib/env.mjs';
import { deputyStone } from '../../../kit/lib/html.mjs';
import { go, act, done } from '../../../kit/parts/controls.mjs';
import { stone, face } from '../../../kit/draw/marks.mjs';
import { TODAY } from '../../../kit/lib/project.mjs';
import { moment } from '../../../kit/sheets-states/moments.mjs';
import { sheet, share, givenDay, inPanel, runsFor, area, busy, notYet, menuItem } from '../../../kit/sheets-states/parts.mjs';
import { comment, sayOn, docFolds } from '../../../kit/sheets-states/record.mjs';
import { taskTime } from '../../../kit/sheets-states/draw.mjs';
import { MINE, myTasks } from '../../../kit/sheets-states/behind.mjs';

const DOC = MINE[0]; const later = (a, b) => (a > b ? a : b);
/** The review starts on the next working day after both designs are in, and is owed ten working days (Clause 7.1). Dana's prototype lands on 21 March if the rest goes to plan. */
const PROTO = '2027-03-21';
const then = (d) => { const both = later(d, PROTO); const [a, b] = runsFor(both, 10); return { from: a, to: b, held: both === PROTO && d < PROTO }; };
const follow = (s) => { const t = then(s.lands); const r = (name, who, side, words, sub) => `<li class="row">${face(who, side, 'small')}<span class="grow"><span class="m5" style="display:block">${typed(name)}</span>${sub ? `<span class="t-note mute">${sub}</span>` : ''}</span><span class="t-note end">${words}</span></li>`; return `<section class="sec1"><h3 class="t-note b">${L('Then, by the Schedule', 'ثم، حسب الجدول الزمني')}</h3><ul class="rows">${r('Client review of the design', 'SR', 'client', `${shortDate(t.from)}<span>${L(`to ${shortDate(t.to)}`, `إلى ${shortDate(t.to)}`)}</span>`, t.held ? L('Also waits for the prototype, 21 Mar', 'تنتظر النموذج الأولي أيضًا، 21 مارس') : '')}${r('Solution design accepted', 'LH', 'us', `${shortDate(t.to)}<span class="latew">${L(`${between('2027-03-07', t.to)} days late`, `متأخر ${between('2027-03-07', t.to)} يومًا`)}</span>`)}</ul></section>`; };
const WHY = 'Sections 1 to 4 are with Layla for an early read. Section 5, the integration design, is half written and needs the hospital system’s interface specification.';

/** The task itself, before a day is given and after. */
function task(s) {
  const n = between(DOC.due, TODAY); const by = s.saved ? between(DOC.due, s.lands) : 0;
  return sheet({ title: typed(DOC.name), plain: DOC.name, mark: stone('late', 1.25), sub: `<b class="b latew">${late(n)}</b>${L(', yours', '، من مسؤولياتك')}`, more: menuItem(L('Show it in the Schedule', 'عرضها في الجدول الزمني'), 'none', 'ListChecks'),
    body: `<div>${taskTime(inPanel(), { from: DOC.from, due: DOC.due, started: true, lands: s.saved ? s.lands : undefined })}</div>
      <div class="sec1">${s.saved ? `<p class="t-title">${L(`It lands on ${date(s.lands)}`, `الإنجاز في ${date(s.lands)}`)}</p>${by > 0 ? `<p class="t-body b latew">${late(by)}</p>` : ''}<div class="acts" style="margin-top:4px">${done(L('Said today. Layla sees it', 'سُجّل اليوم، ويظهر لمدير المشروع'), 'unsave1', 'save1')}</div>` : `<div class="acts">${go(L('Give a date', 'تحديد الموعد'), 'give')}</div>`}</div>
      ${s.saved ? follow(s) : ''}<div class="sec1">${share(s.pct)}</div><section class="sec1">${docFolds(s)}</section>`, foot: comment() });
}
function give(s) {
  if (s.saved || s.view === 'task') return task(s);
  const has = !!s.lands; const took = s.words === 'use';
  return sheet({ title: L('When will it land?', 'متى تُنجز؟'), sub: typed(DOC.name), back: ['totask', L('the task', 'المهمة')],
    body: `<p class="t-note"><b class="b latew">${late(between(DOC.due, TODAY))}</b>${L(`, due ${date(DOC.due)}.`, `، والموعد ${date(DOC.due)}.`)} <span class="mute">${L('On 2 March you said\u00a0Likely.', 'إجابتك في 2 مارس: على الأرجح.')}</span></p>
      <div style="margin-top:18px">${givenDay(s, 'lands', { label: L('The day it lands', 'يوم الإنجاز') })}</div>
      ${has ? follow(s) : ''}
      <section class="sec1">${area(L('Say why, if it helps', 'السبب، وهو اختياري'), took ? WHY : '', { rows: took ? 4 : 2, name: 'why' })}<div class="offer">${deputyStone(15)}<div class="grow"><p class="t-note mute">${took ? L('Taken from your 2 comments', 'مأخوذ من تعليقيك') : L('Deputy can write it from your 2 comments', 'يمكن للنائب صياغته من تعليقيك')}</p>${took ? '' : `<p class="t-note said1" lang="en" dir="ltr">${WHY}</p>`}</div>${act(took ? L('Leave it out', 'من دونه') : L('Use this', 'اعتماد النص'), took ? 'words:off' : 'words:use', { sm: true })}</div></section>
      <div class="sec1">${share(s.pct)}</div>`,
    foot: s.saving ? busy(L(`Save ${date(s.lands)}`, `حفظ ${date(s.lands)}`), { wide: true }) : has ? go(L(`Save ${date(s.lands)}`, `حفظ ${date(s.lands)}`), 'save1', { wide: true }) : notYet(L('Save the day', 'حفظ الموعد'), s.landsWrong ? '' : L('Choose a day first.', 'يلزم اختيار يوم أولًا.'), { wide: true, to: s.landsWrong ? 'missing:lands' : 'none' }) });
}
/** The state is read before the page knows its language, so what was typed takes it from the address. */
const arabic = /(^#|,)ar(,|$)/.test(decodeURIComponent(location.hash));
const head = () => document.querySelector('.panel h2')?.focus({ preventScroll: true });
export default moment({
  title: ['My tasks', 'مهامي'],
  state: (o) => ({ who: 'yousef', pct: 60, lands: ['day', 'typed', 'why', 'saving', 'saved'].includes(o.state) ? '2027-03-17' : null, landsTyped: ['typed', 'wrong'].includes(o.state), landsWrong: o.state === 'wrong', typed: o.state === 'wrong' ? { lands: arabic ? '3 مارس' : '3 March' } : o.state === 'typed' ? { lands: arabic ? '17 مارس' : '17 March' } : {}, words: o.state === 'why' ? 'use' : null, saving: o.state === 'saving', saved: o.state === 'saved', settledDate: o.state === 'saved' ? '2027-03-17' : null }),
  frame: () => ({ who: 'yousef', space: 'run', count: 1, drafts: 0, back: ['run', L('Run', 'التنفيذ')] }), render: myTasks, opens: (s) => () => give(s),
  on: {
    ...sayOn, open: (id, a, el) => { if (id === 'doc') { a.state.view = null; a.open(() => give(a.state), el); } }, totask: (_, a) => { a.state.view = 'task'; a.render(); head(); }, give: (_, a) => { a.state.view = null; a.render(); head(); },
    pct: (v, a) => { a.state.pct = Math.min(100, Math.max(0, a.state.pct + Number(v))); a.render(); a.tell(`${percent(a.state.pct)} ${L('done', 'منجز')}`); }, words: (v, a) => { a.state.words = v; if (a.state.typed) delete a.state.typed.why; a.render(); a.land(v === 'use' ? 'words:off' : 'words:use'); },
    save1: (_, a) => { a.state.saved = true; a.state.settledDate = a.state.lands; a.render(); a.land('save1'); a.tell(L(`It lands on ${date(a.state.lands)}`, `الإنجاز في ${date(a.state.lands)}`)); }, unsave1: (_, a) => { a.state.saved = false; a.state.settledDate = null; a.render(); a.land('save1'); a.tell(L('Undone', 'تُراجع عنه')); },
  },
});
