/** Not heard yet: each silence drawn as its days, the longest first, and what to do about it. A brief. */
import { L, typed, phone } from '../../../kit/lib/env.mjs';
import { WHO } from '../../../kit/roles/data.mjs';
import { say } from '../../../kit/roles/forms.mjs';
import { rolePage } from '../../../kit/roles/shell.mjs';
import { opening, draw, band, dated, about } from '../../../kit/roles/parts.mjs';
import { go, act, done, answers, head } from '../../../kit/parts/controls.mjs';
import { message, drafting, draftsMade } from '../../../kit/parts/panel.mjs';
import { face, stones } from '../../../kit/draw/marks.mjs';
import { LETTERS, WRITE, MADE } from '../../../kit/roles/letter.mjs';
import { silence } from '../../../kit/roles/draw/silence.mjs';

const HOW = () => [['phone', L('By phone', 'هاتفيًا')], ['message', L('In a message', 'برسالة')], ['meeting', L('In a meeting', 'في اجتماع')]];
/** The two ways to settle a silence: it was broken somewhere else, or it doesn't matter. Each leaves its words and a way back. */
const WHAT = { qamar: 'Qamar Health Cluster', sami: 'Build secure messaging' }; const of = (id) => about(L(`about ${WHAT[id]}`, `عن ${typed(WHAT[id])}`));
const settle = (id, s) => {
  if (s.heard?.[id]) return `<div class="acts">${done(L(`Heard today, ${HOW().find(([k]) => k === s.heard[id])[1].toLowerCase()}`, `وصل الخبر اليوم ${HOW().find(([k]) => k === s.heard[id])[1]}`), `unsettle:${id}`, `heard.${id}`)}</div>`;
  if (s.skip?.[id]) return `<div class="acts">${done(L('Not needed', 'غير مطلوب'), `unsettle:${id}`, `skip:${id}`)}</div>`;
  return s.how === id ? `<div style="max-width:440px"><p class="t-note b" style="margin-bottom:8px">${L('How did you hear?', 'كيف وصل الخبر؟')}</p>${answers(`heard.${id}`, HOW(), undefined, { label: L('How did you hear?', 'كيف وصل الخبر؟') })}<div style="margin-top:6px">${act(L('Cancel', 'إلغاء'), 'how:', { sm: true })}</div></div>` : `<div class="acts">${act(L('We heard', 'وصل الخبر') + of(id), `how:${id}`, { sm: true })}${act(L('Not needed', 'غير مطلوب') + of(id), `skip:${id}`, { sm: true })}</div>`;
};
const open = (s) => ['qamar', 'sami'].filter((id) => !s.heard?.[id] && !s.skip?.[id]);
/** Once it is heard, or not needed, the days without a word are over: the drawing and the message go, and what is still true of the work stays. */
const closed = ({ id, who, title, after }, s) => `<section aria-labelledby="m-${id}"><div class="who" style="align-items:flex-start">${face(who[0], who[2], phone() ? 'phone' : 'large')}<div style="min-width:0"><h2 class="t-name" id="m-${id}">${title}</h2><p class="t-note mute bal">${after}</p><div style="margin-top:8px">${settle(id, s)}</div></div></div></section>`;
const waiting = (words) => `<span class="st2">${stones(['risk'])}<span class="riskw m5">${words}</span></span>`;
/** Four lines in both columns, so what is alike stands level: who and what, the drawing, what can be done, and the two ways to settle it. */
const matter = ({ id, who, title, note, after, ways }, s) => (s.heard?.[id] || s.skip?.[id]) ? closed({ id, who, title, after }, s) : `<section class="lv" aria-labelledby="m-${id}"><div class="who" style="align-items:flex-start">${face(who[0], who[2], phone() ? 'phone' : 'large')}<div style="min-width:0"><h2 class="t-name" id="m-${id}">${title}</h2><p class="t-note mute">${note}</p></div></div>${draw(id, 18)}<div class="acts" style="margin-top:14px">${ways}</div><div style="margin-top:8px">${settle(id, s)}</div></section>`;

