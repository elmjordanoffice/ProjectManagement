/** Report's home: what the sponsor sees and until when, time, money and work against one post, then what needs the sponsor, health and stages. */
import { FORMS } from '../../kit/forms.mjs';
import { env, L, phone, narrow, typed, date, shortDate, count, days, daysOf, between, million, percent, lateOn } from '../../kit/lib/env.mjs';
import { go, act, done, lead, caret, head, answers, sum } from '../../kit/parts/controls.mjs';
import { question, reportsQuestion, RECORDED } from '../../kit/parts/question.mjs';
import { key, tries } from '../../kit/parts/entries.mjs';
import { panel } from '../../kit/parts/panel.mjs';
import { post } from '../../kit/draw/post.mjs';
import { stones, face, stone } from '../../kit/draw/marks.mjs';
import { PEOPLE, GOLIVE, DECISIONS, FIRST } from '../../kit/lib/project.mjs';

/** The state's stone stands beside its word, in the large thing too. */
const seen = (key = 'sees', state = 'risk') => { const [who, word] = FORMS.report.forms[key].say({ status: 'risk' })[env.rtl ? 1 : 0]; return [who, `<span style="display:flex;align-items:center;gap:.28em">${stone(state, phone() ? 1.7 : 2.7)}${word}</span>`]; };
const small = phone;
const quiet = (words) => `<span class="mute">${words}</span>`;
/** A date or a sum past its promise is red with what it is past by; its basis stays quiet. Inside the promise it is ink. */
const told = (what, over, by, basis, short) => { const says = `${over ? lateOn(`${what}${by ? L(`, ${by[0]}`, `، ${by[1]}`) : ''}`) : `<b class="b nb">${what}</b>`}`; return `${says} ${quiet(L(basis[0], short ? 'إن سار الباقي حسب الخطة' : basis[1]))}`; };
/** Shares of each promise: days from 10 January to 31 August, the budget, and the worth of the whole work. */
const LANES = () => {
  const n = between(GOLIVE.due, GOLIVE.plan); const by = [`${days(n)} late`, `متأخر ${daysOf(n)}`]; const rest = ['if the rest goes to plan', 'إذا سار باقي العمل وفق الخطة'];
  return [
    { name: L('Time', 'الوقت'), promise: date(GOLIVE.due), used: 59 / 233, usedWords: L(`${percent(25)} used`, `مضى ${percent(25)}`), plan: 259 / 233, pace: 332 / 233, big: date(GOLIVE.pace), say: `${lateOn(L('99 days late', 'متأخر 99 يومًا'))} ${L('at the pace so far', 'بالوتيرة الحالية')}`, also: told(date(GOLIVE.plan), true, by, rest), alsoShort: told(shortDate(GOLIVE.plan), true, by, rest, true) },
    { name: L('Money', 'المال'), promise: L('SAR 3.6M', '3.6\u00a0مليون ريال'), used: 406500 / 3.6e6, usedWords: L(`${percent(11)} · SAR 406,500 spent to 28 February`, `${percent(11)} · صُرف 406,500 ريال حتى 28 فبراير`), usedShort: L('SAR 406,500 spent to 28 February', 'صُرف 406,500 ريال حتى 28 فبراير'), plan: 3632100 / 3.6e6, pace: 3908653.85 / 3.6e6, big: million(3.91), say: `${lateOn(L('SAR 308,654 over', 'تجاوز 308,654 ريالًا'))} ${L('at\u00a0the\u00a0cost\u00a0so\u00a0far', 'بمعدل الإنفاق الحالي')}`, also: told(million(3.63), true, null, ['if the rest is on budget', 'إن جرى الباقي وفق الميزانية']) },
    { name: L('Work', 'العمل'), promise: L('All of it', 'كله'), used: 374400 / 3.6e6, usedWords: L('SAR 374,400 worth', 'بقيمة 374,400 ريال'), plan: 0, pace: 0, big: L(`${percent(10)} done`, `اكتمل ${percent(10)}`), sayShort: '', say: quiet(L('counted at its budget', 'محسوبًا بميزانيته')) },
  ];
};
/**
 * The same post on a day the project is on track. It didn't happen on this one, and the house style says so. Two figures are the example, 24 August and SAR 3.54 million at the pace so far;
 * the rest follows from them and from what the project really spent: 406,500 × 3,600,000 ÷ 3,540,000 = 413,390 of work done, and 406,500 + 3,600,000 − 413,390 = 3,593,110 if the rest is on budget.
 */
