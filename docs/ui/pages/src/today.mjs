/** Today, for the project manager. A brief: what holds the project up, who can move it, then the rest in order. */
import { say } from '../../kit/forms.mjs';
import { env, L, typed, people, line, date, shortDate, days, count, phone, weekday, late, lateWords, lateOn, between, percent, bare } from '../../kit/lib/env.mjs';
import { icon } from '../../kit/lib/html.mjs';
import { TODAY, PAST, PEOPLE, GOLIVE, HELD, WORK, MILESTONES, DECISIONS, isMilestone } from '../../kit/lib/project.mjs';
import { LETTERS } from '../../kit/lib/letters.mjs';
import { go, second, act, src, lead, done, answers, caret, head, pageName, locked } from '../../kit/parts/controls.mjs';
import { strip, deck, quietRow } from '../../kit/parts/matters.mjs';
import { question, reportsQuestion } from '../../kit/parts/question.mjs';
import { asList, message, drafting, draftsMade, draftPanel, listPanel } from '../../kit/parts/panel.mjs';
import { chain } from '../../kit/draw/chain.mjs';
import { moves, waits, countdown } from '../../kit/draw/bars.mjs';
import { dueOf, lateOf } from '../../kit/draw/slip.mjs';
import { face, stones } from '../../kit/draw/marks.mjs';

const person = (k) => typed(PEOPLE[k][1]);
const red = (words) => `<b class="b latew nb">${words}</b>`;
/** The two late designs. A record's name stands on a line of its own; the note under it is who has it and how far it is. */
const LATE = () => [
  { id: 'document', who: PEOPLE.yousef, name: typed('Write the solution design document'), plain: 'Write the solution design document', note: `${person('yousef')} · ${L(`${percent(60)} done`, `اكتمل ${percent(60)}`)}`, due: '2027-02-14', lateWords: late(24) },
  { id: 'prototype', who: PEOPLE.dana, name: typed('UX design and clickable prototype'), plain: 'UX design and clickable prototype', note: `${person('dana')} · ${L(`${percent(50)} done`, `اكتمل ${percent(50)}`)}`, due: '2027-02-10', lateWords: late(28) },
];
const REVIEW = () => ({ id: 'review', who: PEOPLE.salma, name: typed('Client review of the design'), lines: [person('salma'), L('10 working days, once both are in', '10 أيام عمل بعد وصولهما')], short: `${person('salma')} · ${L('10 working days', '10 أيام عمل')}` });
/** The contract's own date has passed, so it is said first and in the late ink. */
const ACCEPT = () => ({ id: 'accept', who: PEOPLE.layla, name: typed('Solution design accepted'), lines: [`${red(L('3 days late', 'متأخر 3 أيام'))}${L(', due 7 March', '، والموعد 7 مارس')}`, L('Yours', 'ضمن التزاماتك'), `<span class="b" style="color:var(--ink)">${L(`Releases ${percent(20)} of the fee`, `يُطلق ${percent(20)} من الأتعاب`)}</span>`], short: `${red(L('3 days late', 'متأخر 3 أيام'))} · ${L(`releases ${percent(20)} of the fee`, `يُطلق ${percent(20)} من الأتعاب`)}` });

/* ------------------------------------------------------------------ the four matters */
/**
 * The questions to the client still open. Every heading, count and message that speaks of them is filled from this. An answer closes a question only when the plan stops
 * waiting: «Not yet» is recorded, and the approval is still as wanted as before.
 */
const openQ = (s) => [s.hosting === 'yes', s.testing, s.annex, s.reports].filter((x) => !x).length;
const settledQ = (s) => !openQ(s);
const heard = (s) => !!(s.hosting || s.testing || s.annex || s.reports);
const NOT_YET = () => L('Not yet, recorded today. Needed in 5 days', 'ليس بعد، سُجّل اليوم. مطلوبة خلال 5 أيام');
const states = (s) => [!s.asked && 'late', !settledQ(s) && 'open', !s.moved && !s.notNow && 'open', !s.looked && 'open'].filter(Boolean);
const step = (el) => el.children[0].offsetWidth + 12;
const hold = (s, behavior = 'instant') => { const el = document.querySelector('[data-deck]'); if (el) el.scrollTo({ left: (env.rtl ? -1 : 1) * s.at * step(el), behavior }); };
const chainPic = (w) => chain(w, { today: TODAY, late: LATE(), then: [REVIEW(), ACCEPT()], wait: { n: 15, words: [L('15 more', '15 التزامًا'), L('start after it', 'تبدأ بعد القبول')] }, aside: { n: 2, from: 'document', words: [L('2 more', 'التزامان'), L('wait on the document alone', 'ينتظران الوثيقة وحدها')], long: L('2 wait on the document alone', 'التزامان ينتظران الوثيقة وحدها') } });
const askNow = (s, wide) => (s.asked ? done(L('Asked Yousef and Dana today', 'سُئلا اليوم عن موعد الإنجاز'), 'unask', phone() ? '' : 'ask') : go(L('Ask both for a date', 'سؤالهما عن موعد الإنجاز'), 'ask', { wide }));
const chainWays = () => `${act(L('Open the tasks', 'فتح المهمتين'), '#')}${asList('chain')}`;

