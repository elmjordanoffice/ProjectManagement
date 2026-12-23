/**
 * The large thing's fixed forms, for every page that is a brief. Code fills them from the records; nobody writes a headline.
 * Each page lists its forms in the order they are tried: the first one that is true is shown.
 *
 * A form is at most two lines of 21 characters (24 in Arabic, whose letters are narrower), so a phone never needs a third. On a tablet and a desktop two lines that
 * come to 23 characters or fewer stand on one. A form never ends in a full stop, never names a record, and a date or a
 * sum that is a forecast always has `under`, the line that says its basis.
 *
 * `kind` is one of: trouble, good, clear (nothing to do), new (a day old), little (too little data).
 */
import { env, date } from './lib/env.mjs';

const EN = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
const cap = (s) => s[0].toUpperCase() + s.slice(1);
/** A second count beside the first is a word up to nine, so two figures never compete. */
const word = (n) => EN[n] ?? String(n);
/** Arabic counts: one and two are words, 3 to 10 take the plural, 11 and up the singular. */
const ar = (n, one, two, few, many) => (n === 1 ? one : n === 2 ? two : `${n}\u00a0${n % 100 >= 3 && n % 100 <= 10 ? few : many}`);
const DAYS = ['', 'يوم', 'يومين', 'ثلاثة أيام', 'أربعة أيام', 'خمسة أيام', 'ستة أيام', 'سبعة أيام', 'ثمانية أيام', 'تسعة أيام', 'عشرة أيام'];
const byDays = (n) => (n <= 10 ? `ب${DAYS[n]}` : `بـ${n}\u00a0يومًا`);
const inDays = (n) => (n === 0 ? 'اليوم' : `خلال ${ar(n, 'يوم واحد', 'يومين', 'أيام', 'يومًا')}`);
const s = (n, one, many) => `${n}\u00a0${n === 1 ? one : many}`;
const mil = (n) => (n / 1e6).toFixed(2).replace(/\.?0+$/, '');
const cost = (n) => [[`SAR\u00a0${mil(n)} million`], [`${mil(n)}\u00a0مليون ريال`]];
const STATUS = { on: ['On track', 'في المسار الصحيح', 'في المسار الصحيح'], risk: ['At risk', 'معرّضًا للخطر', 'معرّض للخطر'], off: ['Off track', 'خارج المسار', 'خارج المسار'] };
const STAGE = { start: ['Starting up', 'الانطلاق'], planning: ['Planning', 'التخطيط'], delivering: ['Delivering', 'التسليم'], closing: ['Closing', 'الإغلاق'] };

const FACTS = { kind: 'new', when: 'Facts read in the contract wait to be checked', ex: { n: 33 }, say: ({ n }) => [[s(n, 'fact to check', 'facts to check'), 'in the contract'], [`${ar(n, 'معلومة واحدة', 'معلومتان', 'معلومات', 'معلومة')} من العقد`, 'بانتظار المراجعة']] };
const NO_CONTRACT = { kind: 'little', when: 'No contract, no plan', ex: {}, say: () => [['No contract', 'added yet'], ['لم يُضَف', 'العقد بعد']] };