export default rolePage({
  title: ['Not heard yet', 'لا خبر بعد'], state: (o) => ({ heard: o.state === 'clear' ? { qamar: 'phone', sami: 'meeting' } : {}, drafted: o.state === 'drafted' ? { questions: true } : {}, how: o.state === 'how' ? 'qamar' : null }),
  frame: () => ({ who: 'layla', space: 'run', sub: 'unheard', count: 4, back: ['run', L('Run', 'التنفيذ')] }),
  render: (s) => {
    const overdue = open(s).includes('qamar'); const qamar = matter({ id: 'qamar', who: WHO.salma, title: typed('Qamar Health Cluster'), note: `${waiting(L('Waits for our two late designs', 'بانتظار تصميمينا المتأخرين'))}<br>${L('Their design review was needed by 28 February.', 'كانت مراجعة التصميم مطلوبة بحلول 28 فبراير.')}`, after: waiting(L('Their review still waits for our two designs', 'ما زالت المراجعة بانتظار تصميمينا')), ways: `${message(s, 'questions', WRITE(), go, { wide: phone() })}${act(L('Open the review', 'فتح المراجعة'), '#')}` }, s);
    const sami = matter({ id: 'sami', who: WHO.sami, title: typed('Build secure messaging'), note: `${typed(WHO.sami[1])}<br>${L('No check-in yet. The first is due with the work.', 'بلا تحديث بعد. وأول تحديث مطلوب مع موعد العمل.')}`, after: `${typed(WHO.sami[1])}${L(', due 21 March', ' · الموعد 21 مارس')}`, ways: `${act(L('Open the task', 'فتح المهمة'), '#')}` }, s);
    return `${opening({ name: L('Not heard yet', 'لا خبر بعد'), lines: overdue ? say('unheard', 'silent', { days: 21 }) : say('unheard', 'clear'), body: `<div class="duo lined" style="margin-top:${phone() ? 24 : 40}px">${qamar}${sami}</div>` })}
    ${band(`<section>${head(L('Expected next', 'المتوقع بعد ذلك'))}<ul class="rows" style="margin-top:4px;max-width:860px">${dated({ at: '2027-03-15', name: typed('The client’s written approval of the hosting company.'), note: L('Dependency, no owner', 'اعتمادية بلا مسؤول') })}${dated({ at: '2027-05-23', name: typed('Anonymised test data from the client'), note: L(`${typed(WHO.salma[1])} · ten working days before testing starts`, `${typed(WHO.salma[1])} · قبل بدء الاختبار بعشرة أيام عمل`) })}</ul><p class="t-note mute" style="margin-top:24px;max-width:760px">${L('Read from the dates on commitments, reviews, replies, dependencies, risks and contract duties. Never from what anyone opened, or when they signed in.', 'تُقرأ من مواعيد الالتزامات والمراجعات والردود والاعتماديات والمخاطر وواجبات العقد، لا مما فتحه أي شخص ولا من وقت دخوله.')}</p></section>`)}`;
  },
  draw: { qamar: (w) => silence(w, { since: '2027-02-17', need: '2027-02-28', words: L('Last word 17 February, 21 days ago', 'آخر خبر في 17 فبراير، قبل 21 يومًا') }), sami: (w) => silence(w, { need: '2027-03-21', words: L('No word yet, 11 days to go', 'لا خبر بعد، وبقي 11 يومًا') }) },
  mine: (s) => draftsMade(s, MADE),
  on: { ...drafting(LETTERS), how: (id, a) => { a.state.how = id || null; a.render(); }, 'heard.qamar': (k, a) => settleWith(a, 'heard', 'qamar', k), 'heard.sami': (k, a) => settleWith(a, 'heard', 'sami', k), skip: (id, a) => settleWith(a, 'skip', id, true), unsettle: (id, a) => { a.state.heard = { ...a.state.heard, [id]: null }; a.state.skip = { ...a.state.skip, [id]: null }; a.render(); } },
});
const settleWith = (a, kind, id, value) => { a.state[kind] = { ...a.state[kind], [id]: value }; a.state.how = null; a.render(); };
