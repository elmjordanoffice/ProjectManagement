/** The sponsor's home: what waits for a decision, answered where it stands; then how the project stands, in the same drawing Report has; then the other projects. A brief. */
import { say } from '../../../kit/forms.mjs';
import { say as said } from '../../../kit/roles/forms.mjs';
import { env, L, typed, date, weekday, days, daysOf, percent, phone, between, money } from '../../../kit/lib/env.mjs';
import { TODAY, DECISIONS, GOLIVE } from '../../../kit/lib/project.mjs';
import { PROJECTS, MONEY, SLIPS, RISKS } from '../../../kit/roles/data.mjs';
import { rolePage } from '../../../kit/roles/shell.mjs';
import { opening, seenLine, draw, band, sec, two, dated, about } from '../../../kit/roles/parts.mjs';
import { go, act, done, answers, head, field, src } from '../../../kit/parts/controls.mjs';
import { panel } from '../../../kit/parts/panel.mjs';
import { strip } from '../../../kit/parts/matters.mjs';
import { post } from '../../../kit/draw/post.mjs';
import { stones } from '../../../kit/draw/marks.mjs';
import { finishes } from '../../../kit/roles/draw/finish.mjs';
import { slips } from '../../../kit/roles/draw/slips.mjs';

const ASKS = () => [
  { id: 'dev', due: DECISIONS[0].due, name: typed(DECISIONS[0].name), plain: DECISIONS[0].name, why: L('The integration now needs 40 working days. The plan has 35.', 'يحتاج التكامل الآن إلى 40 يوم عمل، وفي الخطة 35.'), ways: [['yes', L('Approve', 'اعتماد'), L('Approved', 'اعتُمد')], ['no', L('Decline', 'رفض'), L('Declined', 'رُفض')]] },
  { id: 'spec', due: DECISIONS[1].due, name: typed(DECISIONS[1].name), plain: DECISIONS[1].name, why: L('Section 5 of the solution design waits for it.', 'القسم 5 من وثيقة التصميم ينتظرها.'), ways: [['yes', L('I’ll take this on', 'أتولّى الأمر'), L('You take this on', 'الأمر لديك')], ['no', L('Back to the project', 'إعادته إلى المشروع'), L('Back to the project', 'أُعيد إلى المشروع')]] },
];
const left = (s) => ASKS().filter((q) => !s.sent?.[q.id]);
/** What a decision's own buttons are about, for whoever hears them one after the other. */
const of = (q) => about(`: ${typed(q.plain)}`);
/** One decision: by when; what is asked, as the project manager wrote it; why; and two answers of equal weight. The first press is the answer, Send is the second. Once sent it is one line. */
const ask = (q, s) => {
  const chosen = s.pick?.[q.id]; const way = q.ways.find(([k]) => k === chosen);
  if (s.sent?.[q.id]) return `<section class="sentq" aria-labelledby="ask-${q.id}"><h2 class="t-body b" id="ask-${q.id}">${q.name}</h2><div class="acts">${done(L(`${way[2]}. Sent to Layla`, `${way[2]}، وأُرسل إلى إدارة المشروع`), `unsend:${q.id}`, `send:${q.id}`)}</div></section>`;
  return `<section class="q" aria-labelledby="ask-${q.id}"><div><p class="t-note"><b class="b">${L(`By ${date(q.due)}`, `بحلول ${date(q.due)}`)}</b> <span class="mute">${L(`in ${days(between(TODAY, q.due))}`, `بعد ${daysOf(between(TODAY, q.due))}`)}</span></p><h2 class="t-name" id="ask-${q.id}" style="margin-top:10px">${q.name}</h2><p class="t-note mute bal" style="margin-top:6px">${q.why}</p></div>
    <div style="margin-top:16px">${answers(`pick.${q.id}`, q.ways.map(([k, w]) => [k, w]), chosen, { label: L('Your answer', 'قرارك') })}</div>
    ${chosen ? `<div style="margin-top:14px">${field(L('Reason (optional)', 'السبب (اختياري)'), `<input aria-label="${L('Reason', 'السبب')}">`)}<div class="acts" style="margin-top:14px">${go(L('Send to Layla', 'إرساله إلى إدارة المشروع') + of(q), `send:${q.id}`)}</div></div>` : ''}
    <div class="acts" style="margin-top:4px">${act(L('Ask a question first', 'طرح سؤال أولًا') + of(q), `talk:${q.id}`, { sm: true })}${act(L('Open the decision', 'فتح القرار') + of(q), '#', { sm: true })}</div></section>`;
};
const lanes = () => {
  const total = between('2027-01-10', GOLIVE.due); const at = (d) => between('2027-01-10', d) / total;
  return [
    { name: L('Time', 'الوقت'), promise: date(GOLIVE.due), used: at(TODAY), usedWords: L(`${percent(25)} used`, `مضى ${percent(25)}`), plan: at(GOLIVE.plan), pace: at(GOLIVE.pace), big: date(GOLIVE.pace), say: `<b class="b latew nb">${L('99 days late', 'متأخر 99 يومًا')}</b> ${L('at the pace so far', 'بالوتيرة الحالية')}`, also: `<b class="b latew nb">${L(`${date(GOLIVE.plan)}, 26 days late`, `${date(GOLIVE.plan)}، متأخر 26 يومًا`)}</b> <span class="mute">${L('if the rest goes to plan', 'إذا سار باقي العمل وفق الخطة')}</span>` },
    { name: L('Money', 'المال'), promise: L('SAR\u00a03.6M', '3.6\u00a0مليون ريال'), used: MONEY.spent / MONEY.budget, usedWords: L(`${percent(11)} · SAR\u00a0406,500 spent to 28 February`, `${percent(11)} · أُنفق ${money(MONEY.spent)} حتى 28 فبراير`), usedShort: L('SAR\u00a0406,500 spent', `أُنفق ${money(MONEY.spent)}`), plan: MONEY.asPlanned / MONEY.budget, pace: MONEY.forecast / MONEY.budget, big: L('SAR\u00a03.91M', '3.91\u00a0مليون ريال'), say: `<b class="b latew nb">${L('SAR\u00a0308,654 over', `زيادة ${money(308654)}`)}</b> ${L('at the cost so far', 'بمعدل الإنفاق الحالي')}`, also: `<b class="b latew nb">${L('SAR\u00a03.63M, 32,100 over', '3.63\u00a0مليون ريال، زيادة 32,100')}</b> <span class="mute">${L('if the rest is on budget', 'إذا التزم باقي العمل بالميزانية')}</span>` },
  ];
};
/** The two open risks, as they were written, each with why it matters: no score, no map. Under them, what is new since the last visit and isn't said higher on the page. */
const risks = () => `<div class="${env.wide || phone() ? `pile" style="gap:${phone() ? 36 : 40}px` : 'halves lean'}"><section>${head(L('What could make it worse', 'ما قد يزيد الأمر سوءًا'))}<ul class="rows" style="margin-top:4px">${RISKS().map(([a, c], i) => `<li><a class="row" href="#"><span class="grow"><span class="nm two" data-lines="4">${typed(a)}</span><span class="t-note mute" style="display:block">${c}${i ? '' : ` ${L('It took seven weeks last time.', 'واستغرقت سبعة أسابيع في المرة السابقة.')}`}</span></span></a></li>`).join('')}</ul></section>
  <section>${head(L('Since you last looked', 'منذ آخر زيارة'))}<ul class="rows" style="margin-top:4px">${dated({ at: '2027-03-07', name: L('Solution design not accepted by its date', 'لم يُقبل تصميم الحل في موعده'), note: L(`Due 7 March in the contract ${src('M2')}`, `الموعد في العقد 7 مارس ${src('M2')}`) })}</ul></section></div>`;

