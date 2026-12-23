/** The Rehearsal room with one way open: how the project could still fail, what it would do, what could change it, and one answer each. */
import { say } from '../../kit/forms.mjs';
import { L, env, phone, shortDate, date, count, typed, people, between, percent, esc, lateOn } from '../../kit/lib/env.mjs';
import { icon } from '../../kit/lib/html.mjs';
import { TODAY, WORK, MILESTONES, SCENARIOS, BESIDE, EARLY, HELD, FIRST, GOLIVE } from '../../kit/lib/project.mjs';
import { LETTERS } from '../../kit/lib/letters.mjs';
import { go, act, done, answers, src, lead, pageName, field, head } from '../../kit/parts/controls.mjs';
import { tries } from '../../kit/parts/entries.mjs';
import { asList, listPanel, message, drafting, draftsMade } from '../../kit/parts/panel.mjs';
import { cascade, wait, apart, standing, wasBefore } from '../../kit/draw/reach.mjs';
import { dueOf } from '../../kit/draw/slip.mjs';
import { stone, stones } from '../../kit/draw/marks.mjs';

/** Named work the slip reaches, in the order it reaches it: the Schedule's place (the contract's date for a milestone), where it lands if the rest goes to plan, and where it would land with the build started now. */
const mile = (key) => { const i = MILESTONES.findIndex((m) => m.key === key); const m = MILESTONES[i]; const early = SCENARIOS[1].dates[i - 1][0]; return { name: m.name, from: m.due, to: m.due, now: [m.plan, m.plan], tried: early === m.plan ? null : [early, early], other: m.open, drives: true }; };
const work = (name, tried = null) => { const [n, a, b, c, d] = WORK.find((r) => r[0] === name); return { name: n, from: a, to: b, now: [c, d], tried, drives: true }; };
const REACH = [
  work('Client review of the design'), mile('design'),
  work('Build appointment booking', ['2027-03-10', '2027-04-20']), work('Build test results and prescription renewals', ['2027-03-24', '2027-05-04']),
  mile('release'), mile('live'),
];
/** A phone shows the three contract dates; the build between them is one line of words. */
const rows = () => REACH.filter((r) => !phone() || r.from === r.to);

