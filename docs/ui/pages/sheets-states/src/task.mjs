/**
 * A task, opened from anywhere. It is a panel: the page it was opened from stays where it was, and stays in use beside it on a desktop.
 * What the reader is there for comes first: for the project manager the day it lands and who to ask, for its owner the one question that is asked of them.
 * A milestone owed to the client has its path in place of the share of the work: delivered, reviewed, accepted, paid for, with the one next action on the step it is at.
 * state: (none) Layla opens a late task on Today · milestone, the acceptance of the design · delivered, the same after the delivery is recorded · more, the parts folded under it · asked · list, all that waits on it · mine, Yousef's own task and its question · risk, what he answered · notsaved, refused by the server · kept, answered with no connection
 */
import today from '../../src/today.mjs';
import { L, date, typed, late, between, percent, phone } from '../../../kit/lib/env.mjs';
import { icon } from '../../../kit/lib/html.mjs';
import { go, act, done, second, src, answers } from '../../../kit/parts/controls.mjs';
import { listPanel } from '../../../kit/parts/panel.mjs';
import { stone } from '../../../kit/draw/marks.mjs';
import { TODAY } from '../../../kit/lib/project.mjs';
import { over, moment } from '../../../kit/sheets-states/moments.mjs';
import { sheet, fold, fact, share, area, menuItem, inPanel, unsaved } from '../../../kit/sheets-states/parts.mjs';
import { person, waiting, gone, comment, sayOn, saidFold, notesFold, docFolds, LEVELS, YK, LH } from '../../../kit/sheets-states/record.mjs';
import { taskTime } from '../../../kit/sheets-states/draw.mjs';
import { MINE, myTasks } from '../../../kit/sheets-states/behind.mjs';

const DOC = MINE[0]; const HIS = MINE[1];

/** Layla's view of a late task. */
function manager(s) {
  const n = between(DOC.due, TODAY); const w = inPanel();
  const ask = s.asked ? `<div class="acts">${done(L('Asked today for a date', 'طُلب الموعد اليوم'), 'unask1', 'ask1')}</div><p class="t-note mute">${L('It shows on Yousef’s Today until there is an answer.', `يظهر السؤال في «اليوم» لدى ${typed('Yousef Karim')} إلى أن تصل الإجابة.`)}</p>` : `<div class="acts">${go(L('Ask for a date', 'السؤال عن موعد الإنجاز'), 'ask1')}${act(L('Record the answer', 'تسجيل الإجابة'), 'open:doc')}</div>`;
  return sheet({ title: typed(DOC.name), plain: DOC.name, mark: stone('late', 1.25), sub: L(`In ${typed('Design')}, holds go-live`, `المرحلة ${typed('Design')}<br>تحدد موعد التشغيل`), more: `${menuItem(L('Assign more people', 'إضافة مسؤولين'), 'none', 'UserPlus')}${menuItem(L('Record the delivery', 'تسجيل التسليم'), 'none', 'CheckBold')}${menuItem(L('Show it in the Schedule', 'عرضها في الجدول الزمني'), 'none', 'ListChecks')}<hr>${menuItem(L('Delete the task', 'حذف المهمة'), 'none', 'Trash')}`,
    body: `${person(...YK, `<b class="b latew">${late(n)}</b>`)}
      <div style="margin-top:10px">${taskTime(w, { from: DOC.from, due: DOC.due, started: true })}</div>
      <div class="sec1">${ask}</div>
      <div class="sec1">${share(s.pct)}</div>
      <section class="sec1"><h3 class="t-note b">${L('19 commitments wait on it and the prototype', '19 التزامًا بانتظارها مع النموذج الأولي')}</h3><ul class="rows">${waiting('Client review of the design', 'Salma Rahman', `<span class="mute">${L('waits for both', 'بانتظار المهمتين')}</span>`, 'open')}${waiting('Set up development and test environments', 'Tariq Habib', gone(17), 'late')}</ul>${act(L('All 19 as a list', 'الالتزامات الـ19 كقائمة'), 'list:chain', { sm: true })}</section>
      <section class="sec1">${docFolds(s)}</section>`,
    foot: comment() });
}

/**
 * A milestone owed to the client. Its path stands where a task has its share of the work: four steps, what each rests on, and the action on the step it is at.
 * The step it is at has the ink stone and the bold name; acceptance has its own date, so it says in red how far past it is, and once the design is delivered, the day it can come by.
 * Nothing is recorded as delivered that is not: until the work it waits for is done, the panel's own action is to ask for the days of that work.
 */