const QUESTIONS = (s) => [
  { id: 'hosting', title: L('Is Bayan Hosting approved in writing?', 'هل اعتُمدت شركة الاستضافة كتابيًا؟'), by: 'B.4', short: L('Needed in 5 days. It took seven weeks last time.', 'مطلوبة خلال 5 أيام، واستغرقت سبعة أسابيع في المرة السابقة.'), proof: '<div data-draw="waits" style="margin-top:12px"></div>', plain: [['yes', L('Yes, in writing', 'نعم، كتابيًا')], ['no', L('Not yet', 'ليس بعد')]], chosen: s.hosting, still: s.hosting === 'no' && NOT_YET() },
  { id: 'testing', title: L('Which date holds for testing?', 'أي الموعدين هو المعتمد للاختبار؟'), short: L(`15 or 22 June. ${percent(30)} of the fee rests on it.`, `15 أو 22 يونيو، وقبول الإصدار يُطلق ${percent(30)} من الأتعاب.`), options: [['15', `<span class="t-title nb">${date('2027-06-15')}</span><small>${L('Clause 4.3', 'البند\u00a04.3')}</small>`, 'date'], ['22', `<span class="t-title nb">${date('2027-06-22')}</span><small>${L('Annex B, B.2', 'الملحق\u00a0B، البند\u00a0B.2')}</small>`, 'date']], chosen: s.testing, note: L(`${percent(30)} of the fee rests on this release ${src('8.2')}`, `يُطلق قبول هذا الإصدار ${percent(30)} من الأتعاب ${src('8.2')}`) },
  { id: 'annex', title: L('Where is Annex A?', 'أين الملحق A؟'), short: L('The contract defines the portal by it.', 'يعرّف العقد البوابة به.'), proof: `<p class="quote mute${env.rtl ? ' line' : ''}" lang="en" dir="ltr" style="margin-top:6px">“the web and mobile patient portal <span class="b" style="color:var(--ink)">described in Annex A</span>”${env.rtl ? '' : ` ${src('1.1')}`}</p>${env.rtl ? src('1.1') : ''}`, file: true, chosen: s.annex || null },
  { ...reportsQuestion(!phone()), short: L('Every two weeks, or every month?', 'كل أسبوعين أم كل شهر؟'), chosen: s.reports },
];
const questionBlock = (q, s) => question({ ...q, stack: q.plain?.length > 2, doing: q.file ? `<div class="acts" style="margin-top:8px">${s.annex ? done(L('File added today', 'أُضيف الملف اليوم'), 'unfile', 'file') : second(L('Add the file', 'إضافة الملف'), 'file')}</div>` : '' });
/** The page to talk from, and the message in its place: named by what comes out of them, with the same names wherever they stand. */
const CALL = () => L('Brief for the call', 'إحاطة المكالمة');
const WRITE = () => L('Message to Salma', 'رسالة إلى العميل');
const LETTER = { questions: LETTERS.questions, answers: LETTERS.answers };
/** The questions still open, or, once every one is answered, the answers written back. */
const writeTo = (s, kind, o) => message(s, settledQ(s) ? 'answers' : 'questions', WRITE(), kind, o);

const allMoves = () => act(L('See all 24', 'عرضها كلها'), 'list:moves', { sm: phone() });
const moveWords = (s) => { const days2 = `<span class="t-name${s.moved ? ' mute' : ''}">${date('2027-08-22')}</span><span class="mute">${icon('ArrowRightBold', { size: 14, flip: true })}</span><span class="t-name">${date(GOLIVE.plan)}</span>`; const by = (w) => `<b class="t-note b latew">${w}</b>`;
  /* On a phone the card holds this in three lines, so its action stays at the height the other cards have it. */
  return phone() ? `<div class="mvw"><p class="t-note mute">${L('With the 16 that follow, go-live moves', 'مع 16 مهمة تليها، ينتقل موعد التشغيل')}</p><p class="mvd">${days2}</p><p class="mvd">${by(L('26 days late', 'متأخر 26 يومًا'))}${bringsBack()}</p></div>`
    : `<div class="mvw"><p class="t-note mute">${L('With the 16 that follow them, go-live in the Schedule moves', 'مع 16 مهمة تليها، ينتقل موعد التشغيل في الجدول الزمني')}</p><p class="mvd">${days2}${by(L('26 days after the contract', 'بعد موعد العقد بـ26 يومًا'))}</p>${bringsBack()}</div>`; };
/** The move writes the late date into the Schedule, so what would bring the contract's date back stands beside it. */
const bringsBack = () => `<a class="act${phone() ? ' sm' : ''}" href="${planWith('early')}">${phone() ? L('What brings back 31 August', 'ما يُرجعه إلى 31 أغسطس') : L('See what brings back 31 August', 'عرض ما يُرجع الموعد إلى 31 أغسطس')}</a>`;
const moveActs = (s) => (s.moved ? `<div class="acts">${done(L('24 tasks moved', 'نُقلت 24 مهمة'), 'unmove', 'move')}</div>` : s.notNow ? `<div class="acts">${done(L('Not this week', 'ليس هذا الأسبوع'), 'unmove', 'notnow')}</div>` : phone() ? `${second(L('Move 24 tasks', 'نقل 24 مهمة'), 'move', { wide: true })}<div class="acts">${allMoves()}${act(L('Not this week', 'ليس هذا الأسبوع'), 'notnow', { sm: true })}</div>` : `<div class="acts">${second(L('Move 24 tasks', 'نقل 24 مهمة'), 'move')}${allMoves()}${act(L('Not this week', 'ليس هذا الأسبوع'), 'notnow')}</div>`);
const OUTCOMES = () => [['as', L('As expected', 'كما كان متوقعًا')], ['better', L('Better', 'أفضل من المتوقع')], ['worse', L('Worse', 'أسوأ من المتوقع')], ['mixed', L('Mixed', 'متفاوتة')]];
const outcome = (s) => OUTCOMES().find(([k]) => k === s.looked)[1];
/** How a past decision turned out: four equal answers, at the thumb on a phone. */
const lookAnswer = (s) => `<p class="t-note m5" style="margin:${phone() ? 0 : 18}px 0 10px">${L('How did it turn out?', 'كيف كانت النتيجة؟')}</p>${s.looked ? `<div class="acts">${done(outcome(s), 'unlook', 'look')}</div>` : answers('look', OUTCOMES(), undefined, { label: L('How did it turn out?', 'كيف كانت النتيجة؟'), four: true })}`;
const lookBody = () => `<p class="nm">${line('How do we run the client’s design review?')}</p>
  <ul style="margin-top:12px"><li class="opt">${icon('CheckBold', { size: 16 })}<span class="m5">${line('One review workshop with the client')}</span></li><li class="opt mute"><span class="no"></span><span>${line('Written comments on each section')}</span></li></ul>
  <p class="t-note mute" style="margin-top:12px">${L('Decided 24 February, because', 'تقرّر في 24 فبراير، والسبب')}</p><p class="t-note">${line('A workshop gathers all comments in one sitting, inside the ten working days clause 7.1 allows.')}</p>`;

