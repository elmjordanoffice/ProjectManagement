/** Today for a team member: the late work that is theirs, who waits on it, and the one question it has. A brief. */
import { say } from '../../../kit/forms.mjs';
import { env, L, typed, line, date, weekday, percent, phone, late, iso, day, isOff } from '../../../kit/lib/env.mjs';
import { TODAY, DECISIONS } from '../../../kit/lib/project.mjs';
import { WHO } from '../../../kit/roles/data.mjs';
import { rolePage } from '../../../kit/roles/shell.mjs';
import { opening, draw, band, sec, two, dated, fortnight, eitherDay } from '../../../kit/roles/parts.mjs';
import { go, act, done, answers, head, field } from '../../../kit/parts/controls.mjs';
import { strip } from '../../../kit/parts/matters.mjs';
import { chain } from '../../../kit/draw/chain.mjs';
import { face } from '../../../kit/draw/marks.mjs';
import { behind } from '../../../kit/roles/draw/behind.mjs';
import { given } from '../../../kit/roles/draw/given.mjs';

const person = (k) => typed(WHO[k][1]); const you = [...WHO.yousef.slice(0, 2), 'you']; const NAME = 'Write the solution design document';
const SURE = () => [['sure', L('Sure', 'مؤكد')], ['likely', L('Likely', 'مرجّح')], ['risk', L('At risk', 'معرّض للخطر')]];
const sureWord = (s) => SURE().find(([k]) => k === s.sure)?.[1] ?? '';
/** The last thing said about the work is always the newest: what was sent a moment ago takes the place of what was said on 2 March, and Undo brings that back. */
const lastSaid = (s) => (!s.told ? L(`${percent(60)} done · you said likely on 2 March`, `اكتمل ${percent(60)} · آخر تقدير منك في 2 مارس`) : s.pct === 100 ? L('Done · you said so today', 'أُنجزت · حسب ما ذكرته اليوم') : L(`<span class="nb">${percent(s.pct)} done</span> · <span class="nb">${date(s.day)}, ${sureWord(s).toLowerCase()}, sent today</span>`, `<span class="nb">اكتمل ${percent(s.pct)}</span> · <span class="nb">${date(s.day)}، ${sureWord(s)}، أُرسل اليوم</span>`));
const DOC = (s) => ({ id: 'document', who: you, name: typed(NAME), plain: NAME, note: lastSaid(s), due: '2027-02-14', lateWords: late(24) });
const THEN = () => [
  { id: 'review', who: WHO.salma, name: typed('Client review of the design'), lines: [person('salma'), L('10 working days, once the prototype is in too', '10 أيام عمل، بعد وصول النموذج أيضًا')], short: `${person('salma')} · ${L('once the prototype is in too', 'بعد وصول النموذج أيضًا')}` },
  { id: 'accept', who: WHO.layla, name: typed('Solution design accepted'), lines: [`<b class="b latew nb">${L('3 days late', 'متأخر 3 أيام')}</b>${L(', due 7 March', '، والموعد 7 مارس')}`], short: `<b class="b latew nb">${L('3 days late', 'متأخر 3 أيام')}</b>${L(', due 7 March', '، والموعد 7 مارس')}` },
];
const next = (d) => { let n = day(d) + 1; while (isOff(n)) n += 1; return iso(n); };
const ready = (s) => s.pct === 100 || (s.day && s.sure); const inRow = (d) => !d || day(d) - day(TODAY) < 7;