function gate(s) {
  const f = s.fold ?? {}; const now = s.delivered ? 1 : 0; const DUE = '2027-03-07'; const BY = '2027-03-24'; const past = (words) => `<b class="b latew">${words}</b>`;
  const step = (i, name, words, end = '', state) => `<li class="${i < now ? 'was' : i === now ? 'now' : ''}"${i === now ? ' aria-current="step"' : ''}><span class="st">${stone(state ?? (i <= now ? 'done' : 'open'))}</span><span class="grow"><span class="${i === now ? 'b' : 'm5'}" style="display:block">${name}</span><span class="t-note mute">${words}</span></span>${end}</li>`;
  const path = `<ol class="path4">${step(0, L('Delivered', 'التسليم'), s.delivered ? L(`Today, ${date(TODAY)}`, `اليوم، ${date(TODAY)}`) : L('Once the two tasks below are done', 'بعد إنجاز المهمتين أدناه'), s.delivered ? act(L('Undo', 'تراجع'), 'undeliver', { sm: true }) : '', s.delivered ? 'done' : 'open')}${step(1, L('In review', 'المراجعة'), `${s.delivered ? L(`Until ${date(BY)}`, `حتى ${date(BY)}`) : L('Ten working days', 'عشرة أيام عمل')} ${src('7.1')}`, '', s.delivered ? 'done' : 'open')}${step(2, L('Accepted', 'القبول'), s.delivered ? `${past(L(`By ${date(BY)}, 17 days after ${date(DUE)}`, `بحلول ${date(BY)}، بعد ${date(DUE)} بـ17 يومًا`))} ${src('M2')}` : `${past(L('3 days late', 'متأخر 3 أيام'))}${L(', ', '، ')}${L(`due ${date(DUE)}`, `وموعده ${date(DUE)}`)} ${src('M2')}`, '', 'late')}${step(3, L('Invoiced', 'إصدار الفاتورة'), `${L('20% of the fee', `${percent(20)} من الأتعاب`)} ${src('8.2')}`)}</ol>`;
  const acts = s.delivered ? `<div class="acts">${go(L('Ask Qamar to answer here', 'طلب إجابة العميل هنا'), 'none')}${act(L('Record the answer', 'تسجيل الإجابة'), 'none')}</div>`
    : `<div class="acts">${s.asked ? done(L('Asked both today for a date', 'طُلب الموعدان اليوم'), 'unask1', 'ask1') : go(L('Ask both for a date', 'السؤال عن الموعدين'), 'ask1')}${act(L('Record the delivery', 'تسجيل التسليم'), 'deliver')}</div>`;
  return sheet({ title: typed('Solution design accepted'), plain: 'Solution design accepted', mark: stone('late', 1.25), sub: L(`A milestone promised to ${typed('Qamar Health Cluster')}`, 'مَعلَم والتزام تجاه العميل'), more: `${menuItem(L('Show it in the Schedule', 'عرضه في الجدول الزمني'), 'none', 'ListChecks')}<hr>${menuItem(L('Delete the milestone', 'حذف المَعلَم'), 'none', 'Trash')}`,
    body: `${person(...LH, `<b class="b latew">${L('3 days late', 'متأخر 3 أيام')}</b>`)}
      <div style="margin-top:14px">${path}</div>
      <div class="sec1" style="margin-top:18px">${acts}</div>
      ${s.delivered ? '' : `<section class="sec1"><h3 class="t-note"><b class="b">${L('Waits for', 'بانتظار')}</b></h3><ul class="rows">${waiting(DOC.name, 'Yousef Karim', gone(24), 'late')}${waiting('UX design and clickable prototype', 'Dana Yassin', gone(28), 'late')}</ul></section>`}
      <section class="sec1">${fold('after', L('Wait on it', 'بانتظاره'), L('15 commitments', '15 التزامًا'), f.after, act(L('All 15 as a list', 'الالتزامات الـ15 كقائمة'), 'list:chain', { sm: true }))}
      ${fold('dates', L('Dates', 'المواعيد'), L('A week after the plan', 'بعد المخطط بأسبوع'), f.dates, `${fact(L('Contract date', 'موعد العقد'), date(DUE), 'none')}${fact(L('Planned', 'المخطط'), date('2027-02-28'), 'none')}${fact(L('Slack', 'الهامش'), L('None', 'لا يوجد'))}`)}
      ${saidFold(s)}${notesFold(s, L('One note', 'ملاحظة واحدة'), 'Annex B, M2. Triggers the 20% instalment (clause 8.2).')}
      <div class="fold1"><a class="foldrow" href="review.html"><span class="st2 mute">${icon('LockSimple')}<span class="m5">${L('Your private review', 'مراجعتك الخاصة')}</span></span><span class="t-note mute val">${L('Private to you', 'خاص بك')}</span>${icon('CaretRightBold', { size: 14, flip: true })}</a></div></section>`,
    foot: comment() });
}