const ONTIME = '2027-08-24';
export const TRACK = () => [
  { name: L('Time', 'الوقت'), promise: date(GOLIVE.due), used: 59 / 233, usedWords: L(`${percent(25)} used`, `مضى ${percent(25)}`), plan: 224 / 233, pace: 226 / 233, big: date(ONTIME), say: `<b class="b nb">${L('7 days early', 'قبل موعده بـ7 أيام')}</b> ${L('at the pace so far', 'بالوتيرة الحالية')}`, also: told(date('2027-08-22'), false, null, ['if the rest goes to plan', 'إذا سار باقي العمل وفق الخطة']), alsoShort: told(shortDate('2027-08-22'), false, null, ['if the rest goes to plan', ''], true) },
  { name: L('Money', 'المال'), promise: L('SAR 3.6M', '3.6\u00a0مليون ريال'), used: 406500 / 3.6e6, usedWords: L(`${percent(11)} · SAR 406,500 spent to 28 February`, `${percent(11)} · صُرف 406,500 ريال حتى 28 فبراير`), usedShort: L('SAR 406,500 spent to 28 February', 'صُرف 406,500 ريال حتى 28 فبراير'), plan: 3593110 / 3.6e6, pace: 3.54 / 3.6, big: million(3.54), say: `<b class="b nb">${L('SAR 60,000 under', 'أقل من الميزانية بـ60,000 ريال')}</b> ${L('at\u00a0the\u00a0cost\u00a0so\u00a0far', 'بمعدل الإنفاق الحالي')}`, also: told(million(3.59), false, null, ['if the rest is on budget', 'إن جرى الباقي وفق الميزانية']) },
  { name: L('Work', 'العمل'), promise: L('All of it', 'كله'), used: 413390 / 3.6e6, usedWords: L('SAR 413,390 worth', 'بقيمة 413,390 ريالًا'), plan: 0, pace: 0, big: L(`${percent(11)} done`, `اكتمل ${percent(11)}`), sayShort: '', say: quiet(L('counted at its budget', 'محسوبًا بميزانيته')) },
];
/** The first day: one promise with a date, one day of it used, and nothing yet to forecast from. */
const EARLY = () => [{ name: L('Time', 'الوقت'), promise: date(GOLIVE.due), used: 1 / 233, usedWords: L('1 day used of 233', 'مضى يوم واحد من 233'), plan: 0, pace: 0, big: L('No forecast yet', 'لا توقّع بعد'), say: quiet(L('it starts after four weeks of work', 'يبدأ بعد أربعة أسابيع عمل')) }];
/** Seven areas and their checks, in the app's order. Red is only past its date or over the budget; amber is what needs attention. A person's week is never red. */
const HEALTH = () => [
  [L('Schedule', 'الجدول الزمني'), ['late', 'late', 'risk', 'risk', 'done', 'none'], L('1 contract date missed, 5\u00a0more expected to be missed', 'فات موعد واحد في العقد، ويُتوقع أن تفوت 5 أخرى')],
  [L('Stakeholders', 'أصحاب المصلحة'), ['risk', 'risk', 'risk', 'none', 'none'], L('Nothing recorded from Qamar since 17 February', 'لا شيء مسجّل من العميل منذ 17 فبراير')],
  [L('Risk', 'المخاطر'), ['late', 'risk', 'done', 'none'], L('2 assumptions past the date to check them', 'افتراضان تجاوزا موعد التحقق')],
  [L('Finance', 'المالية'), ['late', 'done', 'done', 'done'], L('Over the budget at the cost so far', 'تجاوز للميزانية بمعدل الإنفاق الحالي')],
  [L('Resources', 'الموارد'), ['risk', 'done', 'none'], L('More work planned than a full week holds', 'العمل المخطط أكثر مما يتسع له الأسبوع')],
  [L('Scope', 'النطاق'), ['risk', 'done', 'none'], L('5 deliverables without acceptance criteria', '5 مُخرَجات بلا معايير قبول')],
  [L('Governance', 'الحوكمة'), ['done', 'done'], L('Fine', 'سليمة')],
];
/** The row of stones in words, for a person who hears it: how many checks stand in each state. */
const checks = (st) => {
  const of = { late: [['missed or over', 'missed or over'], ['فحص فات موعده', 'فحصان فات موعدهما', 'فحوص فات موعدها', 'فحصًا فات موعدها']], risk: [['needs attention', 'need attention'], ['فحص بحاجة إلى انتباه', 'فحصان بحاجة إلى انتباه', 'فحوص بحاجة إلى انتباه', 'فحصًا بحاجة إلى انتباه']], done: [['fine', 'fine'], ['فحص سليم', 'فحصان سليمان', 'فحوص سليمة', 'فحصًا سليمًا']], none: [['with no data', 'with no data'], ['فحص بلا بيانات', 'فحصان بلا بيانات', 'فحوص بلا بيانات', 'فحصًا بلا بيانات']] };
  return Object.keys(of).filter((k) => st.includes(k)).map((k) => count(st.filter((x) => x === k).length, ...of[k])).join(L(', ', '، و'));
};
const STAGES = () => [[L('Starting up', 'الانطلاق'), 2, 5], [L('Planning', 'التخطيط'), 0, 6], [L('Delivering', 'التسليم'), 2, 4], [L('Closing', 'الإغلاق'), 0, 4]];
const ASKED = () => DECISIONS.map((d) => [d.due, d.name]);
/** What a report can be, in the app's own names. The panel asks for two things and nothing it already knows. */
const KINDS = () => [['weekly', L('Weekly status', 'تقرير الحالة الأسبوعي')], ['monthly', L('Monthly report', 'التقرير الشهري')], ['steering', L('Steering committee pack', 'ملف اللجنة التوجيهية')], ['sponsor', L('Sponsor one-page summary', 'ملخّص الراعي في صفحة واحدة')], ['client', L('Client progress report', 'تقرير التقدّم للعميل')], ['closing', L('Milestone and closure report', 'تقرير المَعلَم والإغلاق')]];
const kindName = (id) => KINDS().find(([k]) => k === id)[1];
const NEED = () => L('Choose what it is first', 'يلزم اختيار نوعه أولًا');
const writing = (s) => () => panel({
  title: L('New report', 'تقرير جديد'), body: `${tries('kind', KINDS(), s.kind)}<h3 class="t-body b" style="margin:28px 0 10px">${L('Language', 'اللغة')}</h3>${answers('tongue', [['en', L('English', 'الإنجليزية')], ['ar', L('Arabic', 'العربية')], ['both', L('Both', 'كلتاهما')]], s.tongue, { label: L('Language', 'اللغة') })}`,
  foot: `${s.need && !s.kind ? `<p class="t-note latew b" style="margin-bottom:10px">${NEED()}</p>` : ''}${go(L('Prepare the report', 'إعداد التقرير'), 'prepare', { wide: true })}<p class="t-small mute" style="margin-top:12px">${L('Written from the plan as it stands on 10 March. You read it before anyone else does.', 'يُكتب من الخطة كما هي في 10 مارس، ولا يصل إلى أحد قبل قراءتك له.')}</p>`,
});
function render(s) {
  if (s.first) return firstDay(s);
  const wide = env.wide; const small = phone(); /* At a large text size, and on a phone narrower than 360, the whole list takes the taller form, not only the rows whose names no longer fit. */ const tall = small && (env.scale > 1.1 || narrow()); const side = (pad) => (wide ? ` style="padding-inline-start:${pad}px"` : ` style="grid-column:1/-1;margin-top:44px"`); const full = wide ? '' : ' style="grid-column:1/-1"';
  return `<section class="wrap"><div class="in">${small ? '' : `<header class="mast"><span class="t-body b">${L('Report', 'التقارير')}</span><span class="end t-note mute">${L('Updated 10 March, 09:00', 'حُدِّث في 10 مارس، 09:00')}</span></header>`}
    <div${small ? ' style="margin-top:8px"' : ''}>${lead(s.track ? seen('track', 'done') : seen())}
      <p class="t-body mute" style="margin-top:8px;max-width:760px">${s.track ? L('Both forecasts for go-live and for money are inside what was promised.', 'التوقّعان لموعد التشغيل وللتكلفة ضمن ما التُزم به.') : L('Since 8 March. Off track from 24 March, unless go-live at the pace so far comes back to 31 August.', 'منذ 8 مارس. ويصبح خارج المسار من 24 مارس ما لم يرجع موعد التشغيل بالوتيرة الحالية إلى 31 أغسطس.')}</p></div>
    <div data-draw="post" style="margin-top:${small ? 8 : 28}px"></div>
    <div class="acts" style="margin-top:${small ? 14 : 20}px">${s.made ? `<span class="acts">${done(L(`${kindName(s.made)}, being prepared`, `${kindName(s.made)}، قيد الإعداد`), 'stop', 'write prepare')}</span>` : go(L('Write a report', 'كتابة تقرير'), 'write', { wide: small })}${act(L('What the sponsor sees', 'ما يراه الراعي'), '#', { sm: small })}${act(L('How this is worked out', 'طريقة الحساب'), 'sums', { open: !!s.sums, opens: 'sums', sm: small })}</div>${s.sums ? sums() : ''}</div></section>${s.track ? '' : `
  <section class="wrap band" style="margin-top:${wide ? 48 : 40}px"><div class="in cols"><div class="c6"${full}><header class="hd"><div class="who">${face(PEOPLE.omar[0], 'us', 'medium')}<h2 class="t-title">${L('2 decisions wait for Omar', 'قراران بانتظار الراعي')}</h2></div></header><ul class="rows" style="margin-top:12px">${ASKED().map(([d, w]) => `<li><a class="row by" href="#"><span class="when nm nb">${shortDate(d)}</span><span class="grow"><span class="two" data-lines="9" style="font-weight:500">${typed(w)}</span></span>${caret()}</a></li>`).join('')}</ul></div>
    <div class="c6 owed"${side(14)}>${question({ ...reportsQuestion(), stack: small, chosen: s.reports, size: 't-title' })}</div></div></section>
  <section class="wrap sec"><div class="in cols"><div class="c7"${full}>${head(L('6 of 7 areas need attention', '6 من 7 مجالات بحاجة إلى انتباه'), act(L('Project health', 'صحة المشروع'), '#'))}
      <ul class="rows" style="margin-top:8px">${HEALTH().map(([n, st, w]) => `<li><a class="row hl" href="#"><span class="nm">${n}</span><span class="stn">${stones(st, { alt: checks(st) })}</span><span class="grow t-note mute">${w}</span>${caret()}</a></li>`).join('')}</ul>
      ${key([['late', L('missed or over', 'فات أو تجاوز')], ['risk', L('needs attention', 'بحاجة إلى انتباه')], ['done', L('fine', 'سليم')], ['none', L('no data', 'بلا بيانات')]])}</div>
    <div class="c5"${side(40)}>${head(L('Starting up, first of 4', 'الانطلاق، المرحلة الأولى من 4'), act(L('Stages', 'المراحل'), '#'))}
      <ul class="rows" style="margin-top:8px">${STAGES().map(([n, a, b], i) => `<li><a class="row" href="#"${i ? '' : ' aria-current="step"'} style="${tall ? 'flex-wrap:wrap;gap:4px 12px;padding-block:12px' : 'gap:16px'}"><span class="grow nm" style="${tall ? 'flex-basis:100%' : 'min-width:min-content'}${i ? ';font-weight:500' : ''}">${n}</span>${stones([...Array(a).fill('done'), ...Array(b - a).fill('open')], { alt: '' })}<span class="t-note mute nb"${tall ? '' : ` style="width:${env.rtl ? 6 : 5.25}rem;text-align:end"`}>${L(`${a} of ${b} ready`, `${a} من ${b} جاهزة`)}</span></a></li>`).join('')}</ul></div></div></section>`}`;
}
/** Nothing has been reported and nothing can be measured yet. The one promise with a date is drawn all the same, because it is what every report will be held to; and what a report owes is asked now, while there is time. */
const firstDay = (s) => `<section class="wrap"><div class="in">${phone() ? '' : `<header class="mast"><span class="t-body b">${L('Report', 'التقارير')}</span></header>`}
    <div${phone() ? ' style="margin-top:8px"' : ''}>${lead(FORMS.report.forms.none.say({})[env.rtl ? 1 : 0])}<p class="t-body mute" style="margin-top:8px;max-width:640px">${L('The sponsor sees no status yet. Money and work join this line once there is a Schedule and a budget.', 'لا يرى الراعي أي حالة بعد. وينضم المال والعمل إلى هذا الخط بعد إعداد الجدول الزمني والميزانية.')}</p></div>
    <div data-draw="early" style="margin-top:${phone() ? 10 : 28}px"></div>
    <div class="acts" style="margin-top:${phone() ? 14 : 20}px">${s.made ? `<span class="acts">${done(L(`${kindName(s.made)}, being prepared`, `${kindName(s.made)}، قيد الإعداد`), 'stop', 'write prepare')}</span>` : go(L('Write a report', 'كتابة تقرير'), 'write', { wide: phone() })}</div></div></section>
  <section class="wrap band" style="margin-top:${env.wide ? 56 : 40}px"><div class="in owed" style="max-width:760px;margin-inline:0">${question({ ...reportsQuestion(), stack: phone(), chosen: s.reports, size: 't-title' })}</div></section>`;