const quiet = () => [[3, L('points to answer on the charter', 'نقاط في الميثاق بانتظار الإجابة')], [6, L('plans without a second opinion', 'خطط بلا رأي ثانٍ')], [13, L('contract dates to set', 'موعدًا في العقد ينتظر التحديد')], [12, L('gaps in the registers', 'فجوة في السجلات')], [3, L('drafts to confirm', 'مسودات للتأكيد')], [3, L('lessons from an earlier project', 'دروس من مشروع سابق')]];
/** What falls in the next two weeks, all of it. The approval due on 15 March isn't here because it is a question higher on the page, with its date. */
const [SECOND, SPEC] = DECISIONS;
const COMING = () => [
  [SECOND.due, typed(SECOND.name), L('For Omar Saleh to approve', `بانتظار الاعتماد · ${person('omar')}`)],
  ['2027-03-21', typed('Build secure messaging'), `${person('sami')} · ${L('no check-in yet', 'لا تقدير بعد')}`],
  ['2027-03-24', L('Off track, unless go-live at the pace so far comes back to 31 August', 'خارج المسار، ما لم يرجع موعد التشغيل بالوتيرة الحالية إلى 31 أغسطس'), L('The status the sponsor will see', 'الحالة التي سيراها الراعي')],
  [SPEC.due, typed(SPEC.name), L('For Omar Saleh to decide', `بانتظار القرار · ${person('omar')}`)],
];
/** A dated row opens from its name, and the whole of it is the name's: the date and the space beside it. Only a source on it is a button of its own. `d` is a day, or [day, words] where the date is a doubt. */
const comingRow = ([d, w, n, by]) => { const at = Array.isArray(d) ? d[1] : shortDate(d); return `<li><div class="row by"><b class="when nb">${at}</b><span class="grow"><a class="stretch" href="#" aria-label="${w.replace(/<[^>]+>/g, '')}${L(', ', '، ')}${at}"><span class="${w.includes('<bdi') ? 'two' : 'whole'}" style="font-weight:500">${w}</span></a>${n || by ? `<span class="t-note mute">${n ?? ''}${by ? ` ${src(by)}` : ''}</span>` : ''}</span></div></li>`; };
const spare = () => `<section>${head(L('When you have time', 'حين يتسع الوقت'))}<ul class="rows quiet2" style="margin-top:4px">${quiet().map(quietRow).join('')}</ul></section>`;
const ahead = () => `<section>${head(L('Coming up', 'المواعيد القادمة'))}<ul class="rows" style="margin-top:4px">${COMING().map(comingRow).join('')}</ul></section>`;
/** People prompts and private reviews stay folded, for a screen that is shared. */
const foot = (s, rule = true) => { const more = `<div class="acts"${phone() ? ' style="margin-top:8px"' : ''}>${act(L('Prepare another meeting', 'التحضير لاجتماع آخر'), '#', { sm: true })}${act(L('What changed since you last looked', 'ما تغيّر منذ آخر زيارة'), '#', { sm: true })}</div>`; return `<div style="margin-top:${phone() ? 20 : 28}px${rule ? ';border-top:1px solid var(--hair)' : ''}">${locked('private', s.private, `<ul class="rows" style="padding-inline-start:32px">${[L('Prompts about people', 'تنبيهات عن الأشخاص'), L('Private reviews', 'المراجعات الخاصة')].map((w) => `<li><a class="row" href="#"><span class="grow nm" style="font-weight:500">${w}</span>${caret()}</a></li>`).join('')}</ul>`, phone() ? '' : more)}</div>${phone() ? more : ''}`; };

/* ------------------------------------------------------------------ an ordinary day */
const mast = (d, st) => `<header class="mast"><span class="t-body b">${L('Good morning, Layla', 'صباح الخير')}</span><span class="t-body mute">${weekday(d)} ${date(d)}</span><span class="end">${strip(st)}</span></header>`;
const FOUR = (s) => (openQ(s) ? say('matters', 'questions', { n: openQ(s), who: 'Salma' }) : say('matters', 'answered'));
const EIGHT = () => say('matters', 'moves', { n: 8 });
const LOOK = () => say('matters', 'look');
/** What was last heard from the client. It follows the answers given on this page. */
const silence = (s, short) => (heard(s) ? L('Last recorded today.', 'آخر ما سُجّل من العميل كان اليوم.') : short ? L('Nothing recorded since 17 February.', 'لا شيء مسجّل من العميل منذ 17 فبراير.') : L('Nothing recorded from Qamar Health Cluster since 17 February.', 'لا شيء مسجّل من العميل منذ 17 فبراير.'));
function trouble(s) {
  const st = states(s); const qs = QUESTIONS(s);
  if (phone()) {
    const q = qs.find((x) => x.id === s.q); const shut = (x) => x.chosen && !x.still;
    const cards = [
      !s.asked && { id: 'late', title: say('today', 'waits', { held: 19, late: 2 }), body: '<div data-draw="chain"></div>', foot: `${askNow(s, true)}<div class="acts">${chainWays()}</div>` },
      !settledQ(s) && { id: 'salma', title: FOUR(s), body: q ? `<button class="act sm" data-do="open:" data-key="open:">${icon('CaretLeftBold', { size: 13, flip: true })}${L('All four', 'الأسئلة الأربعة')}</button><div class="qs" style="margin-top:8px">${questionBlock(q, s)}</div>` : `<div class="who">${face(PEOPLE.salma[0], 'client', 'small')}<span class="t-note">${env.rtl ? line('Salma Rahman', 'b') : ''}<span class="mute">${silence(s, true)}</span></span></div><ul class="rows" style="margin-top:8px">${qs.map((x) => `<li><button class="row" data-do="open:${x.id}" data-key="open:${x.id}"><span class="grow"><span class="nm${shut(x) ? ' mute' : ''}">${x.title}</span><span class="t-note mute" style="display:block">${shut(x) ? L('Recorded today', 'سُجّلت الإجابة اليوم') : x.still || x.short}</span></span>${shut(x) ? icon('CheckBold', { size: 16 }) : caret()}</button></li>`).join('')}</ul>`, foot: second(CALL(), 'call', { wide: true }) + `<div class="acts">${writeTo(s)}</div>` },
      !s.moved && !s.notNow && { id: 'past', title: EIGHT(), body: `<div data-draw="moves"></div><div style="margin-top:8px">${moveWords(s)}</div>`, foot: moveActs(s) },
      !s.looked && { id: 'look', title: LOOK(), body: lookBody(), foot: lookAnswer(s) },
    ].filter(Boolean);
    /* A settled card leaves the deck; what was done stays under it, with the way back, until the page is left. */
    const settled = [s.asked && askNow(s), settledQ(s) && `${done(L('Four answers recorded', 'سُجّلت الإجابات الأربع'), 'unanswer')}${writeTo(s, act, { sm: true })}`, (s.moved || s.notNow) && done(s.moved ? L('24 tasks moved', 'نُقلت 24 مهمة') : L('Not this week', 'ليس هذا الأسبوع'), 'unmove'), s.looked && done(L(`Turned out: ${outcome(s).toLowerCase()}`, `النتيجة: ${outcome(s)}`), 'unlook')].filter(Boolean);
    s.at = Math.min(s.at, Math.max(0, cards.length - 1));
    return `<div class="desk">${cards.length ? deck(cards, st, s.at) : `<div style="padding:16px 20px 20px">${lead(say('today', 'more'))}</div>`}${settled.length ? `<div class="settled">${settled.map((x) => `<div class="acts">${x}</div>`).join('')}</div>` : ''}</div><section class="wrap sec"><div class="in"><div class="pile">${ahead()}${spare()}</div>${foot(s)}</div></section>`;
  }
  const wide = env.wide;
  const past = `<section>${head(EIGHT().join(' '))}<div data-draw="moves" style="margin-top:14px"></div><div class="mv">${moveWords(s)}${moveActs(s)}</div></section>`;
  const look = `<section>${head(LOOK().join(' '))}<div style="margin-top:8px">${lookBody()}${lookAnswer(s)}</div></section>`;
  return `<section class="wrap"><div class="in">${mast(TODAY, st)}${lead(say('today', 'waits', { held: 19, late: 2 }))}
    <div data-draw="chain" style="margin-top:${env.rtl ? 24 : 32}px"></div>
    <div class="acts" style="margin-top:24px">${askNow(s)}${chainWays()}${s.asked ? '' : `<span class="t-note mute">${L('They get one question: when will it be done?', 'يصل كلًّا منهما سؤال واحد: متى ينتهي العمل؟')}</span>`}</div></div></section>
  <section class="wrap band" style="margin-top:${env.rtl ? 40 : 48}px"><div class="in"><header class="asks"><div class="who" style="gap:16px">${face(PEOPLE.salma[0], 'client', 'large')}<div><h2 class="t-title">${FOUR(s).join(' ')}</h2><p class="t-note mute">${env.rtl ? `<span class="line m5" dir="ltr">${typed('Salma Rahman')}, ${typed('Qamar Health Cluster')}</span>` : ''}${silence(s)}</p></div></div><div class="acts">${second(CALL(), 'call')}${writeTo(s)}</div></header>
    <div class="qs" style="margin-top:${wide ? 32 : 28}px">${qs.map((q) => questionBlock(q, s)).join('')}</div></div></section>
  <section class="wrap sec"><div class="in"><div class="cols">${wide ? `<div class="c7 pile">${past}${spare()}</div><div class="c5 pile" style="padding-inline-start:40px">${look}${ahead()}</div>` : `<div class="pile" style="grid-column:1/-1">${past}${look}${ahead()}${spare()}</div>`}</div>${foot(s)}</div></section>`;
}