const WAYS = () => [
  { id: 'design', title: L('Design acceptance slips and takes the build with it', 'يتأخر قبول التصميم فيتأخر معه البناء'), when: L(`Now. The design was due on 7 March ${src('M2')}`, `الآن، فقد كان موعد التصميم 7 مارس ${src('M2')}`), short: L('Now. The design was due on 7 March.', 'الآن، فقد كان موعد التصميم 7 مارس.') },
  { id: 'hosting', title: L('Hosting approval takes weeks, not\u00a0days', 'تستغرق الموافقة على الاستضافة أسابيع لا\u00a0أيامًا'), when: L(`In 5 days. A written approval ${src('B.4')} is needed by 15 March ${src('D1')}`, `بعد 5 أيام. الموافقة الكتابية ${src('B.4')} مطلوبة بحلول 15 مارس ${src('D1')}`), short: L('In 5 days. The approval is needed by 15 March.', 'بعد 5 أيام، فالموافقة مطلوبة بحلول 15 مارس.') },
  { id: 'dates', title: L('Testing starts on the wrong one of its two dates', 'يبدأ الاختبار في الموعد الخطأ من موعديه'), when: L(`15 or 22 June. ${percent(30)} of the fee rests on this release ${src('8.2')}`, `15 أو 22 يونيو. يُطلق قبول هذا الإصدار ${percent(30)} من الأتعاب ${src('8.2')}`), short: L('15 or 22 June. The contract holds both.', '15 أو 22 يونيو، والموعدان كلاهما في العقد.') },
  { id: 'holidays', title: L('Public holidays shorten the build without anyone noticing', 'تقصّر العطل الرسمية مدة البناء دون أن ينتبه أحد'), when: L(`No date. The contract leaves public holidays out of its working days ${src('1.3')} and the Schedule holds none.`, `بلا موعد. لا يحسب العقد العطل الرسمية من أيام العمل ${src('1.3')} ولا يتضمن الجدول الزمني أي عطلة.`), short: L('No date. The Schedule holds no holidays.', 'بلا موعد، فالجدول الزمني لا يتضمن أي عطلة.') },
];
/** Go-live once the build starts now: back in the contract if the rest goes to plan, late and so red at the pace so far. */
const BACK = () => { const [plan, pace] = SCENARIOS[1].dates.at(-1); return L(`Go-live: ${date(plan)} if the rest goes to plan, ${lateOn(date(pace))} at the pace so far`, `التشغيل: ${date(plan)} إذا سار باقي العمل وفق الخطة، و${lateOn(date(pace))} بالوتيرة الحالية`); };
/** Only a change that moves a date can be shown; the other two say so and carry the action they really have. */
const CHANGES = () => [['build', L('Start the build work that does not wait on the review', 'البدء بأعمال البناء التي لا تنتظر المراجعة'), BACK()]];
const REVIEW_NOTE = () => L('Message to Salma', 'رسالة إلى العميل'); const OMAR_NOTE = () => L('Note to Omar', 'مذكرة إلى الراعي');
const OTHER = (s) => [
  [L('Agree the review dates in writing now', 'الاتفاق على مواعيد المراجعة كتابيًا الآن'), L(`Moves no date. It protects the 10 working days ${src('7.1')}`, `لا يغيّر أي موعد، لكنه يحمي مهلة 10 أيام العمل ${src('7.1')}`), message(s, 'review', REVIEW_NOTE(), act, { sm: true })],
  [L('Raise the milestone with the sponsor now', 'إبلاغ الراعي بتأخر المَعلَم الآن'), L('Moves no date', 'لا يغيّر أي موعد'), message(s, 'sponsor', OMAR_NOTE(), act, { sm: true })],
];
const ANSWERS = () => [
  ['risk', L('Make it a risk', 'تحويله إلى خطر'), L('Adds it to Risks and issues', 'يُضاف إلى المخاطر والمشكلات'), L('Now a risk, in Risks and issues', 'أصبح خطرًا في المخاطر والمشكلات')],
  ['try', L('Open in What\u00a0if…', 'فتحه في «ماذا لو…»'), L('Nothing in the plan changes', 'لا يتغيّر شيء في الخطة'), L('Being tried, in What\u00a0if…', 'قيد التجربة في «ماذا لو…»')],
  ['covered', L('We have this covered', 'لدينا ما يعالجه'), L('Then asks what covers\u00a0it', 'يليه سؤال عمّا يعالجه'), L('Covered', 'لدينا ما يعالجه')],
  ['no', L('Not likely here', 'غير مرجّح هنا'), L('Then asks why', 'يليه سؤال عن السبب'), L('Set aside', 'استُبعد')],
];
const answerOf = (s, id) => ANSWERS().find(([k]) => k === s.said[id])[3];
/** Two of the answers rest on something only the person knows, so they ask for it, in one line and in the place of the answers. The answer already holds without it. */
const ASKS = () => ({ covered: L('What covers it', 'ما يعالجه'), no: L('Why', 'السبب') });
const reason = (s, id) => { const ask = ASKS()[s.said[id]]; if (!ask) return ''; const kept = s.why[id];
  return kept ? `<p class="t-body" style="margin-top:8px"><span class="mute">${ask}:</span> <bdi>${esc(kept)}</bdi></p>` : `<form class="why" data-form="why:${id}">${field(ask, `<input name="why" autocomplete="off" data-key="why:${id}">`, { help: L('Kept with the rehearsal, with who answered and when.', 'يُحفظ مع التمرين، مع اسم من أجاب ووقت الإجابة.') })}<button class="btn line2" type="submit">${L('Save', 'حفظ')}</button></form>`; };