export const FORMS = {
  today: { name: 'Today, project manager', forms: {
    waits: { kind: 'trouble', when: 'Late work holds other commitments up', ex: { held: 19, late: 2 }, say: ({ held, late }) => [[held === 1 ? 'One commitment waits' : `${held}\u00a0commitments wait`, late === 1 ? 'on a late task' : `on ${word(late)} late tasks`], [ar(held, 'التزام واحد', 'التزامان', 'التزامات', 'التزامًا'), `بانتظار ${ar(late, 'مهمة متأخرة', 'مهمتين متأخرتين', 'مهام متأخرة', 'مهمة متأخرة')}`]] },
    late: { kind: 'trouble', when: 'Late work that holds nothing up', ex: { n: 3 }, say: ({ n }) => [n === 1 ? ['One task is past', 'its date'] : [`${n}\u00a0tasks are past`, 'their dates'], n === 1 ? ['مهمة واحدة', 'تجاوزت موعدها'] : n === 2 ? ['مهمتان', 'تجاوزتا موعديهما'] : [ar(n, '', '', 'مهام', 'مهمة'), 'تجاوزت مواعيدها']] },
    due: { kind: 'trouble', when: 'Nothing is late; an answer is needed within a week', ex: { n: 5 }, say: ({ n }) => [['A decision is due', n === 0 ? 'today' : `in ${s(n, 'day', 'days')}`], ['قرار مطلوب', inDays(n)]] },
    facts: FACTS,
    met: { kind: 'good', when: 'A contract date was met in the last three days', ex: { early: 7 }, say: ({ early }) => [['A contract date met,', early ? `${s(early, 'day', 'days')} early` : 'on its day'], ['مَعلَم في العقد تحقّق', early ? `قبل موعده ${byDays(early)}` : 'في يومه']] },
    contract: NO_CONTRACT,
    open: { kind: 'trouble', when: 'Nothing is late or due within a week; matters are still open', ex: { n: 3 }, say: ({ n }) => [n === 1 ? ['One thing to settle,', 'and it isn’t late'] : [`${n}\u00a0things to settle,`, 'none of them late'], [`${ar(n, 'أمر واحد', 'أمران', 'أمور', 'أمرًا')} للحسم`, n === 1 ? 'وهو غير متأخر' : n === 2 ? 'ولم يتأخر أي منهما' : 'ولم يتأخر أي منها']] },
    clear: { kind: 'clear', when: 'None of the above', ex: {}, say: () => [['Nothing needs', 'you today'], ['لا شيء بحاجة', 'إليك اليوم']] },
    more: { kind: 'clear', when: 'On a phone, the last card has been answered', ex: {}, say: () => [['Nothing more needs', 'you today'], ['لا شيء آخر بحاجة', 'إليك اليوم']] },
  } },
  matters: { name: 'The other matters on Today: a heading on a desktop, a card’s large thing on a phone', forms: {
    questions: { kind: 'trouble', when: 'Questions to the client still open; the count falls as each is answered', ex: { n: 4, who: 'Salma' }, say: ({ n, who }) => [[`${cap(word(n))} ${n === 1 ? 'question' : 'questions'}`, `for ${who}`], [n === 1 ? 'سؤال واحد' : n === 2 ? 'سؤالان' : n <= 10 ? `${['ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة', 'عشرة'][n - 3]} أسئلة` : ar(n, '', '', 'أسئلة', 'سؤالًا'), 'للعميل']] },
    answered: { kind: 'good', when: 'The last of them was answered on this visit', ex: {}, say: () => [['Every question', 'is answered'], ['كل الأسئلة', 'أُجيب عنها']] },
    moves: { kind: 'trouble', when: 'Unfinished tasks whose planned start or finish is before today. It is never «past their dates»: some finish later', ex: { n: 8 }, say: ({ n }) => [n === 1 ? ['One task is still', 'planned before today'] : [`${n}\u00a0tasks are still`, 'planned before today'], n === 1 ? ['مهمة واحدة ما زالت', 'مخططة قبل اليوم'] : n === 2 ? ['مهمتان ما زالتا', 'مخططتين قبل اليوم'] : [`${ar(n, '', '', 'مهام', 'مهمة')} ما زالت`, 'مخططة قبل اليوم']] },
    look: { kind: 'clear', when: 'A decision has reached the day it is looked back on', ex: {}, say: () => [['Look back', 'on a decision'], ['مراجعة', 'قرار سابق']] },
  } },
  call: { name: 'Brief for the call', forms: {
    open: { kind: 'trouble', when: 'Questions still open, before the call and as answers come; the count is of what is open now', ex: { n: 4 }, say: ({ n }) => [[`${cap(word(n))} ${n === 1 ? 'answer' : 'answers'}`, 'the plan waits on'], [n === 1 ? 'إجابة واحدة' : n === 2 ? 'إجابتان' : n <= 10 ? `${['ثلاث', 'أربع', 'خمس', 'ست', 'سبع', 'ثماني', 'تسع', 'عشر'][n - 3]} إجابات` : ar(n, '', '', 'إجابات', 'إجابة'), n === 2 ? 'تنتظرهما الخطة' : 'تنتظرها الخطة']] },
    done: { kind: 'good', when: 'Every one was answered on this visit; the questions stay in place until the page is left', ex: {}, say: () => [['Every answer', 'is recorded'], ['كل الإجابات', 'مسجّلة']] },
    none: { kind: 'clear', when: 'No question to this party is open; what each side owes is the page', ex: {}, say: () => [['Nothing to ask', 'on this call'], ['لا أسئلة', 'لهذه المكالمة']] },
  } },
  plan: { name: 'Plan', forms: {
    pace: { kind: 'trouble', when: 'The pace so far lands after the contract', ex: { on: '2027-12-08', late: 99 }, say: ({ on }) => [[date(on)], [date(on)]], under: ({ late, tried }) => [`Go-live at the pace so far${tried ? ', in the plan as it is' : ''}. ${s(late, 'day', 'days')} late`, `موعد التشغيل بالوتيرة الحالية${tried ? '، في الخطة كما هي' : ''}. متأخر ${ar(late, 'يومًا واحدًا', 'يومين', 'أيام', 'يومًا')}`] },
    early: { kind: 'good', when: 'The pace so far lands before the contract', ex: { on: '2027-08-24', early: 7 }, say: ({ on }) => [[date(on)], [date(on)]], under: ({ early }) => [`Go-live at the pace so far. ${s(early, 'day', 'days')} early`, `موعد التشغيل بالوتيرة الحالية. قبل موعده ${byDays(early)}`] },
    holds: { kind: 'clear', when: 'The pace so far lands on the contract’s day', ex: { on: '2027-08-31' }, say: ({ on }) => [[date(on)], [date(on)]], under: () => ['Go-live at the pace so far, the day the contract asks', 'موعد التشغيل بالوتيرة الحالية، وهو موعده في العقد'] },
    asked: { kind: 'new', when: 'Too little is finished to give a pace', ex: { on: '2027-08-31' }, say: ({ on }) => [[date(on)], [date(on)]], under: () => ['Go-live in the contract. Too early to forecast', 'موعد التشغيل في العقد. من المبكر توقّع الموعد'] },
    none: { kind: 'little', when: 'No go-live date is confirmed', ex: {}, say: () => [['No go-live', 'date yet'], ['لا موعد', 'للتشغيل بعد']] },
  } },
  run: { name: 'Run', forms: {
    late: { kind: 'trouble', when: 'Commitments past their dates', ex: { n: 5 }, say: ({ n }) => [n === 1 ? ['One commitment is', 'past its date'] : [`${n}\u00a0commitments are`, 'past their dates'], n === 1 ? ['التزام واحد', 'تجاوز موعده'] : n === 2 ? ['التزامان', 'تجاوزا موعديهما'] : [ar(n, '', '', 'التزامات', 'التزامًا'), 'تجاوزت مواعيدها']] },
    unheard: { kind: 'trouble', when: 'Due within a week, and nobody has said when', ex: { n: 3 }, say: ({ n }) => [['No word yet on', n === 1 ? 'one commitment' : `${n}\u00a0commitments`], ['لا خبر بعد', `عن ${ar(n, 'التزام واحد', 'التزامين', 'التزامات', 'التزامًا')}`]] },
    kept: { kind: 'good', when: 'Nothing is late; something was finished this week', ex: { n: 4 }, say: ({ n }) => [[n === 1 ? 'One commitment kept' : `${n}\u00a0commitments kept`, 'this week'], [`${n < 3 ? 'أُنجز' : 'أُنجزت'} ${ar(n, 'التزام واحد', 'التزامان', 'التزامات', 'التزامًا')}`, 'هذا الأسبوع']] },
    first: { kind: 'new', when: 'Nothing has come due yet', ex: { on: '2027-01-17' }, say: ({ on }) => [['The first commitment', `is due ${date(on)}`], ['أول التزام', `موعده ${date(on)}`]] },
    none: { kind: 'little', when: 'No commitments', ex: {}, say: () => [['No commitments yet'], ['لا التزامات بعد']] },
    clear: { kind: 'clear', when: 'None of the above', ex: {}, say: () => [['Nothing is late'], ['لا شيء متأخر']] },
  } },
  report: { name: 'Report', forms: {
    sees: { kind: 'trouble', when: 'The status is At risk or Off track; its stone stands beside the word', ex: { status: 'risk' }, say: ({ status }) => [['The sponsor sees', STATUS[status][0]], ['يرى الراعي المشروع', STATUS[status][1]]] },
    track: { kind: 'good', when: 'The status is On track', ex: {}, say: () => [['The sponsor sees', 'On track'], ['يرى الراعي المشروع', 'في المسار الصحيح']] },
    sent: { kind: 'clear', when: 'On track, and nothing has changed since the last report', ex: {}, say: () => [['The sponsor has', 'the latest report'], ['وصل آخر تقرير', 'إلى الراعي']] },
    none: { kind: 'new', when: 'No report has gone out', ex: {}, say: () => [['Nothing', 'reported yet'], ['لم يصدر', 'أي تقرير بعد']] },
    early: { kind: 'little', when: 'No status can be worked out', ex: {}, say: () => [['Too early to say', 'how it is going'], ['من المبكر الحكم', 'على سير المشروع']] },
  } },
  rehearsal: { name: 'Rehearsal room', forms: {
    ways: { kind: 'trouble', when: 'Ways to fail still to answer; the count is of all of them', ex: { n: 4 }, say: ({ n }) => [[n === 1 ? 'One way this could' : `${n}\u00a0ways this could`, 'still fail'], [n === 1 ? 'طريقة قد يتعثّر بها' : n === 2 ? 'طريقتان قد يتعثّر بهما' : `${ar(n, '', '', 'طرق', 'طريقة')} قد يتعثّر بها`, 'هذا المشروع']] },
    answered: { kind: 'good', when: 'Every way has an answer; also nothing to do', ex: {}, say: () => [['Every way to fail', 'has an answer'], ['لكل طريقة تعثّر', 'إجابة']] },
    none: { kind: 'new', when: 'No rehearsal yet; without a Schedule, a line says it would find fewer signs', ex: {}, say: () => [['Not rehearsed yet'], ['لم يُجرَ', 'تمرين بعد']] },
    plan: { kind: 'little', when: 'There is no contract and no Schedule to rehearse', ex: {}, say: () => [['A rehearsal needs', 'a plan first'], ['التمرين يحتاج', 'إلى خطة أولًا']] },
  } },
  risks: { name: 'Risks and issues, and one entry', forms: {
    over: { kind: 'trouble', when: 'The nearest date to act has passed', ex: { n: 3 }, say: ({ n }) => [['A response is', `${s(n, 'day', 'days')} overdue`], ['تأخّرت الاستجابة', ar(n, 'يومًا واحدًا', 'يومين', 'أيام', 'يومًا')]] },
    left: { kind: 'trouble', when: 'The nearest date something must be answered by, within six weeks', ex: { n: 5 }, say: ({ n }) => [[`${s(n, 'day', 'days')} left to act`], [n === 1 ? 'بقي يوم للتصرف' : n === 2 ? 'بقي يومان للتصرف' : `${n % 100 >= 3 && n % 100 <= 10 ? 'بقيت' : 'بقي'} ${ar(n, '', '', 'أيام', 'يومًا')} للتصرف`]] },
    many: { kind: 'trouble', when: 'Entries need attention and none has a date', ex: { n: 5 }, say: ({ n }) => [[n === 1 ? 'One entry needs' : `${n}\u00a0entries need`, 'attention'], [`${ar(n, 'بند واحد', 'بندان', 'بنود', 'بندًا')} بحاجة`, 'إلى انتباه']] },
    owned: { kind: 'good', when: 'Every entry has an owner and a response', ex: {}, say: () => [['Every risk has an', 'owner and a response'], ['لكل خطر', 'مسؤول واستجابة']] },
    clear: { kind: 'clear', when: 'None of the above', ex: {}, say: () => [['No risk needs', 'you now'], ['لا خطر بحاجة', 'إليك الآن']] },
    none: { kind: 'new', when: 'Nothing recorded; also too little data', ex: {}, say: () => [['No risks', 'recorded yet'], ['لم يُسجَّل', 'أي خطر بعد']] },
  } },
  contract: { name: 'Contract', forms: {
    facts: FACTS,
    ask: { kind: 'trouble', when: 'Questions the documents can’t answer', ex: { n: 3 }, say: ({ n }) => [[n === 1 ? 'One question only the' : `${n}\u00a0questions only the`, 'client can answer'], n === 1 ? ['سؤال لا يجيب', 'عنه إلا العميل'] : n === 2 ? ['سؤالان لا يجيب', 'عنهما إلا العميل'] : [`${ar(n, '', '', 'أسئلة', 'سؤالًا')} لا يجيب`, 'عنها إلا العميل']] },
    settle: { kind: 'trouble', when: 'The contract contradicts itself or leaves something out', ex: { n: 4 }, say: ({ n }) => [[s(n, 'point to settle', 'points to settle'), 'in the contract'], [`${ar(n, 'مسألة', 'مسألتان', 'مسائل', 'مسألة')} في العقد`, 'بانتظار الحسم']] },
    clear: { kind: 'good', when: 'Nothing is open; also nothing to do', ex: {}, say: () => [['Nothing is open', 'in the contract'], ['لا مسائل معلّقة', 'في العقد']] },
    contract: NO_CONTRACT,
  } },
  scope: { name: 'Scope and quality', forms: {
    lack: { kind: 'trouble', when: 'Deliverables without acceptance criteria', ex: { n: 5 }, say: ({ n }) => [[n === 1 ? 'One deliverable lacks' : `${n}\u00a0deliverables lack`, 'acceptance criteria'], [ar(n, 'مُخرَج واحد', 'مُخرَجان', 'مُخرَجات', 'مُخرَجًا'), 'بلا معايير قبول']] },
    accepted: { kind: 'good', when: 'The client has accepted deliverables', ex: { n: 2 }, say: ({ n }) => [[n === 1 ? 'One deliverable' : `${n}\u00a0deliverables`, 'accepted so far'], [ar(n, 'مُخرَج واحد', 'مُخرَجان', 'مُخرَجات', 'مُخرَجًا'), n === 1 ? 'مقبول حتى الآن' : n === 2 ? 'مقبولان حتى الآن' : 'مقبولة حتى الآن']] },
    clear: { kind: 'clear', when: 'Every deliverable can be accepted, none has been', ex: {}, say: () => [['Every deliverable has', 'acceptance criteria'], ['لكل مُخرَج', 'معايير قبول']] },
    found: { kind: 'new', when: 'Read from the contract, not yet approved', ex: { n: 5 }, say: ({ n }) => [[s(n, 'deliverable', 'deliverables'), 'in the contract'], [ar(n, 'مُخرَج واحد', 'مُخرَجان', 'مُخرَجات', 'مُخرَجًا'), 'في العقد']] },
    none: { kind: 'little', when: 'No deliverables', ex: {}, say: () => [['No deliverables yet'], ['لا مُخرَجات بعد']] },
  } },
  budget: { name: 'Budget', forms: {
    over: { kind: 'trouble', when: 'The final cost at the cost so far is over the budget', ex: { cost: 3908654, by: 308654 }, say: ({ cost: c }) => cost(c), under: ({ by }) => [`Final cost at the cost so far. SAR\u00a0${by.toLocaleString('en-US')} over the budget`, `التكلفة النهائية بمعدل الإنفاق الحالي. تتجاوز الميزانية بمبلغ ${by.toLocaleString('en-US')}\u00a0ريال`] },
    inside: { kind: 'good', when: 'The final cost is inside the budget; also nothing to do', ex: { cost: 3540000, by: 60000 }, say: ({ cost: c }) => cost(c), under: ({ by }) => [`Final cost at the cost so far. SAR\u00a0${by.toLocaleString('en-US')} inside the budget`, `التكلفة النهائية بمعدل الإنفاق الحالي. دون الميزانية بمبلغ ${by.toLocaleString('en-US')}\u00a0ريال`] },
    unspent: { kind: 'new', when: 'A budget and no costs', ex: { cost: 3600000 }, say: ({ cost: c }) => cost(c), under: () => ['The budget. Nothing is spent yet', 'الميزانية. لم يُصرف منها شيء بعد'] },
    none: { kind: 'little', when: 'No budget', ex: {}, say: () => [['No budget yet'], ['لا ميزانية بعد']] },
  } },
  decisions: { name: 'Decisions and lessons', forms: {
    past: { kind: 'trouble', when: 'A decision is past its date', ex: { n: 3 }, say: ({ n }) => [[`A decision is ${s(n, 'day', 'days')}`, 'past its date'], ['قرار تجاوز موعده', byDays(n)]] },
    due: { kind: 'trouble', when: 'Decisions due within two weeks; the date is the last of them', ex: { n: 2, by: '2027-03-24' }, say: ({ n, by }) => [[`${cap(word(n))} ${n === 1 ? 'decision' : 'decisions'} due`, `by ${date(by)}`], [n === 1 ? 'قرار مطلوب' : n === 2 ? 'قراران مطلوبان' : `${ar(n, '', '', 'قرارات', 'قرارًا')} مطلوبة`, `حتى ${date(by)}`]] },
    better: { kind: 'good', when: 'The last decision looked back on turned out as expected or better', ex: { better: true }, say: ({ better }) => [['The last decision', better ? 'turned out better' : 'went as expected'], ['كانت نتيجة آخر قرار', better ? 'أفضل من المتوقع' : 'كما كان متوقعًا']] },
    clear: { kind: 'clear', when: 'None of the above', ex: {}, say: () => [['No decision', 'is waiting'], ['لا قرار', 'بالانتظار']] },
    none: { kind: 'new', when: 'Nothing recorded; also too little data', ex: {}, say: () => [['No decisions yet'], ['لا قرارات بعد']] },
  } },
  plans: { name: 'Charter and plans', forms: {
    unapproved: { kind: 'trouble', when: 'Plans not approved', ex: { n: 7 }, say: ({ n }) => [[s(n, 'plan is', 'plans are'), 'not approved yet'], [ar(n, 'خطة واحدة', 'خطتان', 'خطط', 'خطة'), n === 2 ? 'لم تُعتمدا بعد' : 'لم تُعتمد بعد']] },
    approved: { kind: 'good', when: 'Every plan is approved; also nothing to do', ex: {}, say: () => [['Every plan', 'is approved'], ['الخطط كلها', 'معتمدة']] },
    wait: { kind: 'new', when: 'The contract is still being checked; also too little data', ex: {}, say: () => [['The plans wait', 'for the contract'], ['تنتظر الخطط', 'قراءة العقد']] },
  } },
  team: { name: 'Team and roles', forms: {
    empty: { kind: 'trouble', when: 'Roles the plans need and nobody holds', ex: { n: 3 }, say: ({ n }) => [[n === 1 ? 'One role has' : `${n}\u00a0roles have`, 'no one yet'], [ar(n, 'دور واحد', 'دوران', 'أدوار', 'دورًا'), 'بلا شخص بعد']] },
    full: { kind: 'good', when: 'Every role has someone; also nothing to do', ex: {}, say: () => [['Every role', 'has someone'], ['لكل دور', 'شخص']] },
    who: { kind: 'new', when: 'People have joined, roles are not set', ex: { people: 11, parties: 3 }, say: ({ people, parties }) => [[s(people, 'person', 'people'), `in ${parties === 1 ? 'one party' : `${word(parties)} parties`}`], [ar(people, 'شخص واحد', 'شخصان', 'أشخاص', 'شخصًا'), `في ${ar(parties, 'طرف واحد', 'طرفين', 'أطراف', 'طرفًا')}`]] },
    alone: { kind: 'little', when: 'Nobody else is on the project', ex: {}, say: () => [['Only you so far'], ['لا أحد غيرك بعد']] },
  } },
  stakeholders: { name: 'Stakeholders', forms: {
    unreached: { kind: 'trouble', when: 'Parties no planned message reaches', ex: { n: 2 }, say: ({ n }) => [['No message planned', `for ${n === 1 ? 'one party' : `${word(n)} parties`}`], ['لا رسالة مخططة', `ل${n === 1 ? 'طرف واحد' : n === 2 ? 'طرفين' : `عدد ${n}\u00a0من الأطراف`}`]] },
    reached: { kind: 'good', when: 'Every party has a planned message; also nothing to do', ex: {}, say: () => [['Every party has', 'a planned message'], ['لكل طرف', 'رسالة مخططة']] },
    none: { kind: 'new', when: 'Nobody recorded; also too little data', ex: {}, say: () => [['No stakeholders yet'], ['لا أصحاب مصلحة', 'حتى الآن']] },
  } },
  documents: { name: 'Documents', forms: {
    missing: { kind: 'trouble', when: 'The contract names a file the project doesn’t hold', ex: {}, say: () => [['A file the contract', 'names is missing'], ['ملف يذكره العقد', 'غير موجود هنا']] },
    here: { kind: 'good', when: 'Every named file is here; also nothing to do', ex: {}, say: () => [['No file the contract', 'names is missing'], ['كل ملف يذكره العقد', 'موجود هنا']] },
    read: { kind: 'new', when: 'Files wait to be read', ex: { n: 10 }, say: ({ n }) => [[s(n, 'file to read', 'files to read')], [ar(n, 'ملف واحد', 'ملفان', 'ملفات', 'ملفًا'), 'بانتظار القراءة']] },
    none: { kind: 'little', when: 'No files', ex: {}, say: () => [['No files yet'], ['لا ملفات بعد']] },
  } },
  stages: { name: 'Stages', forms: {
    open: { kind: 'trouble', when: 'The stage should be over and things are still open', ex: { stage: 'start', n: 3 }, say: ({ stage, n }) => [[`${s(n, 'thing', 'things')} still open`, `in ${STAGE[stage][0]}`], [`${n % 100 >= 3 && n % 100 <= 10 ? 'بقيت' : 'بقي'} ${ar(n, 'بند واحد', 'بندان', 'بنود', 'بندًا')}`, `في ${STAGE[stage][1]}`]] },
    complete: { kind: 'good', when: 'The stage is complete', ex: { stage: 'planning' }, say: ({ stage }) => [[STAGE[stage][0], 'is complete'], [`اكتمل ${STAGE[stage][1]}`]] },
    clear: { kind: 'clear', when: 'The stage is under way and nothing in it is open today', ex: {}, say: () => [['Nothing is open', 'in this stage'], ['لا شيء معلّق', 'في هذه المرحلة']] },
    first: { kind: 'new', when: 'The first stage has just begun; also too little data', ex: { n: 5 }, say: ({ n }) => [[`${s(n, 'thing', 'things')} to do`, 'in Starting up'], [ar(n, 'بند واحد', 'بندان', 'بنود', 'بندًا'), 'لتجهيز الانطلاق']] },
  } },
  health: { name: 'Project health', forms: {
    some: { kind: 'trouble', when: 'Areas that are At risk or Off track', ex: { n: 3, of: 7 }, say: ({ n, of }) => [[`${n}\u00a0of ${of} areas`, n === 1 ? 'needs attention' : 'need attention'], [`${n}\u00a0من ${of}\u00a0مجالات`, 'بحاجة إلى انتباه']] },
    all: { kind: 'good', when: 'Every area is On track; also nothing to do', ex: {}, say: () => [['Every area', 'is on track'], ['المجالات كلها', 'في المسار الصحيح']] },
    early: { kind: 'little', when: 'Most areas have too little recorded; also a day old', ex: {}, say: () => [['Too little recorded', 'to judge yet'], ['المسجّل حتى الآن', 'لا يكفي للحكم']] },
  } },
  closure: { name: 'Closure pack', forms: {
    held: { kind: 'trouble', when: 'Checks that are not met', ex: { n: 2 }, say: ({ n }) => [[`${cap(word(n))} ${n === 1 ? 'thing holds' : 'things hold'}`, 'the closing up'], [n === 1 ? 'أمر واحد يؤخر' : n === 2 ? 'أمران يؤخران' : `${ar(n, '', '', 'أمور', 'أمرًا')} تؤخر`, 'الإغلاق']] },
    ready: { kind: 'good', when: 'Every check is met', ex: {}, say: () => [['Ready to close'], ['جاهز للإغلاق']] },
    closed: { kind: 'clear', when: 'The client has signed', ex: {}, say: () => [['The project', 'is closed'], ['أُغلق المشروع']] },
    later: { kind: 'new', when: 'Before go-live; also too little data', ex: {}, say: () => [['Closing starts', 'after go-live'], ['يبدأ الإغلاق', 'بعد التشغيل']] },
  } },
  sponsor: { name: 'The sponsor’s home', forms: {
    decide: { kind: 'trouble', when: 'Decisions wait for the sponsor', ex: { n: 2 }, say: ({ n }) => [[`${cap(word(n))} ${n === 1 ? 'decision' : 'decisions'}`, n === 1 ? 'waits for you' : 'wait for you'], [ar(n, 'قرار واحد', 'قراران', 'قرارات', 'قرارًا'), 'بانتظارك']] },
    status: { kind: 'trouble', when: 'No decision waits; At risk or Off track, with its stone', ex: { status: 'risk' }, say: ({ status }) => [['The project is', STATUS[status][0].toLowerCase()], ['المشروع', STATUS[status][2]]] },
    track: { kind: 'good', when: 'On track; also nothing to do', ex: {}, say: () => [['The project is', 'on track'], ['المشروع', 'في المسار الصحيح']] },
    began: { kind: 'new', when: 'The project has just begun', ex: { on: '2027-01-10' }, say: ({ on }) => [['The project began', `on ${date(on)}`], ['بدأ المشروع', `في ${date(on)}`]] },
    none: { kind: 'little', when: 'No status and no report', ex: {}, say: () => [['No report yet'], ['لا تقرير بعد']] },
  } },
  mine: { name: 'Today for a team member, the client or a vendor', forms: {
    past: { kind: 'trouble', when: 'Their own work is past its date', ex: { n: 1 }, say: ({ n }) => [n === 1 ? ['One of your tasks', 'is past its date'] : [`${n}\u00a0of your tasks`, 'are past their dates'], n === 1 ? ['إحدى مهامك', 'تجاوزت موعدها'] : n === 2 ? ['اثنتان من مهامك', 'تجاوزتا موعديهما'] : [`${n}\u00a0من مهامك`, 'تجاوزت مواعيدها']] },
    done: { kind: 'good', when: 'Everything of theirs is done', ex: {}, say: () => [['All your tasks', 'are done'], ['أُنجزت', 'مهامك كلها']] },
    first: { kind: 'new', when: 'Nothing of theirs has come due', ex: { on: '2027-03-21' }, say: ({ on }) => [['Your first task', `is due ${date(on)}`], ['أول مهمة لك', `موعدها ${date(on)}`]] },
    none: { kind: 'little', when: 'Nothing is given to them', ex: {}, say: () => [['No tasks for you yet'], ['لا مهام لك بعد']] },
    clear: { kind: 'clear', when: 'None of the above', ex: {}, say: () => [['Nothing is due', 'from you this week'], ['لا شيء مطلوب منك', 'هذا الأسبوع']] },
  } },
  knowledge: { name: 'Knowledge', forms: {
    fit: { kind: 'trouble', when: 'Lessons that fit what is open now', ex: { n: 3 }, say: ({ n }) => [[n === 1 ? 'One lesson fits' : `${n}\u00a0lessons fit`, 'this project'], [n === 1 ? 'درس يناسب' : n === 2 ? 'درسان يناسبان' : `${ar(n, '', '', 'دروس', 'درسًا')} تناسب`, 'هذا المشروع']] },
    used: { kind: 'good', when: 'Every lesson that fits has been used or answered', ex: { n: 2 }, say: ({ n }) => [[n === 1 ? 'One lesson used' : `${n}\u00a0lessons used`, 'on this project'], [n === 1 ? 'استُخدم درس' : n === 2 ? 'استُخدم درسان' : `استُخدمت ${ar(n, '', '', 'دروس', 'درسًا')}`, 'في هذا المشروع']] },
    clear: { kind: 'clear', when: 'None fits; the count is of all of them', ex: { n: 42 }, say: ({ n }) => [[s(n, 'lesson', 'lessons'), 'from past projects'], [ar(n, 'درس واحد', 'درسان', 'دروس', 'درسًا'), 'من مشاريع سابقة']] },
    none: { kind: 'little', when: 'No lessons; also a day old', ex: {}, say: () => [['No lessons yet'], ['لا دروس بعد']] },
  } },
  portfolio: { name: 'All projects', forms: {
    risk: { kind: 'trouble', when: 'Projects that are At risk or Off track', ex: { n: 1 }, say: ({ n }) => [n === 1 ? ['One project', 'needs attention'] : [`${n}\u00a0projects`, 'need attention'], [ar(n, 'مشروع واحد', 'مشروعان', 'مشاريع', 'مشروعًا'), 'بحاجة إلى انتباه']] },
    all: { kind: 'good', when: 'Every project is On track; also nothing to do', ex: {}, say: () => [['Every project', 'is on track'], ['المشاريع كلها', 'في المسار الصحيح']] },
    began: { kind: 'new', when: 'The first project began this week', ex: {}, say: () => [['The first project', 'began this week'], ['بدأ أول مشروع', 'هذا الأسبوع']] },
    none: { kind: 'little', when: 'No projects', ex: {}, say: () => [['No projects yet'], ['لا مشاريع بعد']] },
  } },
};

