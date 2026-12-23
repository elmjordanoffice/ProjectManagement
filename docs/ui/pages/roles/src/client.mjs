/** Today for the client: what waits for an answer from their side, or what we owe them before they can give it. Our own work, its people and its lateness stay on our side. A brief. */
import { env, L, typed, date, shortDate, weekday, percent, phone, workingDays, day } from '../../../kit/lib/env.mjs';
import { TODAY } from '../../../kit/lib/project.mjs';
import { WHO, COMMITMENTS, ROLES } from '../../../kit/roles/data.mjs';
import { say } from '../../../kit/roles/forms.mjs';
import { rolePage } from '../../../kit/roles/shell.mjs';
import { opening, draw, band, sec, two, fortnight, about } from '../../../kit/roles/parts.mjs';
import { go, act, done, answers, head, field, src, CLAUSES } from '../../../kit/parts/controls.mjs';
import { strip } from '../../../kit/parts/matters.mjs';
import { asList } from '../../../kit/parts/panel.mjs';
import { face, stones, ticks } from '../../../kit/draw/marks.mjs';
import { frame } from '../../../kit/draw/frame.mjs';
import { sides } from '../../../kit/roles/draw/sides.mjs';
import { along } from '../../../kit/roles/draw/behind.mjs';
import { given, term } from '../../../kit/roles/draw/given.mjs';

CLAUSES['7.3'] = ['Services agreement, page 3', 'If the Client does not respond within the period in clause 7.1, <mark>the deliverable is deemed accepted</mark>.'];
const person = (k) => typed(WHO[k][1]); const you = [...WHO.salma.slice(0, 2), 'you']; const both = () => L('Waits for two late designs', 'بانتظار تصميمين متأخرين');
const amber = (words) => `<span class="st2">${stones(['risk'])}<span class="riskw m5">${words}</span></span>`;
/** What the client's side sees of ours: that two designs haven't come, and who to ask. No task, no name of whoever is late, no day we don't have. */
const STEPS = () => [
  { who: WHO.layla, wide: 1.3, name: L('The two designs your review needs', 'التصميمان المطلوبان لمراجعتك'), short: L('They haven’t reached you yet. Layla can say when.', 'لم يصلا إليك بعد. ويمكن سؤال إدارة المشروع عن موعدهما.') },
  { who: you, wide: 1.25, name: typed('Client review of the design'), short: `${amber(L('Waits for both', 'بانتظارهما'))}<br>${L('needed by 28 February', 'كانت مطلوبة بحلول 28 فبراير')}` },
  { who: WHO.layla, name: typed('Solution design accepted'), short: L('due 7 March in the contract, once you accept it', 'موعده في العقد 7 مارس، بعد قبولك') },
];
const THEIRS = COMMITMENTS.filter((c) => c[2] === 'salma'); const OURS = COMMITMENTS.filter((c) => c[5]);
/** Once the design is delivered, on 18 March, the client's ten working days run from that day: the review is due 1 April and nothing on their side is late. */
const LATER = '2027-03-21'; const now = (s) => (s.delivery ? LATER : TODAY); const isReview = (c) => c[0].startsWith('Client review'); const dueOf = (c, s) => (s.delivery && isReview(c) ? '2027-04-01' : c[1]); const twice = (c) => c[0].startsWith('Release for user');
const row = (c, s) => ({ name: c[0], due: dueOf(c, s), open: twice(c) ? '2027-06-22' : undefined, done: c[4] === 'kept', waits: isReview(c) && !s.delivery ? both() : undefined });
/** What the contract gives, each a press away from its words. */
const rights = () => `<section class="level">${head(L('What the contract gives you', 'ما يمنحك إياه العقد'), '', { sub: true })}<ul class="rows" style="margin-top:8px"><li><div class="row"><span class="grow"><span>${L(`<b class="b">10 working days</b> for each review, from the day it reaches you ${src('7.1')}`, `<b class="b">10 أيام عمل</b> لكل مراجعة، من يوم وصول المُخرَج ${src('7.1')}`)}</span></span></div></li><li><div class="row"><span class="grow"><span>${L(`<b class="b">No answer</b> in that time counts as accepted ${src('7.3')}`, `<b class="b">عدم الرد</b> خلال هذه المدة يُعدّ قبولًا ${src('7.3')}`)}</span></span></div></li></ul></section>`;
/** The review's own time: it starts when the designs arrive, so nobody asks for a day yet. A day can still be given, one quiet press away. */
const time = (s) => {
  const wrap = (a) => (env.wide ? `<div class="cols"><div class="c7">${a}</div><div class="c5" style="padding-inline-start:40px">${rights()}</div></div>` : `<div class="pile" style="gap:36px">${a}${rights()}</div>`); const mind = L('When do you expect to finish?', 'متى يُتوقع إنهاء المراجعة؟');
  if (s.told) return wrap(`<section>${head(mind)}<div class="acts" style="margin-top:4px">${done(L('Layla has your answer', 'وصلت إجابتك إلى إدارة المشروع'), 'untell', 'tell')}</div>${draw('given', 16)}</section>`);
  if (!s.giving) return wrap(`<section>${head(L('Ten working days, from the day they arrive', 'عشرة أيام عمل من يوم وصولهما'))}${draw('term', 20)}<div class="acts" style="margin-top:16px">${act(L('Give a day already', 'تحديد يوم من الآن'), 'giving', { sm: true })}</div></section>`);
  const far = `<section class="snug"><h3 class="t-name" style="margin-bottom:12px">${L('How far is it?', 'كم اكتمل منها؟')}</h3>${answers('pct', [0, 25, 50, 75].map((n) => [String(n), percent(n)]).concat([['100', L('Done', 'اكتملت')]]), String(s.pct), { label: L('How far is it?', 'كم اكتمل منها؟') })}</section>`;
  return wrap(`<section>${head(mind)}<p class="t-note mute" style="margin-bottom:14px">${L('On 17 February you were sure of 28 February.', 'في 17 فبراير كان 28 فبراير موعدًا مؤكدًا لديك.')}</p><div class="pile" style="gap:28px">${fortnight('day', { today: TODAY, chosen: s.day, weeks: 4, label: L('The day your review will be done', 'يوم انتهاء المراجعة') })}${far}${s.noting ? field(L('Note', 'ملاحظة'), '<input>') : ''}<div class="acts">${go(L('Send to Layla', 'إرسال الإجابة إلى إدارة المشروع'), 'tell', { wide: phone() })}${s.noting ? '' : act(L('Add a note', 'إضافة ملاحظة'), 'noting')}${act(L('Not now', 'ليس الآن'), 'ungiving')}</div></div></section>`);
};
/** A delivery waits: its days to answer, what accepting it does, and the two answers. */
const delivery = (s) => `<div class="duo" style="margin-top:${phone() ? 18 : 32}px"><section><p class="nm t-name">${typed('Solution design document')}</p><p class="t-note mute" style="margin-top:2px">${L(`Version 1 · delivered by ${person('yousef')} on 18 March`, `الإصدار 1 · سُلّم في 18 مارس · ${person('yousef')}`)}</p><div class="byday" style="margin-top:16px"><span class="t-note"><b class="b">${L('Answer by 1 April', 'الرد بحلول 1 أبريل')}</b> <span class="mute">${workingDays(9)} ${L('left', 'متبقية')}</span></span><span data-draw="left" data-days="11"></span></div>
  <div style="margin-top:18px">${s.reply ? `<div class="acts">${done(s.reply === 'yes' ? L('Accepted today', 'قُبل اليوم') : L('Sent back with your list', 'أُعيد مع قائمة الملاحظات'), 'unreply', 'reply')}</div>` : answers('reply', [['yes', L('Accept it', 'قبوله'), L('20% of the fee falls due', 'يُستحق 20% من الأتعاب')], ['no', L('List what is wrong', 'ذكر العيوب'), L('it comes back corrected', 'ويعود إليك مصححًا')]], undefined, { label: L('Your answer', 'ردك') })}</div>
  <div class="acts" style="margin-top:6px">${act(L('Open the document', 'فتح المستند'), '#')}${act(L('Ask a question', 'طرح سؤال'), '#')}</div></section>${rights()}</div>`;