/* ------------------------------------------------------------------ the brief for the call */
/**
 * One page to talk from, built on the app's meeting brief: what to ask, with room for each answer as it comes, and what each side owes the other. It is read where someone
 * else may be looking, so nothing that stands open on it is about a colleague or is a forecast of ours: no share done, no name, no date at the pace so far. What the client is
 * likely to ask, each opened by a line that can be said aloud, is for the manager alone and stays behind the locked row. The page opens with the sidebar folded and a phone's bar
 * without go-live, for the same reason. It follows its own answers: the count, the line under it, both lists and the words that are copied or printed change as each is recorded.
 */
const RELEASE = MILESTONES.find((m) => m.open);
/** The testing release carries both of its dates until an answer settles one of them. */
const releaseDay = (s) => (s.testing ? (s.testing === '22' ? RELEASE.open : RELEASE.due) : null);
const settledOn = () => L('Recorded today', 'سُجّل اليوم');
const OWED = (s) => [
  ['2027-03-07', 'Solution design accepted', `${red(L('3 days late', 'متأخر 3 أيام'))} · ${inContract()}`, 'M2'], ['2027-04-30', 'Integration complete', inContract(), 'M3'],
  releaseDay(s) ? [releaseDay(s), RELEASE.name, settledOn()] : [[RELEASE.due, dueOf(RELEASE, true)], RELEASE.name, L('The contract holds both dates', 'والموعدان كلاهما في العقد')],
  ['2027-07-18', 'Train forty client staff as trainers', inSchedule()], ['2027-08-03', 'User acceptance testing complete', inContract(), 'M5'], ['2027-08-31', 'Go-live', inContract(), '4.4'], ['2027-09-26', 'Hand over and close the project', inSchedule()],
];
const inContract = () => L('In the contract', 'في العقد'); const inSchedule = () => L('In the Schedule', 'في الجدول الزمني');
const OWING = (s) => [['2027-03-15', 'The client’s written approval of the hosting company.', s.hosting === 'yes' ? L('Approved in writing, recorded today', 'اعتُمدت كتابيًا، وسُجّل ذلك اليوم') : s.hosting ? NOT_YET() : L('Needed in 5 days', 'مطلوبة خلال 5 أيام'), s.hosting ? undefined : 'D1'], ['2027-05-23', 'Anonymised test data from the client', inSchedule()]];
const WE_OWE = () => L('What we owe Qamar', 'ما علينا تجاه العميل'); const THEY_OWE = () => L('What Qamar owes us', 'ما على العميل تجاهنا');
const owedRow = ([d, name, words, by]) => comingRow([d, typed(name), words, by]);
/** Go-live's three dates with their fixed words, one a line. */
const GO = () => [[GOLIVE.due, L('in the contract', 'في العقد'), src('4.4')], [GOLIVE.plan, L('if the rest goes to plan', 'إن سار الباقي حسب الخطة')], [GOLIVE.pace, L('at the pace so far', 'بالوتيرة الحالية')]];
/** Plan, opened with one of its changes already chosen. */
const planWith = (id) => `plan.html#${[...location.hash.slice(1).split(',').filter((x) => x && !x.startsWith('state=')), `state=${id}`].join(',')}`;
const aloud = (words) => `<p class="aloud">${words}</p>`;
/** What the manager may need to say, for the manager's eyes. */
const mineAlone = () => `<div class="cols alone"><section class="c6">${head(L('If the design comes up', 'إذا سأل العميل عن التصميم'), '', { sub: true })}${aloud(L(`Your ten working days would run from 22 March to 4 April, if both finish as planned ${src('7.1')}`, `أيام العمل العشرة لمراجعتكم تمتد من 22 مارس إلى 4 أبريل، إذا انتهت المهمتان كما هو مخطط ${src('7.1')}`))}<ul class="rows" style="margin-top:4px">${[['2027-03-17', LATE()[0].name], ['2027-03-21', LATE()[1].name]].map(comingRow).join('')}</ul><p class="t-note" style="margin-top:8px">${L('The integration section waits for Qamar’s interface specification.', 'قسم التكامل بانتظار مواصفة الواجهة من العميل.')} <span class="mute">${L(`With Omar Saleh, to decide by ${date(SPEC.due)}.`, `والقرار لدى الراعي، مطلوب حتى ${date(SPEC.due)}.`)}</span></p></section>
    <section class="c6">${head(L('If go-live comes up', 'إذا سأل العميل عن موعد التشغيل'), '', { sub: true })}<ul class="three">${GO().map(([d, words, by]) => `<li><b class="t-name nb${d > GOLIVE.due ? ' latew' : ''}">${date(d)}</b> <span class="t-note mute">${words}${by ? ` ${by}` : ''}</span></li>`).join('')}</ul><p class="t-note bal" style="margin-top:10px">${L('Starting the build during the review brings back 31 August, if the rest goes to plan.', 'البدء بأعمال البناء أثناء المراجعة يُرجع موعد التشغيل إلى 31 أغسطس، إن سار الباقي حسب الخطة.')}</p><a class="act sm" href="${planWith('early')}">${L('See it on Plan', 'عرض ذلك في الخطة')}</a></section></div><div class="acts">${act(L('Let Deputy choose the one difficult topic', 'ترك اختيار الموضوع الصعب للنائب'), '#', { sm: true })}</div>`;