const cascadeWords = (s) => `<div class="acts" style="margin-top:${phone() ? 6 : 14}px;justify-content:space-between"><p class="t-note mute">${phone() ? (s.tried === 'build' ? L('Build work between: starts today', 'أعمال البناء بينها: تبدأ اليوم') : L('Build work between: 35 days later', 'أعمال البناء بينها: أبعد بـ35 يومًا')) : L('Work is measured against the Schedule, milestones against the contract.', 'يُقاس العمل بالجدول الزمني، والمعالم بالعقد.')}</p>${asList('reach', { sm: phone() })}</div>`;
const proof = (id, s) => ({
  design: () => `<div class="reach"><div><h3 class="t-body b" style="margin-bottom:6px">${L('What it moves, if the rest goes to plan', 'ما يتأخر، إذا سار باقي العمل وفق الخطة')}</h3><div data-draw="reach"></div>${cascadeWords(s)}</div><div><h3 class="t-body b">${L('What could change it', 'ما قد يغيّره')}</h3>${tries('try', CHANGES(), s.tried, OTHER(s))}</div></div>`,
  hosting: () => `<div data-draw="hosting"></div><p class="${phone() ? 't-note' : 't-body'}" style="margin-top:${phone() ? 14 : 18}px"><b class="m5">${L('Go-live doesn’t move.', 'لا يتغيّر موعد التشغيل.')}</b> <span class="mute">${L('The environment still lands weeks before it.', 'فالبيئة تجهز قبله بأسابيع في الحالتين.')}</span></p>`,
  dates: () => `<div data-draw="dates" class="apt"></div>`,
  holidays: () => `<div data-draw="holidays" class="apt"></div>`,
})[id]();
/** The stone says whether the way has an answer; the caret, whether it is open. */
const heading = (w, s, isOpen) => `<button class="wayt" data-do="way:${w.id}" data-key="way:${w.id}" aria-expanded="${isOpen}"><span class="st">${stone(s.said[w.id] ? 'done' : 'open', isOpen && !phone() ? 1.25 : 1)}</span>${isOpen ? `<h2 class="t-title grow">${w.title}</h2>` : `<span class="grow"><span class="t-name" style="display:block">${w.title}</span><span class="t-note mute bal" style="display:block">${s.said[w.id] ? answerOf(s, w.id) : w.short}</span></span>`}${icon('CaretDownBold', { size: 16, cls: `car${isOpen ? ' up' : ''}` })}</button>`;
function open(w, s) {
  return `<article class="way on">${heading(w, s, true)}<div class="wayb"><p class="${phone() ? 't-note' : 't-body'} mute" style="margin-bottom:${phone() ? 10 : 26}px">${w.when}</p>${proof(w.id, s)}
    <div style="margin-top:${phone() ? 24 : 30}px">${s.said[w.id] ? `<div class="acts">${done(answerOf(s, w.id), `unsay:${w.id}`, ANSWERS().map(([k]) => `say.${w.id}:${k}`).join(' '))}</div>${reason(s, w.id)}` : `<h3 class="t-body b" style="margin-bottom:10px">${L('Your answer', 'إجابتك')}</h3>${answers(`say.${w.id}`, ANSWERS(), undefined, { label: L('Your answer', 'إجابتك'), stack: true })}`}</div></div></article>`;
}
/** Said once, before anything is believed: under the title, and on a phone, where that line is dear, at the foot of the ways. */
const HAND = () => L('Sample ways written by hand until Deputy is connected.', 'أمثلة كُتبت يدويًا إلى أن يُربط النائب.');
const closed = (w, s) => `<article class="way">${heading(w, s, false)}</article>`;
function render(s) {
  if (s.first) return firstDay();
  const all = WAYS(); const left = all.filter((w) => !s.said[w.id]).length; const name = L('Rehearsal room', 'غرفة التمرين');
  /* The large thing already counts the ways; the corner counts only once an answer has changed what is left. */
  const still = left === all.length ? L('None answered yet', 'بلا إجابات بعد') : left ? count(left, ['to answer', 'to answer'], ['طريقة واحدة بلا إجابة', 'طريقتان بلا إجابة', 'طرق بلا إجابة', 'طريقة بلا إجابة']) : L('All answered', 'أُجيب عنها كلها');
  const strip = left < all.length ? stones(all.map((w) => (s.said[w.id] ? 'done' : 'open'))) : '';
  return `<section class="wrap"><div class="in">${phone() ? pageName(name) : `<header class="mast"><span class="t-body b">${name}</span><span class="end"><span class="mcount"><span class="t-body m5">${still}</span>${strip}</span></span></header>`}
    ${lead(left ? say('rehearsal', 'ways', { n: all.length }) : say('rehearsal', 'answered'))}
    ${phone() ? (strip ? `<p class="named t-note" style="margin-top:4px"><span class="m5">${still}</span>${strip}</p>` : '') : `<p class="t-note mute" style="margin-top:8px">${HAND()}</p>`}
    <div style="margin-top:${phone() ? 14 : 24}px">${all.map((w) => (w.id === s.open ? open(w, s) : closed(w, s))).join('')}</div>
    ${phone() ? `<p class="t-note mute bal" style="margin-top:20px">${HAND()}</p>` : ''}<div class="acts" style="margin-top:${phone() ? 4 : 20}px">${act(L('How they are chosen', 'كيف تُختار الطرق'), '#', { sm: true })}${act(L('Rehearse again', 'إعادة التمرين'), '#', { sm: true })}${act(L('Earlier rehearsals', 'التمارين السابقة'), '#', { sm: true })}</div></div></section>`;
}
/** Nothing rehearsed on the first day. What a rehearsal reads is shown as it stands, so it is plain why one now finds less; it can be run all the same, as in the app. */
const READS = () => [['done', L('The contract', 'العقد'), L('Read. 33 facts to check', 'قُرئ. 33 معلومة بانتظار المراجعة')], ['open', L('The Schedule', 'الجدول الزمني'), L('None yet', 'لا جدول بعد')], ['open', L('Risks and issues', 'المخاطر والمشكلات'), L('Nothing recorded yet', 'لا شيء مسجّل بعد')]];
function firstDay() {
  return `<section class="wrap"><div class="in">${phone() ? pageName(L('Rehearsal room', 'غرفة التمرين')) : `<header class="mast"><span class="t-body b">${L('Rehearsal room', 'غرفة التمرين')}</span></header>`}
    ${lead(say('rehearsal', 'none'))}<p class="t-body mute" style="margin-top:8px;max-width:640px">${L('A rehearsal asks how the project could still fail. Without a Schedule it finds fewer signs, so rehearse again once there is one.', 'التمرين يسأل كيف قد يتعثّر المشروع. ومن دون جدول زمني يجد مؤشرات أقل، فيُعاد بعد إعداده.')}</p>
    <div class="acts" style="margin-top:${phone() ? 24 : 28}px">${go(L('Rehearse the project', 'بدء التمرين'), 'none', { wide: phone() })}${act(L('How they are chosen', 'كيف تُختار الطرق'), '#', { sm: phone() })}</div></div></section>
  <section class="wrap band" style="margin-top:${phone() ? 40 : 56}px"><div class="in">${head(L('What it reads', 'ما يقرؤه التمرين'))}<ul class="rows" style="margin-top:8px;max-width:640px">${READS().map(([st, w, n]) => `<li><div class="row"><span class="mk18">${stone(st)}</span><span class="grow nm">${w}</span><span class="t-note mute">${n}</span></div></li>`).join('')}</ul></div></section>`;
}
/** The hosting approval, drawn the same on its risk and in its way to fail: what the environment waits for, and what an answer in time saves. */
export const hostingWait = (w) => { const near = phone(); return wait(w, { today: TODAY, due: BESIDE.due, what: BESIDE.name, dueWords: L('Production environment, due 13 May', 'بيئة الإنتاج، الموعد 13 مايو'), dueFrom: L(`15 May in ${src('B.5')}`, `15 مايو في ${src('B.5')}`), from: TODAY, to: '2027-06-24', saves: L('14 days later', 'أبعد بـ14 يومًا'), rows: [
  { words: L('Approved by 15 March', 'إذا صدرت في موعدها'), idle: ['2027-03-15', '2027-04-19', near ? L('waits for the integration', 'بانتظار التكامل') : L('starts ten working days into the integration', 'تبدأ بعد عشرة أيام عمل من بدء التكامل')], work: ['2027-04-19', '2027-05-30', L('30 working days', '30 يوم عمل')], lands: '2027-05-30' },
  { words: L('Takes seven weeks again', 'إذا استغرقت سبعة أسابيع مجددًا'), chip: src('lesson'), wait: ['2027-03-15', '2027-05-03', L('Seven weeks', 'سبعة أسابيع')], work: ['2027-05-03', '2027-06-13', L('30 working days', '30 يوم عمل')], lands: '2027-06-13' },
] }); };