export default rolePage({
  title: ['Today', 'اليوم'], state: (o) => ({ pct: 0, day: o.state === 'told' ? '2027-04-01' : null, told: o.state === 'told', asked: o.state === 'asked', delivery: o.state === 'delivery' }),
  frame: (s) => ({ who: 'salma', space: 'today', count: s.asked || s.told || s.reply ? 0 : 1 }),
  render: (s) => {
    const mast = s.asked || s.told || s.reply ? '' : strip([s.delivery ? 'open' : 'risk']); const hello = { name: L('Good morning, Salma', 'صباح الخير'), warm: s.delivery ? `${weekday('2027-03-21')} ${date('2027-03-21')}` : `${weekday(TODAY)} ${date(TODAY)}`, end: mast, pageNamed: false };
    const owed = `<section>${head(L('You owe two, Sarab owes you seven', 'عليك التزامان، ولك سبعة'), `${act(L('Open Commitments', 'فتح الالتزامات'), '#')}${phone() ? '' : asList('owed')}`)}${draw('sides', 20)}</section>`;
    const papers = `<section>${head(L('Shared with you', 'ما شُورك معك'))}<ul class="rows" style="margin-top:4px">${[['Services agreement: Qamar patient portal', L('The contract', 'العقد')], ['Annex B: delivery schedule', L('Its dates', 'مواعيد التسليم')]].map(([a, b]) => `<li><a class="row" href="#"><span class="grow"><span class="nm two">${typed(a)}</span><span class="t-note mute">${b}</span></span></a></li>`).join('')}</ul></section>`;
    const people = `<section>${head(L('Who to ask', 'جهات التواصل'))}<ul class="rows" style="margin-top:4px">${['layla', 'yousef'].map((k) => `<li><div class="row">${face(WHO[k][0], 'us', 'small')}<span class="grow"><span class="nm">${person(k)}</span><span class="t-note mute">${ROLES()[k]}</span></span>${act(L('Message', 'رسالة') + about(L(`to ${person(k)}`, `إلى ${person(k)}`)), '#', { sm: true })}</div></li>`).join('')}</ul></section>`;
    if (s.delivery) return `${opening({ ...hello, lines: say('client', 'answer', { n: 1 }), body: delivery(s) })}${band(owed)}${sec(two(papers, people, 6, 40, { halves: true }))}`;
    const asking = `<div class="acts" style="margin-top:${phone() ? 20 : 26}px">${s.asked ? done(L('Layla has your question', 'وصل سؤالك إلى إدارة المشروع'), 'unask', 'ask') : go(L('Ask Layla when they will arrive', 'سؤال إدارة المشروع عن موعد وصولهما'), 'ask', { wide: phone() })}</div>`;
    return `${opening({ ...hello, lines: say('client', 'ours', { n: 2 }), body: phone() ? `${asking}${draw('chain', 28)}` : `${draw('chain', 32)}${asking}` })}
    ${band(time(s))}
    ${sec(owed)}${sec(`${two(papers, people, 6, 40, { halves: true })}<div class="acts" style="margin-top:28px;padding-top:12px;border-top:1px solid var(--hair)">${act(L('What changed since you last looked', 'ما تغيّر منذ آخر زيارة'), '#', { sm: true })}${act(L('Stages: Starting up, first of 4', 'المراحل: الانطلاق، الأولى من 4'), '#', { sm: true })}</div>`, true)}`;
  },
  draw: {
    chain: (w) => along(w, STEPS(), { n: 6, words: [L('6 more dates', '6 مواعيد أخرى'), L('follow it', 'بعدها')] }),
    term: (w) => term(w, { n: 10, from: L('The day both arrive', 'يوم وصولهما'), to: L('Your answer', 'ردك') }),
    given: (w, s) => given(w, { today: TODAY, on: s.day, words: L('your day', 'الموعد الذي حددته') }),
    sides: (w, s) => sides(w, { above: { name: L('You owe', 'عليك'), items: THEIRS.map((c) => row(c, s)) }, below: { name: L('Sarab owes you', 'لك على سراب'), items: OURS.map((c) => row(c, s)) }, today: now(s) }),
    /* Eleven days to 1 April, nine of them working days. */
    left: (w, s, d) => { const n = Number(d.days); return frame({ w: n * 6, h: 22, svg: ticks(day(LATER) + 1, n, 0, 21, { kind: 'plan', off: true, tone: 'var(--ink)' }) }); },
  },
  lists: { owed: (s) => ({ title: L('Between you and Sarab', 'ما بينك وبين سراب'), groups: [[L('You owe', 'عليك'), THEIRS.map((c) => ({ name: typed(c[0]), note: row(c, s).waits, end: shortDate(dueOf(c, s)), state: row(c, s).waits ? 'risk' : 'open' }))], [L('Sarab owes you', 'لك على سراب'), OURS.map((c) => ({ name: typed(c[0]), end: twice(c) ? L('15 or 22 Jun', '15 أو 22 يونيو') : shortDate(c[1]), state: c[4] === 'kept' ? 'done' : c[1] < now(s) ? 'late' : 'open' }))]] }) },
  on: {
    ask: (_, a) => { a.state.asked = true; a.render(); a.tell(L('Layla has your question', 'وصل السؤال إلى إدارة المشروع')); }, unask: (_, a) => { a.state.asked = false; a.render(); }, giving: (_, a) => { a.state.giving = true; a.render(); a.land(`day:${TODAY}`); }, ungiving: (_, a) => { a.state.giving = false; a.render(); a.land('giving'); },
    day: (d, a) => { a.state.day = d; a.render(); }, pct: (n, a) => { a.state.pct = Number(n); a.render(); }, noting: (_, a) => { a.state.noting = true; a.render(); document.querySelector('.field input')?.focus(); },
    tell: (_, a) => { if (!a.state.day) { a.tell(L('Pick a day first.', 'يلزم اختيار يوم أولًا.')); return; } a.state.told = true; a.render(); a.tell(L('Sent to Layla', 'أُرسلت الإجابة')); }, untell: (_, a) => { a.state.told = false; a.state.giving = true; a.render(); },
    reply: (k, a) => { a.state.reply = k; a.render(); }, unreply: (_, a) => { a.state.reply = null; a.render(); },
  },
});