/** Every form keeps to its length. The build stops when one doesn't. */
export function check(fill = (f) => f.ex) {
  const was = env.lang; const bad = [];
  for (const [page, p] of Object.entries(FORMS)) for (const [key, f] of Object.entries(p.forms)) {
    ['en', 'ar'].forEach((lang, i) => { env.lang = lang; const lines = f.say(fill(f))[i]; if (lines.length > 2 || lines.some((l) => l.replace(/[\u064b-\u0652]/g, '').length > [21, 24][i]) || lines.some((l) => l.endsWith('.') || /undefined|NaN/.test(l))) bad.push(`${page}.${key} (${lang}): ${lines.join(' / ')}`); });
  }
  env.lang = was; return bad;
}
/** One form in both languages: [[lines, the line under], …], for the sheet and the written rules. */
export const inBoth = (f, v = f.ex) => { const was = env.lang; const out = ['en', 'ar'].map((lang, i) => { env.lang = lang; return [f.say(v)[i], f.under?.(v)[i]]; }); env.lang = was; return out; };
const lone = (lines) => (env.size !== 'phone' && lines.length === 2 && lines.join(' ').length <= 23 ? [lines.join(' ')] : lines);
/** The lines of one form in the language of the page. */
export const say = (page, key, values) => { const f = FORMS[page].forms[key]; return lone(f.say(values ?? f.ex)[env.lang === 'ar' ? 1 : 0]); };
/** The line under it that gives the basis, when the form is a forecast. */
export const under = (page, key, values) => { const f = FORMS[page].forms[key]; return f.under?.(values ?? f.ex)[env.lang === 'ar' ? 1 : 0]; };