/** The sums behind the forecasts, with the figures they use, so anyone can redo them. */
const sums = () => `<div id="sums" class="cols worked">${[
  [L('Time', 'الوقت'), sum('142 × 50 ÷ 36.5', '194.5'), L('142 working days of work remain. 36.5 of the 50 planned by today are done. 195 working days from today end on {}.', 'بقي 142 يوم عمل، وأُنجز 36.5 من 50 يومًا كانت مخططة حتى اليوم. أي 195 يوم عمل من اليوم، تنتهي في {}.').replace('{}', lateOn(date(GOLIVE.pace)))],
  [L('Money', 'المال'), sum('3,600,000 × 406,500 ÷ 374,400', '3,908,654'), L('The budget, times what was spent, over what that work was worth in the budget. Costs are entered up to 28 February.', 'الميزانية مضروبة في المصروف، مقسومة على قيمة العمل المنجز في الميزانية. والتكاليف مُدخلة حتى 28 فبراير.')],
  [L('Work', 'العمل'), sum('374,400 ÷ 3,600,000', '10.4%'), L('Each task counts as what the budget gives it, for the share of it that is done.', 'تُحسب كل مهمة بما خُصّص لها في الميزانية، بقدر ما أُنجز منها.')],
].map(([h, f, w]) => `<div class="c4"><h3 class="t-body b">${h}</h3>${f}<p class="t-note mute">${w}</p></div>`).join('')}</div>`;