function call(s) {
  const wide = env.wide; const qs = QUESTIONS(s); const left = openQ(s); const shown = ['Solution design accepted', 'Integration complete', RELEASE.name, 'Go-live'];
  const side = `<section>${head(WE_OWE(), '', { sub: true })}<ul class="rows${releaseDay(s) ? '' : ' doubt'}" style="margin-top:4px">${OWED(s).filter(([, n]) => shown.includes(n)).map(owedRow).join('')}</ul>${act(L('All 7, to the handover on 26 September', 'كلها، وعددها 7، حتى التسليم في 26 سبتمبر'), 'list:owed', { sm: true })}</section>
    <section>${head(THEY_OWE(), '', { sub: true })}<ul class="rows${releaseDay(s) ? '' : ' doubt'}" style="margin-top:4px">${OWING(s).map(owedRow).join('')}</ul></section>`;
  const tools = `${act(L('Print', 'طباعة'), 'print', { sm: true })}${act(L('Copy as text', 'نسخ كنص'), 'copycall', { sm: true })}`;
  return `<section class="wrap"><div class="in">${phone() ? pageName(CALL(), left ? L(`${left} to answer`, count(left, [], ['سؤال واحد بلا إجابة', 'سؤالان بلا إجابة', 'أسئلة بلا إجابة', 'سؤالًا بلا إجابة'])) : L('All answered', 'أُجيب عنها كلها')) : `<header class="mast"><button class="act sm" data-do="endcall" data-key="endcall">${icon('CaretLeftBold', { size: 13, flip: true })}${L('Today', 'اليوم')}</button><span class="t-body b">${CALL()}</span><span class="end">${tools}</span></header>`}
    ${lead(left ? say('call', 'open', { n: left }) : say('call', 'done'))}
    <p class="t-body mute bal" style="margin-top:8px">${env.rtl ? `<span class="line m5" dir="ltr">${typed('Salma Rahman')}, ${typed('Qamar Health Cluster')}</span>` : `<span style="display:inline-block">${typed('Salma Rahman')}, ${typed('Qamar Health Cluster')}.</span> `}${silence(s, true)}</p>${left ? '' : `<div class="acts" style="margin-top:${phone() ? 16 : 20}px">${writeTo(s, go, { wide: phone() })}<span class="t-note mute bal">${L('The four answers and their clauses, written back to her.', 'الإجابات الأربع وبنودها، مكتوبة إلى العميل.')}</span></div>`}</div></section>
  <section class="wrap" style="padding-top:${phone() ? 24 : 32}px"><div class="in cols talk"><div class="c7 qs one"${wide ? '' : ' style="grid-column:1/-1"'}>${qs.map((q, i) => `<div class="ask${q.chosen && !q.still ? ' answered' : ''}"><span class="t-name mute num">${i + 1}</span>${questionBlock(q, s)}</div>`).join('')}</div><div class="c5 pile"${wide ? ' style="padding-inline-start:40px"' : ` style="grid-column:1/-1;margin-top:${phone() ? 44 : 56}px"`}>${side}</div></div>
    <div class="in" style="margin-top:${phone() ? 28 : 36}px"><div style="border-top:1px solid var(--hair)">${locked('alone', s.alone, mineAlone())}</div>${phone() ? `<div class="acts">${tools}</div>` : ''}</div></section>${paper(s)}`;
}
/** What leaves the page, as text or on paper: the questions with their clauses and any answer, and what each side owes. Nothing about a colleague, and no forecast. Both are filled from this. */
const words = (h) => h.replace(/<button class="src"[^>]*>(.*?)<\/button>/g, '($1)').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
const outside = (s) => {
  const from = { hosting: ['B.4'], testing: ['4.3', 'B.2'], annex: ['1.1'], reports: ['6.2', 'B.3'] }; const answer = (q) => (q.id === 'testing' ? date(releaseDay(s)) : q.id === 'annex' ? L('file added', 'أُضيف الملف') : words(q.plain.find(([k]) => k === q.chosen)[1]).toLowerCase());
  const row = ([d, name, note, by]) => [Array.isArray(d) ? dueOf(RELEASE, false) : date(d), name.replace(/\.$/, ''), words(`${note}${by ? ` ${src(by)}` : ''}`)];
  return { title: CALL(), day: `${weekday(TODAY)} ${date(TODAY)}`, with: ['Salma Rahman', 'Qamar Health Cluster'], questions: QUESTIONS(s).map((q) => ({ title: words(q.title), from: from[q.id].map((k) => words(src(k)).slice(1, -1)).join(L('; ', '؛ ')), answer: q.chosen ? L(`Answer: ${answer(q)}`, `الإجابة: ${answer(q)}`) : '' })), lists: [[WE_OWE(), OWED(s).map(row)], [THEY_OWE(), OWING(s).map(row)]] };
};
const callText = (s) => { const o = outside(s); return [o.title, o.day, o.with.join(', '), '', ...o.questions.map((q, i) => `${i + 1}. ${q.title} (${q.from})${q.answer ? ` ${q.answer}.` : ''}`), ...o.lists.flatMap(([h, rows]) => ['', h, ...rows.map(([d, name, note]) => `${d}  ${name}. ${note}`)])].join('\n'); };
const paper = (s) => { const o = outside(s); return `<article class="onpaper"><h1>${o.title}</h1><p>${o.day}</p><p dir="ltr">${o.with.map((n) => typed(n)).join(', ')}</p><h2>${L('Questions', 'الأسئلة')}</h2><ol>${o.questions.map((q, i) => `<li><span>${i + 1}</span><div><p>${q.title}</p><p>${q.from}</p>${q.answer ? `<p><b class="b" style="color:var(--ink)">${q.answer}</b></p>` : ''}</div></li>`).join('')}</ol>${o.lists.map(([h, rows]) => `<h2>${h}</h2><ul>${rows.map(([d, name, note]) => `<li><b class="b nb">${d}</b><div><p>${typed(name)}</p><p>${note}</p></div></li>`).join('')}</ul>`).join('')}</article>`; };