const why = () => panel({ title: L('How we know', 'كيف عرفنا ذلك'), body: `<div class="pile" style="gap:22px">
  ${[[L('Why At risk', 'لماذا معرّض للخطر'), L('The contract’s date for accepting the solution design, 7 March, was missed. From 24 March the status becomes Off track, unless go-live at the pace so far comes back to 31 August.', 'فات موعد العقد لقبول تصميم الحل، وهو 7 مارس. ومن 24 مارس تصبح الحالة خارج المسار، ما لم يرجع موعد التشغيل بالوتيرة الحالية إلى 31 أغسطس.')],
    [L('8 December', '8 ديسمبر'), L('The work done so far took 50 working days for 36.5 days of plan. The 142 that remain would take 195 at that pace.', 'استغرق العمل المنجز 50 يوم عمل لما خُطط له 36.5 يومًا. وتستغرق الأيام الـ142 المتبقية 195 يومًا بهذه الوتيرة.')],
    [L('26 September', '26 سبتمبر'), L('Unfinished work moved to start today or later, and everything after it as long as planned.', 'نُقل العمل غير المنجز ليبدأ من اليوم، وبقي كل ما بعده بمدته في الخطة.')],
    [L('SAR 3.91M', '3.91\u00a0مليون ريال'), L('SAR 374,400 of work has cost SAR 406,500. The whole budget at that cost comes to SAR 3,908,654.', 'كلّف عمل قيمته 374,400 ريال مبلغ 406,500 ريال. وتبلغ الميزانية كلها بهذا المعدل 3,908,654 ريالًا.')]].map(([h, p]) => `<div><h3 class="t-body b">${h}</h3><p class="t-body mute" style="margin-top:4px">${p}</p></div>`).join('')}
  <p class="t-note mute">${L('From dates, costs and records. Never from what anyone said about their own work.', 'من التواريخ والتكاليف والسجلات، لا مما قاله أي شخص عن عمله.')}</p></div>` });