/**
 * The owner's own task: the one question, four answers of equal weight, and what may be said after. One press records it. The stone at the panel's head is what the project holds,
 * so it turns only once the answer is saved. While words for Layla are being written, the comment field steps back: one place to write at a time.
 */
function owner(s) {
  const lev = LEVELS().find(([k]) => k === s.level); const f = s.fold ?? {}; const saved = lev && !s.fail && !s.away; const help = lev && !s.fail && ['at_risk', 'will_miss'].includes(s.level);
  return sheet({ title: typed(HIS.name), plain: HIS.name, mark: stone(saved && s.level === 'at_risk' ? 'risk' : saved && s.level === 'will_miss' ? 'late' : 'open', 1.25), sub: saved && help ? `<b class="b${s.level === 'will_miss' ? ' latew' : ''}">${lev[1]}</b>${L(', yours with', '، بالمشاركة مع')} ${typed('Sami Odeh')}` : L(`Yours, with ${typed('Sami Odeh')}`, `من مسؤولياتك، بالمشاركة مع ${typed('Sami Odeh')}`), more: menuItem(L('Show it in the Schedule', 'عرضها في الجدول الزمني'), 'none', 'ListChecks'),
    body: `<div>${taskTime(inPanel(), { from: HIS.from, due: HIS.due, to: HIS.to })}</div>
      <section class="sec1"><h3 class="t-name" id="q-level"${phone() && help ? ' style="margin-bottom:12px"' : ''}>${L(`Will it be done by ${date(HIS.due)}?`, `هل ستُنجز بحلول ${date(HIS.due)}؟`)}</h3><p class="t-note mute${phone() && help ? ' sr' : ''}" style="margin:4px 0 14px">${lev ? L('One press saves it', 'تُحفظ الإجابة بضغطة واحدة') : L('No answer from you yet', 'لم تُسجَّل إجابة منك بعد')}</p>${answers('level', LEVELS(), s.level, { four: true, label: L('How sure are you?', 'ما مدى ثقتك؟') })}
      ${s.fail ? `<div style="margin-top:14px">${unsaved(L('Not saved.', 'لم يُحفظ.'), L('Almodeer didn’t answer. Everything you wrote is still here.', 'لم يستجب الخادم. كل ما كُتب باقٍ هنا.'))}<div class="acts" style="margin-top:10px">${second(L('Try again', 'إعادة المحاولة'), 'again')}</div></div>` : s.away ? `<div class="acts" style="margin-top:6px"><p class="t-note"><span class="st2">${icon('ClockCounterClockwise', { size: 18, cls: 'mute' })}<b class="b">${L('Goes when you’re online again', 'تُرسل عند عودة الاتصال')}</b></span></p>${act(L('Undo', 'تراجع'), 'unlevel', { sm: true })}</div>` : lev ? `<div class="acts" style="margin-top:6px">${done(L('Saved today', 'حُفظت اليوم'), 'unlevel', LEVELS().map(([k]) => `level:${k}`).join(' '))}</div>` : ''}</section>
      ${help ? `<section class="help1" style="margin-top:14px">${area(L('What would help?', 'ما الذي يساعد؟'), s.help ? 'The interface specification from Qamar, before 24 March.' : '', { rows: phone() ? 2 : 3, name: 'help', hint: L('Optional', 'اختياري'), help: L(`Only ${typed('Layla Haddad')} sees this.`, 'لا تظهر الإجابة إلا لمدير المشروع.') })}<div class="acts" style="margin-top:12px">${s.told ? done(L('Sent to Layla', 'أُرسلت'), 'untell', 'tell1') : go(L('Send it', 'إرسالها'), 'tell1')}</div></section>` : ''}
      <div class="sec1">${share(s.pct)}</div>
      <section class="sec1">${fold('waits', L('Waits for', 'بانتظار'), L('The design to be accepted', 'قبول التصميم'), f.waits, `<ul class="rows">${waiting('Solution design accepted', 'Layla Haddad', `<span class="latew">${L('3 days late', 'متأخر 3 أيام')}</span>`, 'late')}</ul>`)}${fold('dates', L('Dates', 'المواعيد'), L('40 working days', '40 يوم عمل'), f.dates, `${fact(L('Planned', 'المخطط'), L('1 March to 25 April', 'من 1 مارس إلى 25 أبريل'))}${fact(L('Agreed date', 'الموعد المتفق عليه'), date(HIS.due))}`)}${saidFold(s)}</section>`,
    foot: help && !s.told ? '' : comment() });
}