export default {
  title: ['Report', 'التقارير'], state: (o) => ({ sums: o.state === 'sums', kind: null, tongue: 'en', track: o.state === 'track', first: o.state === 'new', want: o.state }),
  frame: (s) => ({ space: 'report', ...(s.first ? { count: 1, early: true, drafts: 0, today: FIRST.today } : s.track ? { count: 0, drafts: 0, met: true, golive: small() ? L(`Go-live ${shortDate(ONTIME)} at the pace so far`, `التشغيل ${shortDate(ONTIME)} بالوتيرة الحالية`) : `<span>${L(`${shortDate(GOLIVE.due)} in the contract`, `${shortDate(GOLIVE.due)} في العقد`)}</span><span>${L(`${shortDate(ONTIME)} at the pace so far`, `${shortDate(ONTIME)} بالوتيرة الحالية`)}</span>` } : { count: 4 }) }), render,
  draw: { post: (w, s) => post(w, { lanes: s.track ? TRACK() : LANES(), grow: s.g ?? 1 }), early: (w) => post(w, { lanes: EARLY() }) },
  opens: (s) => (s.want === 'write' ? writing(s) : null),
  on: {
    sums: (_, a) => { a.state.sums = !a.state.sums; a.render(); }, reports: (v, a) => { a.state.reports = v; a.render(); a.tell(RECORDED()); },
    write: (_, a, b) => a.open(writing(a.state), b), kind: (v, a) => { a.state.kind = v; a.render(); }, tongue: (v, a) => { a.state.tongue = v; a.render(); },
    prepare: (_, a) => { if (!a.state.kind) { a.state.need = true; a.render(); a.tell(NEED()); return; } a.state.made = a.state.kind; a.close(); a.render(); a.land('prepare'); a.tell(L(`${kindName(a.state.made)}, being prepared`, `${kindName(a.state.made)}، قيد الإعداد`)); }, stop: (_, a) => { a.state.made = null; a.render(); a.land('write'); a.tell(L('Undone', 'تُراجع عنه')); },
  },
};