export default rolePage({
  title: ['Today', 'اليوم'], state: (o) => ({ pick: o.state === 'picked' ? { dev: 'yes' } : {}, sent: o.state === 'clear' ? { dev: true, spec: true } : {}, ...(o.state === 'clear' ? { pick: { dev: 'yes', spec: 'yes' } } : {}) }),
  frame: (s) => ({ who: 'omar', space: 'today', count: left(s).length }),
  render: (s) => {
    const n = left(s).length; const mast = n ? strip(left(s).map(() => 'open')) : ''; const ways = `<div class="acts">${act(L('How we know', 'كيف عرفنا ذلك'), 'why')}${act(L('Latest report', 'آخر تقرير'), '#')}</div>`; const because = L(`The solution design wasn’t accepted by 7 March ${src('M2')}`, `لم يُقبل تصميم الحل بحلول 7 مارس ${src('M2')}`); const [one, two0] = said('project', 'status', { status: 'risk', on: '2027-03-08' });
    /* While something waits, the status leads the band under it. Once nothing does, the status is the large thing and is said once: the band opens with why. */
    const status = n ? `<div><h2 class="t-title" style="display:flex;align-items:center;gap:12px">${stones(['risk'], { k: phone() ? 1.25 : 1.6 })}${L('At risk since 8 March', 'معرّض للخطر منذ 8 مارس')}</h2><p class="t-note mute" style="margin-top:4px">${because}</p></div>` : `<p class="t-body m5">${because}</p>`;
    const asks = `<div class="${n === 2 ? `duo${phone() ? '' : ' asks2'}` : 'pile'}" style="margin-top:${phone() ? 20 : 36}px${n === 2 ? '' : ';gap:24px'}">${[...ASKS()].sort((a, b) => Number(!!s.sent?.[a.id]) - Number(!!s.sent?.[b.id])).map((q) => ask(q, s)).join('')}</div>`;
    return `${opening({ name: L('Good morning, Omar', 'صباح الخير'), warm: `${weekday(TODAY)} ${date(TODAY)}`, end: mast, pageNamed: false, lines: n ? say('sponsor', 'decide', { n }) : two0 ? [seenLine('risk', one), two0] : [seenLine('risk', one)], body: asks })}
    ${band(`<header class="asks">${status}${ways}</header>${draw('post', 32)}`)}
    ${sec(two(`<section>${head(L('The contract’s other dates', 'مواعيد العقد الأخرى'))}<p class="t-note mute">${L('If the rest goes to plan', 'إذا سار باقي العمل وفق الخطة')}</p>${draw('slips', 14)}</section>`, risks(), 7))}
    ${band(`<section>${head(L('Your other two projects', 'مشروعاك الآخران'))}${draw('finishes', 16)}</section>`)}`;
  },
  draw: {
    post: (w) => post(w, { lanes: lanes() }), slips: (w) => slips(w, SLIPS().filter((r) => r.name !== 'Go-live')),
    finishes: (w) => finishes(w, [PROJECTS.wgr, PROJECTS.qlr]),
  },
  on: {
    'pick.dev': (k, a) => { a.state.pick = { ...a.state.pick, dev: k }; a.render(); }, 'pick.spec': (k, a) => { a.state.pick = { ...a.state.pick, spec: k }; a.render(); },
    send: (id, a) => { a.state.sent = { ...a.state.sent, [id]: true }; a.render(); a.tell(L('Sent to Layla', 'أُرسل القرار')); }, unsend: (id, a) => { a.state.sent = { ...a.state.sent, [id]: false }; a.render(); },
    why: (_, a, el) => a.open(why, el), talk: () => {},
  },
});