const set = (k, v, words) => (_, a) => { a.state[k] = v; a.render(); a.land(...{ asked: ['ask1', 'unask1'], told: ['tell1', 'untell'], delivered: ['deliver', 'undeliver'] }[k]); if (words) a.tell(words()); };
const on = {
  ...sayOn,
  open: (id, a, el) => { a.state.id = id; a.open(() => (a.state.who === 'yousef' ? owner(a.state) : a.state.gate ? gate(a.state) : manager(a.state)), el); }, owner: () => {},
  ask1: set('asked', true, () => L('Asked today', 'طُلب اليوم')), unask1: set('asked', false, () => L('Undone', 'تُراجع عنه')), tell1: set('told', true, () => L('Sent', 'أُرسلت')), untell: set('told', false),
  deliver: set('delivered', true, () => L('The delivery is recorded', 'سُجّل التسليم')), undeliver: set('delivered', false, () => L('Undone', 'تُراجع عنه')),
  pct: (v, a) => { a.state.pct = Math.min(100, Math.max(0, a.state.pct + Number(v))); a.render(); a.tell(`${percent(a.state.pct)} ${L('done', 'منجز')}`); },
  level: (v, a) => { a.state.level = v; a.state.fail = false; a.state.told = false; a.state.show = ['at_risk', 'will_miss'].includes(v); a.render(); a.tell(a.state.away ? L('Goes when you’re online again', 'تُرسل عند عودة الاتصال') : `${L('Saved today', 'حُفظت اليوم')}: ${LEVELS().find(([k]) => k === v)[1]}`); }, unlevel: (_, a) => { const was = a.state.level; a.state.level = null; a.state.told = false; a.render(); a.land(`level:${was}`); a.tell(L('Undone', 'تُراجع عنه')); }, again: (_, a) => { a.state.fail = false; a.render(); a.land(`level:${a.state.level}`); },
};
/** What the answer opened is brought whole into view, so the field that has just been asked for is never under the foot. */
const settle = (s) => { if (!s.show) return; s.show = false; const box = document.querySelector('.panel .inner'); const part = document.querySelector('.panel .help1'); if (!box || !part) return; const by = part.getBoundingClientRect().bottom + 34 - box.getBoundingClientRect().bottom; const ask = part.closest('.panel').querySelector('#q-level')?.getBoundingClientRect().top - box.getBoundingClientRect().top - 12; if (by > 0) box.scrollTop += Math.max(by, ask || 0); };
const yousefs = /state=(mine|risk|notsaved|kept)/.test(decodeURIComponent(location.hash));
const page = yousefs ? moment({
  title: ['My tasks', 'مهامي'], state: (o) => ({ who: 'yousef', pct: 0, level: o.state === 'mine' ? null : 'at_risk', help: o.state === 'risk', fail: o.state === 'notsaved', away: o.state === 'kept', show: ['risk', 'kept'].includes(o.state) }),
  frame: () => ({ who: 'yousef', space: 'run', count: 1, drafts: 0, back: ['run', L('Run', 'التنفيذ')] }), render: myTasks, opens: (s) => () => owner(s), on, settle,
}) : over(today, {}, { state: (o) => ({ who: 'layla', pct: DOC.done, asked: o.state === 'asked', gate: ['milestone', 'delivered'].includes(o.state), delivered: o.state === 'delivered', list: o.state === 'list', fold: o.state === 'more' ? { said: true, dates: true, links: true } : {}, reveal: o.state === 'more' ? 'dates' : null }), opens: (s) => () => (s.list ? listPanel(today.lists.chain(s)) : s.gate ? gate(s) : manager(s)), on });
export default page;