/* ------------------------------------------------------------------ the other days */
/** These days didn't happen on the demo project. Each is drawn from the Schedule's own first dates and says so in the house style. */
const DAYS = { good: '2027-02-28', clear: '2027-04-18', new: '2027-01-11' };
const readyRow = ([who, name, more]) => `<li><a class="row by" href="#">${face(PEOPLE[who][0], PEOPLE[who][2], 'small')}<span class="grow"><span class="two" style="font-weight:500">${typed(name)}</span><span class="t-note mute">${typed(PEOPLE[who][1])}${more ? ` · ${more}` : ''}</span></span></a></li>`;
const starts = (d) => L(`planned from ${date(d)}`, `مخطط من ${date(d)}`);
function other(s) {
  const d = DAYS[s.day]; const wide = env.wide;
  const page = {
    good: {
      st: ['open'], lead: say('today', 'met', { early: 7 }), pic: 'good',
      acts: go(L('Prepare the payment request', 'إعداد طلب الدفعة'), 'none', { wide: phone() }) + act(L('Read the acceptance', 'قراءة القبول'), '#'),
      note: L(`This acceptance releases ${percent(20)} of the fee ${src('8.2')}`, `يُطلق هذا القبول ${percent(20)} من الأتعاب ${src('8.2')}`),
      next: [L('Can start now', 'يمكن أن يبدأ الآن'), [['tariq', 'Build appointment booking', starts('2027-03-01')], ['sami', 'Integrate with the hospital information system', starts('2027-03-01')]]],
      coming: [['2027-03-15', typed('The client’s written approval of the hosting company.'), L('Needed from Qamar', 'مطلوبة من العميل'), 'D1'], ['2027-04-30', typed('Integration complete'), L('In the contract. The Schedule has it on 25 April.', 'في العقد، وهو في الجدول الزمني 25 أبريل.')]],
    },
    clear: {
      st: [], lead: say('today', 'clear'), pic: 'clear', acts: '',
      next: [L('Under way', 'قيد التنفيذ'), [['sami', 'Integrate with the hospital information system'], ['tariq', 'Build test results and prescription renewals'], ['rami', 'Production environment ready']]],
      dates: true, coming: [['2027-05-13', typed('Production environment ready'), L('Due in the Schedule. 15 May in the contract', 'موعده في الجدول الزمني، و15 مايو في العقد'), 'B.5'], ['2027-05-23', typed('Anonymised test data from the client'), L('Planned, from Salma Rahman', `مخطط · ${person('salma')}`)], [['2027-06-15', L('15 or 22 Jun', '15 أو 22 يونيو')], typed('Release for user acceptance testing'), L('The contract holds both dates.', 'والموعدان كلاهما في العقد.')]],
    },
    new: {
      st: ['open'], lead: say('today', 'facts', { n: 33 }), pic: 'fresh',
      acts: go(L('Check the first fact', 'مراجعة المعلومة الأولى'), 'none', { wide: phone() }) + act(L('Read the contract', 'قراءة العقد'), '#'),
      note: L('Planning uses only what you confirm.', 'لا يُبنى التخطيط إلا على ما تؤكده.'),
      next: [L('After that', 'وبعد ذلك'), null],
      coming: [['2027-01-17', typed('Project kick-off'), inContract(), 'M1'], ['2027-03-07', typed('Solution design accepted'), inContract(), 'M2'], ['2027-04-30', typed('Integration complete'), inContract(), 'M3']],
    },
  }[s.day];
  const after = page.next[1] ? `<ul class="rows" style="margin-top:4px">${page.next[1].map(readyRow).join('')}</ul>` : `<ul class="rows" style="margin-top:4px">${[[4, L('issues to settle in the contract', 'مسائل في العقد للحسم')], [3, L('questions only the client can answer', 'أسئلة لا يجيب عنها إلا العميل')], [7, L('plans to draft from what you confirm', 'خطط تُصاغ مما تؤكده')]].map(quietRow).join('')}</ul>`;
  const top = `${phone() ? `<p class="named t-note" style="min-height:44px"><span class="mute">${weekday(d)} ${date(d)}</span>${page.st.length ? strip(page.st) : ''}</p>` : mast(d, page.st)}
    ${lead(page.lead)}<div data-draw="${page.pic}" style="margin-top:${phone() ? 28 : 40}px"></div>
    ${page.acts ? `<div class="acts" style="margin-top:${phone() ? 24 : 32}px">${page.acts}${page.note ? `<span class="t-note mute">${page.note}</span>` : ''}</div>` : ''}`;
  return `<section class="wrap"><div class="in">${top}</div></section><section class="wrap band" style="margin-top:${wide ? 56 : 40}px"><div class="in cols"><div class="c6">${head(page.next[0])}${after}</div><div class="c6"${phone() ? ' style="margin-top:36px"' : ''}>${head(L('Coming up', 'المواعيد القادمة'))}<ul class="rows${page.dates ? ' doubt' : ''}" style="margin-top:4px">${page.coming.map(comingRow).join('')}</ul></div></div></section><section class="wrap" style="padding-top:12px"><div class="in">${foot(s, false)}</div></section>`;
}