/**
 * The cascade as a list: every task the acceptance reaches, in the Schedule's order, with the date, the standing and the earlier date that the drawing's own rows give. A milestone is
 * measured against the contract, the production environment against the day the Schedule holds for it. The two that wait on the document alone are the slip's but not the acceptance's.
 */
const reached = (r) => REACH.find((x) => x.name === r[0]) ?? (r[0] === BESIDE.name ? { name: r[0], from: BESIDE.due, to: BESIDE.due, now: [r[3], r[4]], tried: null } : MILESTONES.some((m) => m.name === r[0]) ? mile(MILESTONES.find((m) => m.name === r[0]).key) : work(r[0], EARLY[r[0]] ? [r[3], EARLY[r[0]]] : null));
const ALONE = HELD.document.map(([name]) => name);
const listRow = (on) => (r) => { const at = reached(r); const due = at.from === at.to ? L(`Due ${dueOf({ due: at.to, open: at.other }, false)}`, `الموعد ${dueOf({ due: at.to, open: at.other }, false)}`) : ''; return { name: typed(r[0]), plain: r[0], note: `${people(r[5])}${due ? `<br>${due}` : ''}`, end: `${shortDate((on && at.tried ? at.tried : at.now)[1])}${standing(at, on)}${wasBefore(at, on)}` }; };
const page = {
  title: ['Rehearsal room', 'غرفة التمرين'],
  state: (o) => ({ open: WAYS().some((w) => w.id === o.state) ? o.state : 'design', said: o.state === 'answered' ? { design: 'risk', hosting: 'risk', dates: 'covered', holidays: 'no' } : {}, tried: ['tried', 'triedlist'].includes(o.state) ? 'build' : null, why: {}, ...(o.state === 'reason' ? { open: 'dates', said: { dates: 'covered' } } : {}), p: 1, t: 1, first: o.state === 'new', want: o.state }),
  frame: (s) => ({ space: 'plan', sub: 'rehearsal', ...(s.first ? { count: 1, early: true, drafts: 0, today: FIRST.today } : { count: 4 }), back: ['plan', L('Plan', 'الخطة')] }),
  render,
  draw: {
    reach: (w, s) => cascade(w, { rows: rows(), tried: s.tried === 'build', today: TODAY, from: '2027-02-01', to: '2027-10-04', p: s.p, t: s.t }),
    hosting: hostingWait,
    dates: (w) => apart(w, { rows: [['2027-06-15', '4.3'], ['2027-06-22', 'B.2']].map(([from, by]) => ({ what: 'Release for user acceptance testing', from, words: src(by), live: false, lands: [['2027-07-11', L('if the rest goes to plan', 'إن سار الباقي حسب الخطة')]] })) }),
    holidays: (w) => apart(w, { rows: [{ live: true, what: L('Go-live', 'التشغيل'), later: L('7 days later', 'أبعد بـ7 أيام'), from: GOLIVE.due, words: `<span class="mute">${L('in the contract', 'في العقد')}</span>`, lands: [['2027-09-26', L('if the rest goes to plan', 'إن سار الباقي حسب الخطة')], ['2027-10-03', L('with 16 to 20 May off', 'مع عطلة 16 إلى 20 مايو')]] }] }),
  },
  lists: {
    reach: (s) => ({ title: L('What the slip moves', 'ما يتأخر مع القبول'), note: L('Where each lands if the rest goes to plan. A task is measured against the Schedule, a milestone against the contract.', 'موعد كل منها إذا سار باقي العمل وفق الخطة. تُقاس المهمة بالجدول الزمني، والمَعلَم بالعقد.'), groups: [['', WORK.slice(2).filter((r) => !ALONE.includes(r[0])).map(listRow(s.tried === 'build'))], [L('Wait on the document alone', 'التزامان ينتظران الوثيقة وحدها'), WORK.filter((r) => ALONE.includes(r[0])).map(listRow(false))]] }),
  },
  mine: (s) => draftsMade(s, { review: REVIEW_NOTE, sponsor: OMAR_NOTE }),
  opens: (s) => (['list', 'triedlist'].includes(s.want) ? () => listPanel(page.lists.reach(s)) : null),
  on: {
    ...drafting({ review: LETTERS.review, sponsor: LETTERS.sponsor }),
    way: (id, a) => { a.state.open = a.state.open === id ? null : id; a.render(); },
    try: (id, a) => {
      const on = a.state.tried !== id; a.state.tried = on ? id : null; a.state.p = on ? 0 : 1; a.state.t = on ? 0 : 1; a.render();
      const n = rows().filter((r) => between(r.to, r.now[1]) > 0).length; a.tell(on ? CHANGES().find(([k]) => k === id).slice(1).join('. ').replace(/<[^>]+>/g, '') : L(`Not tried. ${n} still land after their dates.`, `أُلغيت التجربة. ${n} ما زالت بعد مواعيدها.`));
      const run = a.state.run = (a.state.run ?? 0) + 1; if (on) a.move(480, (p, t) => { if (run !== a.state.run) return; a.state.p = p; a.state.t = t; a.drawAll(['reach']); });
    },
    none: () => {}, unsay: (id, a) => { const was = a.state.said[id]; delete a.state.said[id]; delete a.state.why[id]; a.state.open = id; a.render(); a.land(`say.${id}:${was}`); a.tell(L('Undone', 'تُراجع عنه')); },
    why: (id, a) => { a.state.why[id] = document.querySelector(`[data-key="why:${id}"]`)?.value.trim(); a.render(); a.land(`say.${id}:${a.state.said[id]}`); a.tell(L('Saved', 'حُفظ')); },
    ...Object.fromEntries(['design', 'hosting', 'dates', 'holidays'].map((id) => [`say.${id}`, (v, a) => { a.state.said[id] = v; a.render(); const left = WAYS().filter((w) => !a.state.said[w.id]).length; a.tell(`${answerOf(a.state, id)}. ${left ? L(`${left} to answer`, count(left, [], ['طريقة واحدة بلا إجابة', 'طريقتان بلا إجابة', 'طرق بلا إجابة', 'طريقة بلا إجابة'])) : say('rehearsal', 'answered').join(' ')}`); }])),
  },
};
export default page;