/** When, how sure and send are what the first screen of a phone holds; how far it is stands behind them, with what was last said. Done needs no day and no word on how sure. */
const ask = (s) => {
  if (s.told) return `<section><div class="acts">${done(s.pct === 100 ? L('Layla knows it’s done', 'أُبلغت إدارة المشروع بالإنجاز') : L('Layla has your answer', 'وصلت إجابتك إلى إدارة المشروع'), 'untell', 'tell')}</div>${s.pct === 100 ? '' : draw('given', 20, s.just ? 'drawn' : '')}</section>`;
  const row = phone() && !s.later && inRow(s.day); const isDone = s.pct === 100; const whenQ = L('When will it be done?', 'متى تنتهي المهمة؟'); const sureQ = L('How sure is this day?', 'ما مدى ثقتك بهذا الموعد؟'); const farQ = L('How far is it?', 'كم اكتمل منها؟');
  const pickNote = s.day ? `<p class="t-note" style="margin-top:8px"><b class="b">${weekday(s.day)} ${date(s.day)}</b><span class="mute">${L(`. Salma can start on ${date(next(s.day))}, if the prototype is in too.`, `. يمكن أن تبدأ مراجعة العميل في ${date(next(s.day))} إذا وصل النموذج أيضًا.`)}</span></p>` : '';
  const when = `<section><h2 class="t-title" style="margin-bottom:${phone() ? 10 : 14}px">${whenQ}</h2>${fortnight('day', { today: TODAY, chosen: s.day, label: L('The day it will be done', 'يوم الإنجاز'), row })}${pickNote}${row || !s.day ? `<div class="acts" style="margin-top:${row ? 2 : 4}px">${row ? `${act(L('Another day', 'يوم آخر'), 'later', { sm: true })}${act(L('It’s done', 'أُنجزت'), 'pct:100', { sm: true })}` : act(L('A later day', 'يوم لاحق'), 'none', { sm: true })}</div>` : ''}</section>`;
  const far = `<section class="snug"><h3 class="t-name" style="margin-bottom:12px${env.wide ? ';padding-top:5px' : ''}">${farQ}</h3>${answers('pct', [60, 70, 80, 90].map((n) => [String(n), percent(n)]).concat([['100', L('Done', 'أُنجزت')]]), String(s.pct), { label: farQ })}</section>`;
  const sure = `<section class="snug"><h3 class="t-name" style="margin-bottom:${phone() ? 8 : 12}px">${sureQ}</h3>${answers('sure', SURE(), s.sure, { label: sureQ })}</section>`;
  const help = s.helping ? `<section>${field(L('What would help?', 'ما الذي قد يساعد؟'), `<input value="${s.help ?? ''}" placeholder="${L('The interface specification from Qamar', 'مواصفات الواجهات من العميل')}">`)}</section>` : ''; const helpAct = s.helping || isDone ? '' : act(L('Say what would help', 'ما الذي قد يساعد؟'), 'helping');
  const send = go(isDone ? L('Say it’s done', 'تأكيد الإنجاز') : L('Send to Layla', 'إرسال الإجابة إلى إدارة المشروع'), 'tell', { wide: phone() }); const sees = `<p class="t-note mute">${L('Layla and the team see it. Omar and the client don’t.', 'تظهر الإجابة لإدارة المشروع والفريق، ولا تظهر للراعي ولا للعميل.')}</p>`;
  if (phone()) return isDone ? `<div class="pile" style="gap:24px">${far}<div>${send}<div style="margin-top:12px">${sees}</div></div></div>` : `<div class="pile" style="gap:22px">${when}${sure}<div>${send}<div style="margin-top:12px">${sees}</div></div>${s.farther ? far : `<div class="acts" style="margin-top:-12px"><span class="t-body">${L(`${percent(s.pct)} done`, `اكتمل ${percent(s.pct)}`)}</span>${act(L('Change', 'تغيير'), 'farther', { sm: true })}${helpAct}</div>`}${help}</div>`;
  const rest = `${far}${isDone ? '' : sure}${help}<div><div class="acts" style="margin-top:4px">${send}${helpAct}</div><div style="margin-top:12px">${sees}</div></div>`;
  return env.wide ? `<div class="cols"><div class="c5">${isDone ? `<h2 class="t-title">${L('It’s done', 'أُنجزت المهمة')}</h2><p class="t-note mute" style="margin-top:6px;max-width:340px">${L('No day to give. Once the prototype is in too, Salma can start her review.', 'لا حاجة إلى موعد. وبعد وصول النموذج أيضًا يمكن أن تبدأ مراجعة العميل.')}</p>` : when}</div><div class="c7" style="padding-inline-start:56px"><div class="pile" style="gap:28px">${rest}</div></div></div>` : `<div class="pile" style="gap:32px">${isDone ? '' : when}${rest}</div>`;
};

const upcoming = (s) => `<section>${head(L('Next for you', 'التالي لك'), act(L('All 7 tasks', 'المهام السبع'), '#', { sm: phone() }))}<ul class="rows" style="margin-top:4px">
  ${dated({ at: '2027-04-18', name: typed('Integrate with the hospital information system'), note: `${L('planned to end 25 April', 'وتنتهي في الخطة 25 أبريل')}<br>${L(`With ${person('sami')}`, `مع ${person('sami')}`)}<br>${L('It can start once the design is accepted, 4 April at best, and needs 40 working days', 'تبدأ بعد قبول التصميم، في 4 أبريل على أقرب تقدير، وتحتاج إلى 40 يوم عمل')}</span><span class="acts pulled">${s.still ? done(L('Still likely, said today', 'ما زالت مرجّحة، سُجّل اليوم'), 'unstill', 'still') : `${act(L('Say another day', 'تحديد يوم آخر'), '#', { sm: true })}${act(L('Still likely', 'ما زالت مرجّحة'), 'still', { sm: true })}`}</span><span>`, late: L('7 days late', 'متأخرة 7 أيام') })}
  ${dated({ at: '2027-04-30', name: typed('Integration complete'), note: L('Owed to Qamar Health Cluster', 'التزام للعميل') })}${dated({ at: eitherDay(), name: typed('Release for user acceptance testing'), note: L('Owed to Qamar Health Cluster. The contract gives both days.', 'التزام للعميل. يذكر العقد الموعدين.') })}</ul></section>`;