/* The facts read in the contract, by kind, each a stone that fills as it is confirmed. */
const FACTS = () => [[4, L('Scope', 'النطاق')], [5, L('Deliverables', 'المُخرَجات')], [2, L('Acceptance', 'القبول')], [7, L('Milestones', 'المعالم')], [6, L('Payments', 'الدفعات')], [1, L('Penalty', 'الغرامة')], [8, L('Obligations', 'الالتزامات')]];
const fresh = () => `<div class="facts">${FACTS().map(([n, w]) => `<a href="#" class="fact"><span class="t-note"><b class="b">${w}</b> <span class="mute num">${n}</span></span>${stones(Array(n).fill('open'), { alt: count(n, ['fact to check', 'facts to check'], ['معلومة واحدة', 'معلومتان', 'معلومات', 'معلومة']) })}</a>`).join('')}</div>`;
/** The good day is the ordinary day's own drawing, resolved: the same people in the same places, the late ticks gone, and seven ink ticks of room before the contract's date. */
const goodPic = (w) => {
  const [a, b] = LATE(); const fin = (d) => L(`Finished ${date(d)}`, `أُنجزت في ${date(d)}`);
  return chain(w, { today: DAYS.good, late: [{ ...a, note: person('yousef'), done: fin('2027-02-14') }, { ...b, note: person('dana'), done: fin('2027-02-10') }], then: [{ ...REVIEW(), done: true, lines: [person('salma'), L('10 working days', '10 أيام عمل')], short: `${person('salma')} · ${L('10 working days', '10 أيام عمل')}` }, { ...ACCEPT(), done: true, lines: [L('28 February', '28 فبراير')], short: L('28 February', '28 فبراير') }], early: { days: 7, from: '2027-02-28', due: '2027-03-07', words: L('7 days early', 'قبل موعده بسبعة أيام') }, wait: { n: 15, words: [L('15 others', '15 التزامًا'), L('no longer wait', 'لم تعد تنتظر')] } });
};

const golive = (s) => (s.day === 'good' || s.day === 'clear' ? (env.size === 'phone' ? L(`Go-live ${shortDate('2027-08-22')} if the rest goes to plan`, `التشغيل ${shortDate('2027-08-22')} إن سار الباقي حسب الخطة`) : `<span>${L(`${shortDate(GOLIVE.due)} in the contract`, `${shortDate(GOLIVE.due)} في العقد`)}</span><span>${L(`${shortDate('2027-08-22')} if the rest goes to plan`, `${shortDate('2027-08-22')} إن سار الباقي حسب الخطة`)}</span>`) : undefined);

function light(e) {
  const at = e.target.closest?.('[data-holds]'); const pic = document.querySelector('[data-draw=chain] .draw'); if (!pic) return; pic.classList.toggle('lit', !!at);
  if (at) for (const el of pic.querySelectorAll('[data-lane]')) el.classList.toggle('on', at.dataset.holds.split(' ').includes(el.dataset.lane));
}
/** A milestone is late in the masculine and a task in the feminine. */
const past = (d, name) => (d < TODAY ? `<span class="latew">${isMilestone(name) ? lateWords(between(d, TODAY)) : late(between(d, TODAY))}</span>` : '');
/** A commitment as every list gives it: its name, who has it and its date. The testing release has both of its dates, until the question about them is answered. */
const listed = (s) => ([name, d, who]) => ({ name: typed(name), plain: name, note: people(who), end: name !== RELEASE.name ? `${shortDate(d)}${past(d, name)}` : releaseDay(s) ? `${shortDate(releaseDay(s))}<span>${L('recorded today', 'سُجّل اليوم')}</span>` : dueOf(RELEASE) });
/** Each press is kept, drawn and said: `words` is what a screen reader hears of it. */
const set = (key, value, words) => (_, a) => { a.state[key] = value; a.render(); a.tell(words?.(a.state) ?? ''); };
const UNDONE = () => L('Undone', 'تُراجع عنه');
/** An answer to a question: what was recorded, and how many are still open. */
const recorded = (s, key) => `${key === 'hosting' && s.hosting === 'no' ? NOT_YET() : L('Recorded today', 'سُجّلت الإجابة اليوم')}. ${FOUR(s).join(' ')}`;
const answer = (key) => (v, a) => { a.state[key] = v; a.render(); a.tell(recorded(a.state, key)); };

const page = {
  title: ['Today', 'اليوم'],
  state: (o) => ({ day: ['good', 'clear', 'new'].includes(o.state) ? o.state : undefined, call: /^call/.test(o.state), at: o.state === 'question' ? 1 : Number(/^card(\d)$/.exec(o.state)?.[1] ?? 1) - 1, q: o.state === 'question' ? 'hosting' : null, asked: false, drafted: o.state === 'message' ? { questions: true } : {}, alone: o.state === 'callopen', ...(o.state === 'callnot' ? { hosting: 'no', testing: '22', annex: true, reports: 'both' } : o.state === 'callsome' ? { hosting: 'yes', testing: '22' } : o.state === 'callall' ? { hosting: 'yes', testing: '22', annex: true, reports: 'both' } : {}), want: o.state }),
  frame: (s) => ({ space: 'today', count: s.day ? (s.day === 'clear' ? 0 : 1) : states(s).length, early: !!s.day, golive: s.call && phone() ? '' : golive(s), drafts: s.day ? 0 : undefined, today: s.day ? DAYS[s.day] : TODAY, band: !s.day && !s.call, back: s.call ? ['today', L('Today', 'اليوم')] : undefined }),
  render: (s) => (s.call ? call(s) : s.day ? other(s) : trouble(s)),
  draw: {
    chain: chainPic, fresh, good: goodPic,
    clear: (w) => countdown(w, { today: DAYS.clear, until: '2027-04-30', marksAt: [{ date: '2027-04-25', words: L('Integration complete in the Schedule', 'اكتمال التكامل في الجدول الزمني') }, { date: '2027-04-30', words: L('Its date in the contract', 'موعده في العقد') }] }),
    waits: (w) => waits(w, { items: [{ days: 5, from: TODAY, words: L(`<b class="b">${days(5)}</b> until it is needed, 15 March ${src('D1')}`, `<b class="b">بقيت 5\u00a0أيام</b> على موعد الموافقة، 15 مارس ${src('D1')}`) }, { days: 49, from: TODAY, words: L(`<b class="b">Seven weeks</b> is what it took last time ${src('lesson')}`, `<b class="b">سبعة أسابيع</b> استغرقتها الموافقة في المرة السابقة ${src('lesson')}`) }] }),
    moves: (w, s) => moves(w, { rows: PAST, today: TODAY, from: '2027-01-21', to: '2027-05-31', p: s.p ?? 1 }),
  },
  /** The drawings as lists: the same names and dates, all of them. */
  lists: {
    chain: (s) => ({ title: L('What waits on two late tasks', 'ما ينتظر المهمتين المتأخرتين'), note: L('The date is the one each commitment is due.', 'التاريخ هو موعد كل التزام.'), groups: [[L('The two late tasks', 'مهمتان متأخرتان'), LATE().map((r) => ({ name: r.name, plain: r.plain, note: r.note, state: 'late', end: `${shortDate(r.due)}<span class="latew">${r.lateWords}</span>` })), true], [L('Wait on both', 'التزامان ينتظرانهما معًا'), [{ ...listed(s)(HELD.main[0]), note: `${people(HELD.main[0][2])}<br>${L('Starts when both are in', 'تبدأ بعد وصولهما')}`, end: shortDate(HELD.main[0][1]) }, listed(s)(HELD.main[1])], true], [L('Start after the acceptance', 'تبدأ بعد القبول'), HELD.after.map(listed(s))], [L('Wait on the document alone', 'التزامان ينتظران الوثيقة وحدها'), HELD.document.map(listed(s)), true]] }),
    moves: () => ({ title: L('24 tasks that would move', '24 مهمة ستُنقل'), note: L('Its finish now, and once moved.', 'موعد انتهائها الآن، وبعد النقل.'), groups: [[L('Planned before today', 'مخططة قبل اليوم'), PAST], [L('Follow them', 'تليها'), WORK.filter((r) => !PAST.includes(r))]].map(([h, rows]) => [h, rows.map(([name, , to, , next, who]) => ({ name: typed(name), plain: name, note: people(who), end: `${shortDate(next)}<span>${L(`now ${shortDate(to)}`, `الآن ${shortDate(to)}`)}</span>` }))]) }),
    owed: (s) => ({ title: WE_OWE(), groups: [['', OWED(s).map(([d, name, note]) => { const day = Array.isArray(d) ? null : d; return { name: typed(name), plain: name, note: `${L('Due ', 'الموعد ')}${day ? date(day) : dueOf(RELEASE, false)}`, end: day ? shortDate(day) : dueOf(RELEASE), ...(note === settledOn() ? { note } : { note: words(note) }) }; })]] }),
  },
  mine: (s) => draftsMade(s, { questions: WRITE, answers: WRITE }),
  /** The brief for the call is read beside someone else. */
  folds: (s) => !!s.call,
  /** Turning the phone keeps the card in the hand. */
  hold,
  /** The stones follow the card in the hand, and only that card's words show. */
  after: (s, a) => {
    const el = document.querySelector('[data-deck]'); if (!el) return; hold(s); const cards = [...el.children]; const dots = [...document.querySelectorAll('.dots button')];
    el.addEventListener('scroll', () => { if (innerWidth !== env.width || !el.isConnected) return; const at = Math.min(cards.length - 1, Math.round(Math.abs(el.scrollLeft) / step(el))); if (at === s.at) return; s.at = at; cards.forEach((c, i) => { c.inert = i !== at; if (i === at) c.removeAttribute('aria-hidden'); else c.setAttribute('aria-hidden', 'true'); }); dots.forEach((d, i) => (i === at ? d.setAttribute('aria-current', 'true') : d.removeAttribute('aria-current'))); a.tell(`${dots[at]?.getAttribute('aria-label') ?? cards[at].querySelector('.t-lead').textContent}`); }, { passive: true });
  },
  opens: (s) => { if (s.want === 'message') { s.reading = 'questions'; return () => draftPanel(LETTERS.questions(s)); } return s.want === 'list' ? () => listPanel(page.lists.chain(s)) : null; },
  /** A late task lights what it holds, for a pointer and for the keyboard alike. */
  listen: { mouseover: light, focusin: light },
  on: {
    ...drafting(LETTER),
    card: (i, a) => { const el = document.querySelector('[data-deck]'); a.state.at = -1; el.scrollTo({ left: (env.rtl ? -1 : 1) * i * step(el), behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'instant' : 'smooth' }); if (Math.round(Math.abs(el.scrollLeft) / step(el)) === Number(i)) { a.state.at = Number(i); a.render(); } },
    ask: set('asked', true, () => L('Asked Yousef and Dana today', 'سُئلا اليوم عن موعد الإنجاز')), unask: set('asked', false, UNDONE), private: (_, a) => { a.state.private = !a.state.private; a.render(); }, alone: (_, a) => { a.state.alone = !a.state.alone; a.render(); },
    move: set('moved', true, () => L('24 tasks moved', 'نُقلت 24 مهمة')), notnow: set('notNow', true, () => L('Not this week', 'ليس هذا الأسبوع')), unmove: (_, a) => { const back = a.state.moved ? 'move' : 'notnow'; a.state.moved = false; a.state.notNow = false; a.render(); a.land(back); a.tell(UNDONE()); },
    look: (v, a) => { a.state.looked = v; a.render(); a.tell(L(`Turned out: ${outcome(a.state).toLowerCase()}`, `النتيجة: ${outcome(a.state)}`)); }, unlook: (_, a) => { const was = a.state.looked; a.state.looked = null; a.render(); a.land(`look:${was}`); a.tell(UNDONE()); },
    hosting: answer('hosting'), testing: answer('testing'), reports: answer('reports'), file: (_, a) => answer('annex')(true, a), unfile: set('annex', false, UNDONE),
    open: (id, a) => { const was = a.state.q; a.state.q = id || null; a.render(); a.land(id ? `q-${id}` : `open:${was}`); }, unanswer: (_, a) => { Object.assign(a.state, { hosting: null, testing: null, reports: null, annex: false, q: null }); a.render(); a.tell(UNDONE()); }, none: () => {},
    call: (_, a) => { a.state.call = true; a.state.alone = false; a.render(); scrollTo(0, 0); }, endcall: (_, a) => { a.state.call = false; a.render(); a.land('call'); },
    print: () => print(), copycall: (_, a) => { navigator.clipboard?.writeText(bare(callText(a.state))).catch(() => {}); a.tell(L('Copied', 'نُسخ النص')); },
  },
};
export default page;