/** What the work waits for: both are decisions the sponsor has. */
const waitsFor = () => `<section>${head(L('What your work waits for', 'ما ينتظره عملك'))}<ul class="rows" style="margin-top:4px">${[[DECISIONS[0], L('Your integration needs 40 working days and the plan has 35', 'يحتاج عمل التكامل إلى 40 يوم عمل، وفي الخطة 35')], [DECISIONS[1], L('Section 5 of your document needs it', 'يحتاج إليه القسم 5 من الوثيقة')]].map(([d, why]) => dated({ at: d.due, name: typed(d.name), note: `${why}<br>${L(`${person('omar')} decides`, `القرار لدى ${person('omar')}`)}` })).join('')}</ul></section>`;

export default rolePage({
  title: ['Today', 'اليوم'], state: (o) => ({ pct: o.state === 'done' ? 100 : 60, day: ['picked', 'told'].includes(o.state) ? '2027-03-18' : null, sure: ['picked', 'told'].includes(o.state) ? 'likely' : null, told: o.state === 'told', asked: o.state === 'asked' }),
  frame: (s) => ({ who: 'yousef', space: 'today', count: s.told ? 0 : 1 }),
  render: (s) => {
    const asked = s.asked && !s.told ? `<p class="who t-note" style="margin-top:14px">${face('LH', 'us', 'small')}<span>${L('<b class="b">Layla asked today.</b> When will it be done?', '<b class="b">سؤال من إدارة المشروع اليوم:</b> متى تنتهي المهمة؟')}</span></p>` : ''; const needs = s.told ? '' : strip(['late']);
    return `${opening({ name: L('Good morning, Yousef', 'صباح الخير'), warm: `${weekday(TODAY)} ${date(TODAY)}`, end: needs, pageNamed: false, lines: say('mine', 'past', { n: 1 }), body: phone() ? `${asked}${mineRow(s)}` : `${asked}${draw('chain', 32)}` })}
    ${band(ask(s))}
    ${phone() ? sec(`${head(L('19 commitments wait on it', '19 التزامًا بانتظار هذه المهمة'))}${draw('behind', 14)}`) : ''}
    ${sec(`${two(upcoming(s), waitsFor(), 7)}<div class="acts" style="margin-top:28px;padding-top:12px;border-top:1px solid var(--hair)">${act(L('What changed since you last looked', 'ما تغيّر منذ آخر زيارة'), '#', { sm: true })}${act(L('Your other two projects', 'مشروعاك الآخران'), '#', { sm: true })}</div>`, phone())}`;
  },
  draw: {
    chain: (w, s) => chain(w, { today: TODAY, late: [DOC(s)], then: THEN(), wait: { n: 15, words: [L('15 more', '15 التزامًا'), `${L('start after it', 'تبدأ بعد القبول')}</span><span class="t-note mute" style="display:block;margin-top:6px;max-width:104px"><b class="b" style="color:var(--ink)">${L('2 more', 'التزامان')}</b> ${L('wait on the document alone', 'ينتظران الوثيقة وحدها')}`] } }),
    /* On a phone the task stands over the question, with its days. What waits for it begins with the review, so nothing is told twice. */
    behind: (w) => behind(w, THEN(), { n: 15, words: [L('15 more', '15 التزامًا'), L('follow, and 2 wait on the document alone', 'تبدأ بعد القبول، والتزامان ينتظران الوثيقة وحدها')] }),
    given: (w, s) => given(w, { today: TODAY, on: s.day, words: sureWord(s).toLowerCase(), then: { name: typed('Client review of the design'), words: L(`can start ${date(next(s.day))}, if the prototype is in too`, `يمكن أن تبدأ ${date(next(s.day))} إذا وصل النموذج أيضًا`) } }),
  },
  after: (s) => { s.just = false; },
  on: {
    day: (d, a) => { a.state.day = d; a.render(); }, pct: (n, a) => { a.state.pct = Number(n); if (phone()) a.state.farther = true; a.render(); }, sure: (k, a) => { a.state.sure = k; a.render(); }, later: (_, a) => { a.state.later = true; a.render(); }, farther: (_, a) => { a.state.farther = true; a.render(); }, none: () => {}, helping: (_, a) => { a.state.helping = true; a.render(); document.querySelector('.field input')?.focus(); },
    tell: (_, a) => { if (!ready(a.state)) { a.tell(L('Pick a day and how sure it is first.', 'يلزم اختيار الموعد ومدى الثقة به أولًا.')); return; } a.state.told = true; a.state.just = true; a.render(); a.tell(L('Sent to Layla', 'أُرسلت الإجابة')); }, untell: (_, a) => { a.state.told = false; a.render(); },
    still: (_, a) => { a.state.still = true; a.render(); }, unstill: (_, a) => { a.state.still = false; a.render(); },
  },
});
/** On a phone the late work is said in two lines and its answer comes straight after; the chain follows the question. */
const mineRow = (s) => `<p class="nm" style="margin-top:16px">${env.rtl ? line(NAME) : typed(NAME)}</p><p class="t-note"><b class="b latew">${late(24)}</b><span class="mute">${L(', due 14 February', '، والموعد 14 فبراير')}${s.told ? `<br>${lastSaid(s)}` : ''}</span></p>`;
